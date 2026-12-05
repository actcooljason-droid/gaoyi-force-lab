const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = process.env.COURSE_URL || "http://127.0.0.1:4287/";
const textbook = process.env.COURSE_TEXTBOOK;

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
      const key = lesson.id + "/" + i;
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
  await page.locator("#readout").waitFor();
  assert.match(await page.locator("#progress").innerText(), /24\s*\/\s*24/);
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("force-course-v1")).quiz,
  );
  for (const [key, record] of expected)
    assert.deepEqual(saved[key], record, key);
  assert.equal(await page.locator("#feedback strong").innerText(), "回答正确");
  return expected.size;
}

async function checkCanvases(page, exercise) {
  await page.waitForFunction(
    ({ num, title, count }) => {
      const msg = document.querySelector("#bookMsg").textContent;
      return (
        msg.includes("第 " + num + " 题") &&
        msg.includes(title) &&
        document.querySelectorAll("#croppedPages canvas").length === count
      );
    },
    {
      num: exercise.num,
      title: exercise.title,
      count: exercise.regions.length,
    },
    { timeout: 60000 },
  );
  const snapshots = await page
    .locator("#croppedPages canvas")
    .evaluateAll((canvases) =>
      canvases.map((canvas) => {
        // Draw each rendered selection at a small scale and check for readable marks.
        const thumb = document.createElement("canvas");
        thumb.width = Math.min(220, canvas.width);
        thumb.height = Math.max(
          1,
          Math.ceil((canvas.height * thumb.width) / canvas.width),
        );
        const ctx = thumb.getContext("2d");
        ctx.drawImage(canvas, 0, 0, thumb.width, thumb.height);
        const rgba = ctx.getImageData(0, 0, thumb.width, thumb.height).data;
        let ink = 0;
        for (let i = 0; i < rgba.length; i += 4) {
          if (
            rgba[i + 3] > 128 &&
            Math.min(rgba[i], rgba[i + 1], rgba[i + 2]) < 215
          )
            ink++;
        }
        return { w: canvas.width, h: canvas.height, ink };
      }),
    );
  for (const [i, snapshot] of snapshots.entries()) {
    assert.ok(
      snapshot.w > 0 && snapshot.h > 0 && snapshot.ink > 2,
      exercise.title + " 第 " + (i + 1) + " 个选区为空",
    );
  }
  return snapshots.length;
}

async function checkTextbookExercises(page, exercises, lessons) {
  let renderedCount = 0,
    expectedCount = 0,
    loaded = false;
  const labels = new Map(lessons.map((l) => [l.id, l.title]));
  for (const e of exercises) {
    const key = "book/" + e.group + "/" + e.num;
    await page.locator("#allEx").click();
    await page.locator("#exgroup").selectOption(String(e.group));
    await page.locator('[data-ex="' + e.num + '"]').click();
    assert.ok(
      (await page.locator("#work h3").innerText()).includes(e.title),
      key,
    );
    const draft = "独立作答 " + key;
    await page.locator("#draftEx").fill(draft);
    await page.locator("#checkEx").click();
    const solution = await page.locator("#solution").innerText();
    assert.ok(solution.includes(e.answer), key);
    for (const item of e.rubric) assert.ok(solution.includes(item), key);

    await page.locator("#original").click();
    await page.locator("#reader[open]").waitFor();
    assert.ok(
      (await page.locator("#bookTitle").innerText()).includes(
        "印刷第 " + e.page + " 页",
      ),
      key,
    );
    assert.equal(
      await page.locator("#toggleCrop").innerText(),
      "展开整页",
      key,
    );
    expectedCount += e.regions.length;
    if (textbook) {
      if (!loaded) {
        await page.locator("#pdfFile").setInputFiles(textbook);
        loaded = true;
      }
      renderedCount += await checkCanvases(page, e);
    }
    await page.locator("#closeBook").click();
    const record = await quizRecord(page, key);
    assert.equal(record.first, draft, key);
    assert.equal(record.draft, draft, key);
    assert.equal(record.seen, true, key);
    await page.locator("#related").click();
    await page.waitForFunction(
      ({ id, title }) =>
        location.hash === "#" + id &&
        document.querySelector("#learn h1")?.textContent === title,
      { id: e.lesson, title: labels.get(e.lesson) },
    );
  }
  assert.equal(exercises.length, 40);
  assert.equal(expectedCount, 51);
  if (textbook) assert.equal(renderedCount, 51);
  return renderedCount;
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
    await page.locator("#readout").waitFor();
    const quizCount = await checkQuizzes(page, lessons);
    console.log(
      "已复核 " + quizCount + " 道即时验证题，正在核对教材答题入口。",
    );
    const cropCount = await checkTextbookExercises(page, exercises, lessons);
    assert.deepEqual(errors, []);
    console.log(
      "PASS " +
        quizCount +
        " 道验证题首次错误、订正与持久化；40 道教材题答案、评分要点与关联入口。",
    );
    console.log(
      textbook
        ? "PASS 实际教材 PDF 渲染 51 个选区，逐区检测到图文像素。"
        : "未提供 COURSE_TEXTBOOK：已验证 51 个选区配置及题面入口，实际渲染 " +
            cropCount +
            " 个。",
    );
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
