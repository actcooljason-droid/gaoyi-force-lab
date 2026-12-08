const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = process.env.COURSE_URL || "http://127.0.0.1:4287/";


async function selectLesson(page, lesson) {
  await page.goto(base.split("#")[0] + "#" + lesson.id);
  await page.waitForFunction(
    (title) => document.querySelector("#verify h2")?.textContent === title,
    lesson.title,
  );
}

async function enterAnswer(page, choices, value) {
  if (choices)
    await page.locator('input[name="answer"][value="' + value + '"]').check();
  else await page.locator("#number").fill(value);
  await page.locator("#submit").click();
}

async function quizRecord(page, key) {
  return page.evaluate(
    (key) => JSON.parse(localStorage.getItem("force-course-v1")).quiz[key],
    key,
  );
}

function rightAnswer(question) {
  return Array.isArray(question[1]) ? String(question[2]) : question[2] + " " + question[1];
}

async function checkQuizzes(page, topics) {
  const expected = new Map();
  for (const [completed, topic] of topics.entries()) {
    await selectLesson(page, topic);
    await page.locator("#goQuiz").click();
    assert.equal(await page.locator("#work [data-q]").count(), 3);
    const progress = () => page.locator("#progress").innerText();
    const current = "第三章已验证 " + completed + " / 24 个知识点";
    assert.equal(await progress(), current);
    for (const [i,item] of topic.items.entries()) {
      const [prompt, options, correct, explanation, source] = item.question;
      await page.locator('[data-q="' + i + '"]').click();
      assert.equal(await page.locator("#work h3").innerText(), prompt, item.key);
      assert.equal(await page.locator("#work .tag").innerText(), source, item.key);
      const choices = Array.isArray(options);
      const wrong = String(choices ? (correct + 1) % options.length : correct + 1000);
      if (i === 1) {
        await page.locator("#peek").click();
        assert.equal(await page.locator("#feedback strong").innerText(), "已看解析");
      } else {
        await enterAnswer(page,choices,wrong);
        assert.equal(await page.locator("#feedback strong").innerText(), "需要订正");
      }
      const right = rightAnswer(item.question);
      await enterAnswer(page,choices,right);
      const updated = await quizRecord(page,item.key);
      assert.deepEqual(updated.first, { value:i === 1 ? right : wrong, correct:i === 1, afterHint:i === 1 });
      assert.equal(updated.correct,true);
      assert.equal(updated.draft,right);
      const feedback = await page.locator("#feedback").innerText();
      assert.ok(feedback.includes(choices ? options[correct] : right), item.key);
      assert.ok(feedback.includes(explanation) && feedback.includes("订正"), item.key);
      expected.set(item.key, updated);
    }
    assert.equal(await progress(),current);
    assert.equal(await page.locator("#work [data-q]").count(),5);
    async function answerVariant(buttonIndex, coreIndex, variantIndex, peek = false) {
      const core = topic.items[coreIndex], question = core.variants[variantIndex];
      await page.locator('[data-q="' + buttonIndex + '"]').click();
      assert.equal(await page.locator("#work h3").innerText(),question[0]);
      if (peek) await page.locator("#peek").click();
      await enterAnswer(page,Array.isArray(question[1]),rightAnswer(question));
      const key = core.key + "/variant/" + (variantIndex + 1);
      const record = await quizRecord(page,key);
      assert.equal(record.first.afterHint,peek);
      expected.set(key,record);
    }
    await answerVariant(3,0,0,completed === 0);
    await answerVariant(4,1,0);
    assert.equal(await progress(),current);
    await page.locator("#nextAssessmentRound").click();
    assert.equal(await page.locator("#work h3").innerText(),topic.items[2].variants[0][0]);
    if (!completed) {
      await page.reload();
      await page.locator("#work h3").waitFor();
      assert.equal(await page.locator("#work h3").innerText(),topic.items[2].variants[0][0]);
      assert.match(await page.locator("#work").innerText(), /第 2 轮/);
    }
    await answerVariant(5,2,0);
    if (!completed) {
      assert.equal(await progress(),current);
      await answerVariant(6,0,1);
    }
    assert.equal(await progress(),"第三章已验证 " + (completed+1) + " / 24 个知识点");
    assert.equal(await page.locator('[data-leaf="' + topic.id + '"] .learned').count(),1);
  }
  await page.reload();
  await page.locator("#work h3").waitFor();
  assert.match(await page.locator("#progress").innerText(), /24\s*\/\s*24/);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("force-course-v1")).quiz);
  for (const [key,value] of expected) assert.deepEqual(saved[key],value,key);
  return expected.size;
}

