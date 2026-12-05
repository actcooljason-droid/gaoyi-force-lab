const { chromium, devices } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const base = process.env.COURSE_URL || "http://127.0.0.1:4287/";
const book = process.env.COURSE_TEXTBOOK;
const output = process.env.COURSE_EVIDENCE;
async function check(browser, name, config) {
  const context = await browser.newContext(config);
  const page = await context.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base + "#slide");
  await page.locator("#canvas").waitFor();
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
  await page.locator("#canvas").waitFor();
  await tab("verify");
  assert.match(await page.locator("#feedback").innerText(), /回答正确/);
  await page.locator("#feedback [data-page]").click();
  assert.match(await page.locator("#bookTitle").innerText(), /64/);
  if (book) {
    await page.locator("#pdfFile").setInputFiles({
      name: "wrong.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("wrong edition"),
    });
    await page.waitForFunction(() =>
      document.querySelector("#bookMsg").textContent.includes("版本不匹配"),
    );
    await page.locator("#pdfFile").setInputFiles(book);
    await page.waitForFunction(
      () =>
        document.querySelector("#bookMsg").textContent.includes("PDF 第 69 页"),
      null,
      { timeout: 60000 },
    );
  }
  await page.locator("#closeBook").click();
  await tab("learn");
  if (book) {
    await page.reload();
    await page.locator("#learn [data-page]").click();
    await page.waitForFunction(
      () =>
        document.querySelector("#bookMsg").textContent.includes("PDF 第 69 页"),
      null,
      { timeout: 60000 },
    );
    await page.locator("#closeBook").click();
  }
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
      await page.locator("#readout").waitFor();
      await page.waitForFunction(
        (id) =>
          location.hash === "#" + id &&
          document.querySelector("#readout")?.textContent.length > 0,
        id,
      );
      await page.locator("#reveal").click();
      assert.ok((await read()).length > 1);
      const ctrl = page.locator("[data-key]").first();
      await ctrl.evaluate((el) => {
        if (el.tagName === "SELECT")
          el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
        else el.value = el.value === el.max ? el.min : el.max;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      });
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
    await page.locator("#original").click();
    if (book) {
      await page.waitForFunction(
        () => document.querySelectorAll("#croppedPages canvas").length > 0,
      );
      await page.locator("#toggleCrop").click();
      await page.locator("#bookCanvas").waitFor();
    }
    await page.locator("#closeBook").click();
  }
  await page.goto(base + "#slide");
  await page.reload();
  await page.locator("#canvas").waitFor();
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
      (book ? "local PDF verified" : "no PDF supplied"),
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
