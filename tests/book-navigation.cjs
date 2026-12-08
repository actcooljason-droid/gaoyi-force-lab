const assert = require("node:assert/strict");
const { chromium } = require("playwright");

async function check(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  try {
    const base = process.env.COURSE_URL || "http://127.0.0.1:4293/";
    await page.goto(base + "#book/force");
    const menu = page.locator("#bookView select");
    await menu.waitFor();
    const parts = await menu.locator("option").evaluateAll(options =>
      options.map(option => ({ id: option.value, title: option.label }))
    );
    assert.equal(parts.length, 24);
    const previous = page.getByRole("button", { name: /上一部分/ });
    const next = page.getByRole("button", { name: /下一部分/ });
    for (const direction of [1, -1]) {
      const start = direction === 1 ? 0 : parts.length - 1;
      for (let i = start; i >= 0 && i < parts.length; i += direction) {
        const part = parts[i];
        await page.waitForFunction(id => document.querySelector("#bookView select")?.value === id, part.id);
        assert.equal(new URL(page.url()).hash, "#book/" + part.id);
        assert.equal(await page.locator("#bookView h1").textContent(), part.title);
        assert.equal(await previous.isEnabled(), true);
        assert.equal(await next.isEnabled(), true);
        const target = parts[i + direction];
        if (target) {
          const button = direction === 1 ? next : previous;
          assert.equal(await button.locator("strong").textContent(), target.title);
          await button.click();
        }
      }
    }
    await previous.click();
    await page.waitForURL(/#text\/B1-2-4-K2$/);
    await page.locator('[data-section-delta="1"]').click();
    await page.waitForURL(/#book\/force$/);
    await page.getByRole("button", {name: "本节练习与应用 →"}).click();
    assert.ok(await page.locator("#prevEx").isDisabled());
    await page.locator("#nextEx").click();
    await page.locator("#draftEx").fill("保存我的解题思路");
    await page.locator("#reviewBook").click();
    await page.getByRole("button", {name: /下一部分/}).click();
    await page.waitForURL("**/#book/gravity");
    await page.reload();
    await page.getByRole("button", {name: "返回原题 · 第 2 题"}).click();
    assert.equal(await page.locator("#draftEx").inputValue(), "保存我的解题思路");
    await page.locator('[data-ex="7"]').click();
    await page.locator("#nextEx").click();
    assert.equal(new URL(page.url()).hash, "#sync/2/1");
    await page.locator("#bookMode").click();
    await page.waitForURL("**/#book/slide");
    await page.goBack();
    await page.locator("#syncView").waitFor();
    assert.equal(await page.locator("#exgroup").inputValue(), "1");
    await page.locator("#prevEx").click();
    assert.equal(new URL(page.url()).hash, "#sync/1/7");
    await page.locator("#exgroup").selectOption("6");
    await page.locator('[data-ex="7"]').click();
    assert.ok(await page.locator("#nextEx").isDisabled());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log(width + "px PASS 24 部分顺序及逆序切换");
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.COURSE_CHANNEL || "chrome" });
  try {
    for (const width of [1440, 510, 390]) await check(browser, width);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
