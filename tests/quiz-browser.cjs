const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = process.env.COURSE_URL || "http://127.0.0.1:4287/";


async function selectLesson(page, lesson) {
  const button = page.locator('[data-leaf="' + lesson.id + '"]');
  const group = button.locator("..");
  if (!(await button.isVisible())) await group.locator("summary").click();
  await button.click();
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

async function checkQuizzes(page, lessons) {
  const expected = new Map();
  for (const lesson of lessons) {
    await selectLesson(page, lesson);
    await page.locator("#goQuiz").click();
    assert.equal(
      await page.locator("[data-q]").count(),
      lesson.questions.length,
    );
    for (const [
      i,
      [prompt, options, answer, explanation, source],
    ] of lesson.questions.entries()) {
      const oldKey = lesson.id + "/" + i;
      const key = ["gravity/0", "contact/0", "static/1", "split/0", "zero/1"].includes(oldKey)
        ? oldKey + "/v2" : oldKey;
      await page.locator('[data-q="' + i + '"]').click();
      assert.equal(await page.locator("#work h3").innerText(), prompt, key);
      assert.equal(await page.locator("#work .tag").innerText(), source, key);
      const choices = Array.isArray(options);
      const wrong = choices
        ? String((answer + 1) % options.length)
        : String(answer + 1000);
      const right = choices ? String(answer) : answer + " " + options;

      await enterAnswer(page, choices, wrong);
      assert.equal(
        await page.locator("#feedback strong").innerText(),
        "需要订正",
        key,
      );
      const firstTry = await quizRecord(page, key);
      assert.deepEqual(
        firstTry.first,
        { value: wrong, correct: false, afterHint: false },
        key,
      );
      assert.equal(firstTry.correct, false, key);

      await enterAnswer(page, choices, right);
      assert.equal(
        await page.locator("#feedback strong").innerText(),
        "回答正确",
        key,
      );
      const feedback = await page.locator("#feedback").innerText();
      assert.ok(feedback.includes(choices ? options[answer] : right), key);
      assert.ok(feedback.includes(explanation), key);
      const corrected = await quizRecord(page, key);
      assert.deepEqual(corrected.first, firstTry.first, key);
      assert.equal(corrected.draft, right, key);
      assert.equal(corrected.correct, true, key);
      expected.set(key, corrected);
    }
  }
  assert.equal(expected.size, 49);
  assert.match(await page.locator("#progress").innerText(), /24\s*\/\s*24/);

  await page.reload();
  await page.locator(".studio-stage").waitFor();
  assert.match(await page.locator("#progress").innerText(), /24\s*\/\s*24/);
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("force-course-v1")).quiz,
  );
  for (const [key, record] of expected)
    assert.deepEqual(saved[key], record, key);
  assert.equal(await page.locator("#feedback strong").innerText(), "回答正确");
  return expected.size;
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
  const { lessons } = await import("../course.mjs");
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
    const quizCount = await checkQuizzes(page, lessons);
    console.log(
      "已复核 " + quizCount + " 道即时验证题，正在核对教材答题入口。",
    );
    const cropCount = await checkTextbookExercises(page, exercises, lessons);
    assert.deepEqual(errors, []);
    console.log(
      "PASS " +
        quizCount +
        " 道验证题首次错误、订正与持久化；40 道教材题答案、评分要点与章节入口。",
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
