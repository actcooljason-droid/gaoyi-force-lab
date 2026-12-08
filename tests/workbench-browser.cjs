const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const base = process.env.COURSE_URL || "http://127.0.0.1:4381/";
const screenshots = process.env.COURSE_EVIDENCE;
const sizes = [["desktop",1440,900],["tablet",1024,768],["phone",390,844],["sidebar",510,820]];

async function run(browser,[name,width,height]) {
  const context = await browser.newContext({viewport:{width,height},hasTouch:name!=="desktop",isMobile:name!=="desktop"});
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(7500);
  async function tab(name) {
    const button = page.locator('.mobile [data-tab="'+name+'"]');
    if(await button.isVisible()) await button.click();
  }
  try {
    await page.goto(base);
    await page.locator("[data-stage]").first().waitFor();
    assert.equal(new URL(page.url()).hash,"#unit/B1-1-1-K1");
    assert.equal(await page.locator("input[type=email]").count(),0);
    assert.match(await page.locator("#account-panel").textContent(),/本机/);
    await page.locator('[data-stage="2"]').click();
    await page.reload();
    await page.locator('[data-stage="2"][aria-pressed=true]').waitFor();
    await page.locator("#bookMode").click();
    await page.locator(".cu-prose p").first().waitFor();
    assert.ok((await page.locator(".cu-prose").innerText()).length>50);
    await page.locator("#labMode").click();
    await page.locator('[data-stage="2"][aria-pressed=true]').waitFor();
    await tab("tree");
    await page.locator("#tree input[type=search]").fill("滑动摩擦力");
    await page.locator('.search-results [data-leaf=slide]').click();
    await page.locator('.topic-studio[data-topic=slide]').waitFor();
    await tab("tree");
    await page.locator('[data-nav="知识体系"]').click();
    assert.equal(await page.locator('.nav-tree [data-leaf=slide]').getAttribute("aria-current"),"page");
    assert.equal(new URL(page.url()).hash,"#slide");
    await tab("learn");
    await page.locator('[data-part=model]').first().click();
    await page.locator('.topic-studio[data-part=model]').waitFor();
    await page.locator("#bookMode").click();
    await page.locator("#bookView .bookPaper").waitFor();
    await page.getByRole("button",{name:/下一部分/}).click();
    await page.getByRole("button",{name:"返回实验",exact:true}).click();
    await page.locator('.topic-studio[data-topic=slide][data-part=model]').waitFor();
    await page.locator('.topic-extra summary').click();
    await page.locator('[data-key=mode]').selectOption("2");
    await page.locator("#canvas").scrollIntoViewIfNeeded();
    const rect=await page.locator("#canvas").boundingBox();
    const xy=(x,y)=>[rect.x+x/500*rect.width,rect.y+y/232.5*rect.height];
    await page.mouse.move(...xy(64,68)); await page.mouse.down();
    await page.mouse.move(...xy(143,121),{steps:7});await page.mouse.up();
    assert.equal(await page.locator('[data-key=mass]').inputValue(),"3");
    await page.locator("#sample").click();
    assert.match(await page.locator("#measure table").textContent(),/30/);
    await page.reload();
    await page.locator("#measure table").waitFor();
    assert.equal(await page.locator('[data-key=mass]').inputValue(),"3");
    assert.match(await page.locator("#measure table").textContent(),/30/);
    assert.equal(await page.locator(".supplements").count(),0);
    await page.evaluate(async()=>{
      const {resourcePanel} = await import("./workbench.mjs");
      const panel = resourcePanel({id:"slide",chapter:{id:"B1-3"}},[{id:"demo",pointIds:["slide"],title:"相对运动演示",url:"https://example.org/physics-fixture",platform:"测试资源",cue:"比较木块和木板的方向"}]);
      document.querySelector(".lesson-followup").append(panel);
      panel.open=true;
    });
    await context.route("https://example.org/physics-fixture",r=>r.fulfill({body:"fixture"}));
    const popup=context.waitForEvent("page");
    await page.locator(".resource-link").click();
    const external=await popup;await external.close();
    assert.match(await page.locator("#measure table").textContent(),/30/);
    await page.goto(base+"#sync/2/1");
    await page.locator("#draftEx").fill("相对运动决定方向");
    await page.goto(base);
    await page.locator("#draftEx").waitFor();
    assert.equal(await page.locator("#draftEx").inputValue(),"相对运动决定方向");
    await page.goto(base+"#slide");
    await page.locator('.topic-studio[data-topic=slide]').waitFor();
    await page.locator('.topic-extra').evaluate(el=>el.open=false);
    await page.evaluate(()=>scrollTo(0,0));
    await page.waitForFunction(()=>document.querySelector(".studio-stage")?.getBoundingClientRect().height>100);
    if(name==="tablet") {
      const bottom=await page.locator(".studio-tools").evaluate(el=>el.getBoundingClientRect().bottom);
      assert.ok(bottom<=height+1,"平板课程默认页核心操作超出首屏 "+bottom);
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"页面横向溢出");
    if(screenshots) {fs.mkdirSync(screenshots,{recursive:true});await page.screenshot({path:path.join(screenshots,"workbench-"+name+".png"),scale:"css"});}
    assert.deepEqual(errors,[]);
    console.log(name,width+"×"+height,"双导航、正文、返回原模型、拖动砝码、测量、刷新续学、链接跳转通过");
  } finally {await context.close();}
}
(async()=>{const browser=await chromium.launch({channel:process.env.COURSE_CHANNEL||"chrome"});try{for(const size of sizes)await run(browser,size);}finally{await browser.close();}})().catch(err=>{console.error(err);process.exitCode=1;});
