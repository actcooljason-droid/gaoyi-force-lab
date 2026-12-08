const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.COURSE_URL||'http://127.0.0.1:4387/';
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1024,height:768},isMobile:true,hasTouch:true});page.setDefaultTimeout(8000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const tab=async name=>{const b=page.locator('.mobile [data-tab="'+name+'"]');if(await b.isVisible())await b.click();};
    await page.goto(base);const record=page.locator('[data-record]');await record.waitFor();
    const bounds=await record.boundingBox();assert.ok(bounds.y+bounds.height<=768);
    await page.locator('[data-setting-input]').fill('40');await record.click();assert.match(await page.locator('[data-measures]').innerText(),/140/);
    await page.locator('[data-stage="2"]').click();assert.ok(await page.locator('svg .curve').isVisible());
    await page.locator('[data-stage="3"]').click();await page.locator('[data-challenge]').fill('140');await page.locator('[data-check]').click();assert.match(await page.locator('[data-message]').innerText(),/吻合/);
    await page.reload();await page.locator('[data-stage="3"][aria-pressed=true]').waitFor();assert.equal(await page.locator('[data-challenge]').inputValue(),'140');
    await page.locator('#bookMode').click();await page.locator('[data-pg]').selectOption('12');assert.ok((await page.locator('.cu-prose p').count())>=3);
    await page.reload();await page.locator('[data-pg]').waitFor();assert.equal(await page.locator('[data-pg]').inputValue(),'12');
    await page.locator('[data-go="practice"]').click();await page.locator('[data-pick]').selectOption('1');await page.locator('[data-workdraft]').fill('以岸边为参考系，水在流动。');
    await page.locator('[data-solution] summary').click();assert.match(await page.locator('[data-solution]').innerText(),/参考系|河岸/);
    await page.reload();await page.locator('[data-pick]').waitFor();assert.equal(await page.locator('[data-pick]').inputValue(),'1');assert.match(await page.locator('[data-workdraft]').inputValue(),/岸边/);
    await page.locator('[data-go="book"]').click();await page.locator('[data-pg]').waitFor();assert.equal(await page.locator('[data-pg]').inputValue(),'12');
    const last=await page.locator('[data-pg] option:last-child').getAttribute('value');await page.locator('[data-pg]').selectOption(last);await page.locator('[data-section-delta="1"]').click();
    await page.waitForURL(/#text\/B1-1-2-K1$/);await page.locator('[data-pg]').waitFor();assert.equal(await page.locator('[data-pg]').inputValue(),'15');
    await page.goto(base+'#review/B2-5');await page.locator('[data-pick]').selectOption('9');await page.locator('[data-workdraft]').fill('章末 B 组的解题思路');
    await page.locator('[data-go="book"]').click();await page.locator('[data-pg-delta="1"]').click();await page.reload();
    await page.getByRole('button',{name:'返回原题',exact:true}).click();await page.waitForURL(/#review\/B2-5$/);
    assert.equal(await page.locator('[data-pick]').inputValue(),'9');assert.equal(await page.locator('[data-workdraft]').inputValue(),'章末 B 组的解题思路');
    await page.goto(base+'#unit/B2-5-1-K1');await page.locator('[data-stage="1"]').waitFor();await page.locator('[data-stage="2"]').click();assert.ok(await page.locator('svg .curve').isVisible());
    await tab('verify');assert.equal(await page.locator('.cu-question-nav button').count(),3);assert.equal(errors.length,0,errors.join('\n'));
    console.log(JSON.stringify({tabletRecordBottom:bounds.y+bounds.height,passing:['instrument','model','challenge','refresh','book-page','question-draft','source-return','next-section','extended-volume','three-core-questions']}));
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