async function checkLegacyRecords(browser) {
  const context = await browser.newContext();
  try {
    await context.addInitScript(() => {
      if (localStorage.getItem("force-course-v1")) return;
      localStorage.setItem("force-course-v1",JSON.stringify({quiz:{
        "gravity/0":{first:{value:"0",correct:true,afterHint:false},correct:true},
        "gravity/0/v2":{seen:true,correct:true},
        "gravity/1":{first:{value:"2.45",correct:true,afterHint:false},correct:true}
      }}));
    });
    const page = await context.newPage();
    await page.goto(base + "#gravity");
    await page.locator("#work h3").waitFor();
    assert.match(await page.locator("#work").innerText(),/已独立验证 1 \/ 3 项/);
    await page.locator("#goQuiz").click();
    await enterAnswer(page,true,"0");
    const ambiguous = await quizRecord(page,"gravity/0/v2");
    assert.equal(ambiguous.first.afterHint,true);
    assert.equal((await quizRecord(page,"gravity/0")).first.afterHint,false);
    await page.reload();
    await page.locator("#work h3").waitFor();
    assert.match(await page.locator("#work").innerText(),/已独立验证 1 \/ 3 项/);
    assert.match(await page.locator("#progress").innerText(),/0 \/ 24/);
  } finally {
    await context.close();
  }
}
async function checkTextbookExercises(page, exercises) {
  const { prompts, figures } = await import("../question-text.mjs");
  let rendered = 0;
  await page.locator("#syncMode").click();
  for (const e of exercises) {
    const key = "book/" + e.group + "/" + e.num;
    await page.locator("#exgroup").selectOption(String(e.group));
    await page.locator('[data-ex="' + e.num + '"]').click();
    assert.ok((await page.locator("#syncView h2").innerText()).includes(e.title), key);
    const code = (e.group + 1) + "-" + e.num;
    const expectedText = prompts[code].split("\n").map(line => line.replace(/F_(max|f|N)/g, "F$1"));
    const body = page.locator("#learn .exerciseBody");
    assert.deepEqual(await body.locator(":scope > p").allTextContents(), expectedText, key);
    assert.ok(await body.isVisible(), key);
    const images = page.locator("#learn .sheet img");
    assert.equal(await images.count(), figures[code] ? 1 : 0, key);
    if (figures[code]) assert.equal(await images.getAttribute("src"), "./figures/" + figures[code].number + ".webp");
    if (code === "1-6") assert.equal(await body.locator("table td").count(), 12);
    rendered += await images.evaluateAll(async (items) => {
      await Promise.all(items.map(image => image.decode()));
      return items.filter(image => image.naturalWidth > 0).length;
    });
    assert.equal(await page.locator("input[type=file]").count(), 0);
    assert.equal(await page.locator("#verify #exgroup").count(), 0);
    await page.locator("#draftEx").fill(key);
    await page.locator("#checkEx").click();
    assert.ok((await page.locator("#solution").innerText()).includes(e.answer), key);
    for (const item of e.rubric)
      assert.ok((await page.locator("#solution").innerText()).includes(item), key);
    assert.equal((await quizRecord(page, key)).draft, key);
  }
  assert.equal(rendered, 24);
  await page.reload();
  await page.locator("#syncView").waitFor();
  assert.equal(await page.locator("#draftEx").inputValue(), "book/6/7");
  return rendered;
}
async function main() {
  const { assessmentTopics } = await import("../assessment/chapter3.mjs");
  const { exercises } = await import("../exercises.mjs");
  const browser = await chromium.launch({
    channel: process.env.COURSE_CHANNEL || "chrome",
    headless: true,
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 950 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base.split("#")[0] + "#slide");
    await page.locator(".studio-stage").waitFor();
    await checkLegacyRecords(browser);
    const quizCount = await checkQuizzes(page, assessmentTopics);
    console.log(
      "已复核 " + quizCount + " 道即时验证题，正在核对教材答题入口。",
    );
    const cropCount = await checkTextbookExercises(page, exercises);
    assert.deepEqual(errors, []);
    console.log(
      "PASS " +
        quizCount +
        " 项核心题与变式作答、两轮复测及持久化；40 道教材题答案、评分要点与章节入口。",
    );
    console.log("PASS 教材同步共 " + cropCount + " 幅教材配图，全部在线加载。");
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
