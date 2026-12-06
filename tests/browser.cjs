const { chromium, devices } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const base = process.env.COURSE_URL || "http://127.0.0.1:4287/";
const output = process.env.COURSE_EVIDENCE;
async function check(browser, name, config) {
  const context = await browser.newContext(config);
  const page = await context.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  async function openExtra() {
    const details = page.locator(".topic-extra");
    await details.waitFor({ state: "attached" });
    if (!(await details.evaluate(el => el.open))) await details.locator("summary").click();
  }
  await page.goto(base + "#slide");
  await openExtra();
  await page.locator("#canvas").waitFor();
  await page.waitForFunction(() => {
    const c = document.querySelector("#canvas");
    return c.width === Math.round(c.clientWidth * devicePixelRatio);
  });
  const mobile = name === "mobile";
  const tab = async (n) => {
    if (mobile) await page.locator('.mobile [data-tab="' + n + '"]').click();
  };
  const read = () => page.locator("#readout").innerText();
  await page.locator('[data-key="mode"]').selectOption("1");
  await page.locator("#predict").selectOption("向右");
  assert.match(await read(), /向右/);
  await page.locator('[data-key="target"]').selectOption("1");
  assert.match(await read(), /向左/);
  await page.locator("#play").click();
  await page.waitForTimeout(700);
  await page.locator("#play").click();
  assert.match(await read(), /0.00 m\/s/);
  await page.locator('[data-key="mode"]').selectOption("2");
  await page.locator("#sample").click();
  assert.match(await page.locator("#measure table").innerText(), /20/);
  await page.locator('[data-key="mode"]').selectOption("3");
  assert.match(await read(), /8.0 N/);
  await page.locator("#goQuiz").click();
  await page.locator("input[name=answer]").first().check();
  await page.locator("#submit").click();
  assert.match(await page.locator("#feedback").innerText(), /需要订正/);
  await page.locator("input[name=answer]").nth(1).check();
  await page.locator("#submit").click();
  assert.match(await page.locator("#feedback").innerText(), /回答正确/);
  await page.locator('[data-q="1"]').click();
  await page.locator("#number").fill("9 N");
  await page.locator("#submit").click();
  assert.match(await page.locator("#feedback").innerText(), /回答正确/);
  await page.reload();
  await page.locator(".studio-stage").waitFor();
  await tab("verify");
  assert.match(await page.locator("#feedback").innerText(), /回答正确/);
  await page.locator("#feedback [data-open-book]").click();
  await page.locator("#bookView").waitFor();
  assert.equal(new URL(page.url()).hash, "#book/slide");
  assert.match(await page.locator(".bookPaper").innerText(), /木块在水平木板上滑动/);
  await page.reload();
  await page.locator(".bookPaper img").first().waitFor();
  await page.locator("#labMode").click();
  const all = await page.evaluate(async () => {
    const c = await import("./course.mjs");
    return c.lessons.map((l) => l.id);
  });
  if (process.env.COURSE_FULL === "1") {
    assert.equal(all.length, 24);
    for (const id of all) {
      await tab("tree");
      const leaf = page.locator('[data-leaf="' + id + '"]');
      await leaf.evaluate((b) => (b.closest("details").open = true));
      await leaf.click();
      await page.waitForFunction(
        (id) =>
          location.hash === "#" + id &&
          (id === "equivalent" ? document.querySelector(".studio-stage canvas") :
            document.querySelector(".topic-studio")?.dataset.topic === id),
        id,
      );
      if (id === "equivalent") {
        await page.getByRole("button", {name:"记录 O 点，换单绳"}).click();
        await page.locator('.studio-grip[data-grip="S"]').press("ArrowUp");
      } else {
        await openExtra();
        await page.locator("#reveal").click();
        const ctrl = page.locator("[data-key]").first();
        await ctrl.evaluate((el) => {
          if (el.tagName === "SELECT")
            el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
          else el.value = el.value === el.max ? el.min : el.max;
          el.dispatchEvent(new Event("input", { bubbles: true }));
        });
      }
      assert.ok((await read()).length > 1);
      await page.locator("#lessonView [data-open-book]").click();
      assert.equal(new URL(page.url()).hash, "#book/" + id);
      assert.equal(await page.locator("#bookView select").inputValue(), id);
      assert.ok((await page.locator(".bookPaper p").first().innerText()).length > 0);
      await page.locator(".bookPaper img").evaluateAll(images => Promise.all(images.map(image => image.decode())));
      assert.equal(await page.locator("input[type=file]").count(), 0);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        true,
        "overflow " + id,
      );
    }
    await tab("tree");
    await page.locator("#allEx").click();
    await page.locator("#exgroup").selectOption("5");
    await page.locator('[data-ex="4"]').click();
    await page.locator("#draftEx").fill("两力合成后竖直向上");
    await page.locator("#checkEx").click();
    assert.ok((await page.locator("#solution").innerText()).length > 30);
    assert.equal(await page.locator("#learn .exerciseFigure img").count(), 1);
    await page.locator("#learn .exerciseFigure img").evaluateAll(images =>
      Promise.all(images.map(image => image.decode())));
    assert.equal(await page.locator("input[type=file]").count(), 0);
  }
  await page.goto(base + "#slide");
  await page.reload();
  await page.locator(".topic-studio .topic-figure").waitFor();
  if (output) {
    fs.mkdirSync(output, { recursive: true });
    await page.screenshot({
      path: path.join(output, name + ".png"),
      fullPage: true,
    });
  }
  assert.deepEqual(errors, []);
  await context.close();
  console.log(
    name +
      " PASS " +
      all.length +
      " lesson(s), " +
      "textbook entries verified",
  );
}
(async () => {
  const browser = await chromium.launch({
    channel: process.env.COURSE_CHANNEL || undefined,
    headless: true,
  });
  try {
    await check(browser, "desktop", { viewport: { width: 1440, height: 950 } });
    await check(browser, "mobile", {
      ...devices["Pixel 7"],
      viewport: { width: 390, height: 844 },
    });
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
