// Run against a local course or the deployed Pages URL, using real Chromium input events.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const base = process.env.COURSE_URL || "http://127.0.0.1:4291/";
const evidence = process.env.COURSE_EVIDENCE;
const devices = [
  ["phone", 360, 740, 3, true],
  ["side-panel", 510, 820, 2, false],
  ["tablet", 820, 1100, 2, true],
  ["tablet-landscape", 1024, 768, 2, true],
  ["tablet-short-landscape", 812, 600, 2, true],
  ["desktop", 1440, 950, 1, false],
];
async function run(browser, [name, width, height, dpr, touch]) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    hasTouch: touch,
    isMobile: touch,
  });
  const page = await context.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const cdp = await context.newCDPSession(page);
  const root = page.locator(".force-studio"),
    stage = root.locator(".studio-stage");
  const button = (id) => root.locator('[data-action="' + id + '"]');
  const handle = (id) => root.locator('.studio-grip[data-grip="' + id + '"]');
  const numbers = () => root.locator(".studio-meters strong").allTextContents();
  const mode = async (m) => {
    await page.locator('.force-studio[data-mode="' + m + '"]').waitFor();
  };
  async function layout() {
    const safe = await root.evaluate(
      (el) =>
        document.documentElement.scrollWidth <= innerWidth + 1 &&
        [...el.querySelectorAll(".studio-grip,.studio-nav a,.studio-tools button:not([hidden])")].every(
          (b) => b.getBoundingClientRect().height >= 44,
        ),
    );
    assert.ok(safe, name + " touch sizes/width");
    await page.waitForFunction(() => {
      const c = document.querySelector(".studio-stage canvas"),
        s = c?.parentElement;
      return (
        s?.clientWidth > 0 &&
        c.width === Math.round(s.clientWidth * devicePixelRatio) &&
        c.height === Math.round(s.clientHeight * devicePixelRatio)
      );
    });
    if (touch && width >= 700 && width > height) {
      const fit = await root.evaluate((el) => {
        const board = el.querySelector(".studio-stage").getBoundingClientRect();
        const buttons = [...el.querySelectorAll(".studio-tools button:not([hidden])")];
        return board.height >= 200 && board.top + scrollY >= 0 && buttons.every(
          (button) => button.getBoundingClientRect().bottom + scrollY <= document.documentElement.clientHeight,
        );
      });
      assert.ok(fit, name + " board, readings and actions on first screen");
    }
  }
  async function drag(m, entries) {
    await stage.scrollIntoViewIfNeeded();
    const scale = await stage.evaluate(async (el, mode) => {
      const { viewport } = await import("./studio/model.mjs");
      return viewport(mode, el.clientWidth, el.clientHeight).scale;
    }, m);
    const points = [];
    for (const [id, dx, dy, body = false] of entries) {
      const box = await (
        body ? root.locator('.studio-body-grip[data-grip="' + id + '"]') : handle(id)
      ).boundingBox();
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      points.push({ x, y, dx: dx * scale, dy: -dy * scale });
    }
    const scroll = await page.evaluate(() => scrollY);
    if (touch) {
      const positions = (t) =>
        points.map(({ x, y, dx, dy }, i) => ({
          x: x + t * dx,
          y: y + t * dy,
          id: i + 1,
          radiusX: 5,
          radiusY: 5,
        }));
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: positions(0) });
      for (let i = 1; i <= 5; i++)
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: positions(i / 5) });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } else {
      for (const { x, y, dx, dy } of points) {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + dx, y + dy, { steps: 6 });
        await page.mouse.up();
      }
    }
    assert.ok(Math.abs((await page.evaluate(() => scrollY)) - scroll) <= 1, name + " scroll during drag");
  }
  async function capture(m) {
    if (!evidence || (name !== "phone" && name !== "tablet")) return;
    fs.mkdirSync(evidence, { recursive: true });
    await root.screenshot({ path: path.join(evidence, name + "-" + m + ".png"), scale: "device" });
  }
  try {
    await page.goto(base + "#equivalent");
    await mode("bench");
    await layout();
    const initial = await numbers();
    // The body of the instrument, as well as the round endpoint, accepts a drag.
    await drag("bench", [["A", -0.025, 0.012, true]]);
    assert.notDeepEqual(await numbers(), initial, name + " instrument body drag");
    await button("reset").click();
    await root.locator(".studio-expand").click();
    await page.waitForURL("**/#studio/bench");
    await capture("bench");
    await layout();
    if (touch)
      await drag("bench", [
        ["A", -0.06, -0.13],
        ["B", -0.02, 0.12],
      ]);
    else {
      await drag("bench", [["A", -0.06, -0.13]]);
      await drag("bench", [["B", -0.02, 0.12]]);
    }
    const readings = (await numbers()).map(Number);
    assert.ok(
      Math.abs(readings[0] - readings[1]) < 0.045 && Math.abs(readings[0] + readings[1] - readings[2]) < 0.03,
      name + " collinear double grip " + readings,
    );
    await button("swap").click();
    await layout();
    assert.ok(!(await root.locator("#readout").getAttribute("data-result")));
    // For two coincident hands at x=0.40: 18(q-.095)=64(.4-q-.12).
    const q = (64 * 0.28 + 18 * 0.095) / 82,
      singleX = q + 0.12 + (18 * (q - 0.095)) / 32;
    // The initial single grip is on the opposite side of the recorded ring.
    const ry = await stage.evaluate(
      (el) => el.getBoundingClientRect().y + el.clientTop + el.clientHeight / 2,
    );
    const sbox = await handle("S").boundingBox();
    const initialY = sbox.y + sbox.height / 2 > ry ? -0.13 : 0.13;
    await drag("bench", [["S", singleX - 0.32, -initialY]]);
    assert.equal(
      await root.locator("#readout").getAttribute("data-result"),
      "success",
      name + " single at O",
    );
    const singleReadings = await numbers();
    assert.ok(Number(singleReadings[2]) <= 0.6);
    await root.locator('[data-mode="plot"]').click();
    await mode("plot");
    await layout();
    assert.deepEqual(await numbers(), ["3.00", "4.00", "5.00"]);
    await capture("plot");
    await drag("plot", [["A", -0.9, -0.6]]);
    assert.notDeepEqual(await numbers(), ["3.00", "4.00", "5.00"]);
    await button("tip").click();
    assert.equal(await button("tip").getAttribute("aria-pressed"), "true");
    const beforeTipDrag = await numbers();
    await drag("plot", [["B", -0.5, 0.4]]);
    assert.equal((await numbers())[0], beforeTipDrag[0]);
    assert.notEqual((await numbers())[1], beforeTipDrag[1]);
    const altered = await numbers();
    await handle("B").press("ArrowUp");
    assert.notDeepEqual(await numbers(), altered);
    await root.locator('[data-mode="bench"]').click();
    await mode("bench");
    assert.deepEqual(await numbers(), singleReadings, name + " return to experiment");
    await root.locator('[data-mode="challenge"]').click();
    await mode("challenge");
    await layout();
    await capture("challenge");
    await button("check").click();
    assert.equal(await root.locator("#readout").getAttribute("data-result"), "retry");
    await button("hint").click();
    assert.equal(await button("hint").getAttribute("aria-pressed"), "true");
    for (const [index, [x, y]] of [
      [2.4, 3.2],
      [-1, 2],
      [0, 0],
    ].entries()) {
      await drag("challenge", [["P", x - 1.2, y + 1.4]]);
      await button("check").click();
      assert.equal(
        await root.locator("#readout").getAttribute("data-result"),
        "success",
        name + " round " + (index + 1),
      );
      await button("next").click();
    }
    assert.match(await root.locator("h2").innerText(), /1 \/ 3/);
    await root.locator(".studio-expand").click();
    await page.waitForURL("**/#equivalent/challenge");
    await page.locator(".studyModes").waitFor({ state: "visible" });
    await layout();
    if (name === "phone") {
      // The empty part of the diagram remains a normal scrolling surface.
      await stage.scrollIntoViewIfNeeded();
      const b = await stage.boundingBox(),
        x = b.x + 12,
        y = b.y + b.height * 0.85;
      const before = await page.evaluate(() => scrollY);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (let i = 1; i <= 5; i++)
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x, y: y - 20 * i }],
        });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.waitForFunction((old) => scrollY > old + 20, before);
    }
    await page.locator("#lessonView [data-open-book]").click();
    await page.locator(".bookPaper").waitFor();
    assert.equal(new URL(page.url()).hash, "#book/equivalent");
    await page.locator("#labMode").click();
    await handle("P").waitFor();
    await page.goto(base + "#studio/plot");
    await mode("plot");
    await page.reload();
    await mode("plot");
    assert.ok(await page.locator("body.studio-focus").count());
    await root.locator('[data-mode="bench"]').click();
    await mode("bench");
    await page.goBack();
    await mode("plot");
    assert.deepEqual(errors, []);
    console.log(
      name +
        " PASS " +
        width +
        "×" +
        height +
        " @" +
        dpr +
        "x " +
        (touch ? "touch" : "mouse") +
        "; three studies, direct manipulation, graded rounds and course navigation",
    );
  } finally {
    await context.close();
  }
}
(async () => {
  const browser = await chromium.launch({ channel: process.env.COURSE_CHANNEL || "chrome", headless: true });
  try {
    for (const config of devices) await run(browser, config);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
