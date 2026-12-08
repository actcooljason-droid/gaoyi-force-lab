const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const base = process.env.COURSE_URL || 'http://127.0.0.1:4387/';
const byChapter = [[4, 5, 7, 5, 12], [7, 6, 3, 4, 6, 9], [3, 7, 3, 5, 5, 14], [4, 7, 3, 6, 12], [7, 4, 6, 4, 3, 12]];
const normalized = value => value.replace(/\s+/g, '');

async function checkBook() {
  const { practiceIds, loadPractice, hasPractice } = await import('../curriculum/b3-practice/index.mjs');
  const expected = new Map();
  for (const [offset, sizes] of byChapter.entries()) {
    const prefix = 'B3-' + (9 + offset);
    sizes.forEach((size, i) => expected.set(i === sizes.length - 1 ? prefix : prefix + '-' + (i + 1), size));
  }
  assert.deepEqual([...practiceIds], [...expected.keys()]);
  assert.equal(hasPractice('B3-13-6'), false);
  const browser = await chromium.launch({ channel: process.env.COURSE_CHANNEL || 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const figures = new Set();
    let count = 0, refs = 0, tables = 0, revised = 0;
    for (const [id, size] of expected) {
      const section = id.split('-').length === 3;
      const { questions, solutions } = await loadPractice(id);
      assert.equal(questions.length, size, id);
      assert.equal(solutions.length, size, id);
      await page.goto(base.split('#')[0] + '#' + (section ? 'practice/' : 'review/') + id);
      await page.waitForFunction(start => document.querySelector('.cu-article .cu-prose')?.textContent.replace(/\s+/g, '').startsWith(start), normalized(questions[0].text).slice(0, 24));
      const select = page.locator('[data-pick]');
      assert.equal(await select.locator('option').count(), size, id);
      const article = page.locator('.cu-article');
      const groups = {};
      for (const [index, q] of questions.entries()) {
        groups[q.group] = (groups[q.group] || 0) + 1;
        assert.equal(q.number, groups[q.group], id + '/' + q.group);
        await select.selectOption(String(index));
        assert.equal(normalized(await article.locator('.cu-prose').innerText()), normalized(q.text));
        assert.ok((await article.locator('.cu-source').innerText()).includes('印刷第 ' + q.page + ' 页'));
        assert.equal(await article.locator('.cu-adapt').count(), Number(Boolean(q.adapted)));
        assert.equal(await article.locator('table').count(), Number(Boolean(q.table)));
        if (q.table) {
          const cells = await article.locator('table tr').evaluateAll(rows => rows.map(row => Array.from(row.cells, cell => cell.textContent)));
          assert.deepEqual(cells, q.table);
          tables++;
        }
        if (q.adapted) revised++;
        const pictures = article.locator('figure img');
        assert.equal(await pictures.count(), q.figures.length);
        for (const [i, name] of q.figures.entries()) {
          const loaded = await pictures.nth(i).evaluate(async image => { await image.decode(); return [image.currentSrc, image.naturalWidth, image.naturalHeight]; });
          assert.ok(loaded[0].endsWith('/b3-practice/figures/' + name + '.webp'), loaded[0]);
          assert.ok(loaded[1] > 30 && loaded[2] > 20);
          figures.add(name);
          refs++;
        }
        const details = article.locator('[data-solution]');
        await details.locator('summary').click();
        assert.ok(normalized(await details.innerText()).endsWith(normalized(solutions[index])), id + '/' + q.number);
        count++;
      }
      assert.deepEqual(Object.keys(groups), section ? [''] : ['A', 'B']);
    }
    const draft = '磁通量保持初值 B₀l²。';
    await page.locator('[data-workdraft]').fill(draft);
    await page.reload();
    await page.locator('[data-pick]').waitFor();
    assert.equal(await page.locator('[data-pick]').inputValue(), '11');
    assert.equal(await page.locator('[data-workdraft]').inputValue(), draft);
    assert.equal(await page.locator('[data-solution]').getAttribute('open'), '');
    assert.deepEqual(errors, []);
    assert.deepEqual([count, figures.size, refs, tables, revised], [173, 114, 116, 6, 2]);
    console.log('PASS B3: 28 textbook routes, 173 exercises and solutions, 114 unique figures / 116 references, 6 tables, 2 marked adaptations and restored draft.');
  } finally {
    await browser.close();
  }
}

checkBook().catch(error => { console.error(error); process.exitCode = 1; });
