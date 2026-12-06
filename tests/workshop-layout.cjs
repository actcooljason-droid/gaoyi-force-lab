const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright");
const base = process.env.COURSE_URL || "http://127.0.0.1:4294/";
const output = process.env.COURSE_EVIDENCE;

(async () => {
  const browser=await chromium.launch({channel:process.env.COURSE_CHANNEL||"chrome",headless:true});
  try {
    const ctx=await browser.newContext({viewport:{width:1440,height:900},hasTouch:true,deviceScaleFactor:2,isMobile:true});
    const page=await ctx.newPage();
    await page.goto(base+"#studio/bench");
    const lab=page.locator(".force-studio"), board=lab.locator(".studio-stage");
    const numbers=()=>lab.locator(".studio-meters strong").allTextContents();
    await board.waitFor();
    await lab.locator('button[data-grip="A"]').press("Shift+ArrowUp");
    const readings=await numbers();
    assert.notDeepEqual(readings,["2.70","1.99","3.58"]);
    for(const [name,w,h,split] of [
      ["desktop",1440,900,true],["tablet-wide",1024,768,true],["tablet-tall",768,1024,false],
      ["phone-tall",390,844,false],["phone-wide",844,390,true],["sidebar",510,820,false],
    ]) {
      await page.setViewportSize({width:w,height:h});
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const g=await lab.evaluate(el=>{
        const rect=q=>el.querySelector(q).getBoundingClientRect();
        const board=rect(".studio-stage"), inspector=rect(".studio-inspector"), controls=rect(".studio-tools");
        return {side:inspector.left>=board.right-1 && Math.abs(board.top-inspector.top)<2,
          stacked:inspector.top>=board.bottom-1,boardWidth:board.width,boardHeight:board.height,
          contentWidth:el.clientWidth,controlsBottom:controls.bottom,overflow:document.documentElement.scrollWidth-innerWidth};
      });
      assert.equal(g.overflow,0,name+" horizontal overflow");
      assert.equal(g.side,split,name+" arrangement "+JSON.stringify(g));
      assert.equal(g.stacked,!split,name+" arrangement");
      if(split) assert.ok(g.boardWidth/g.contentWidth<.81 && g.boardWidth>=335,name+" space for both drawing and controls");
      assert.ok(g.controlsBottom<=h+1,name+" first screen "+JSON.stringify(g));
      assert.deepEqual(await numbers(),readings,name+" pose after rotation");
      if(output) {
        fs.mkdirSync(output,{recursive:true});
        await page.screenshot({path:path.join(output,"layout-"+name+".png"),scale:"css"});
      }
      console.log(name,w+"×"+h,split?"side by side":"stacked","drawing",Math.round(g.boardWidth)+"×"+Math.round(g.boardHeight));
    }
    await lab.getByRole("button",{name:"记录 O 点，换单绳"}).click();
    const single=await numbers();
    await page.setViewportSize({width:1024,height:768});
    await lab.locator('button[data-grip="S"]').waitFor();
    assert.deepEqual(await numbers(),single);
    // On a slow connection, a second link to another stage must win while its instruments still load.
    let started,release;
    const waiting=new Promise(resolve=>{started=resolve;});
    const resume=new Promise(resolve=>{release=resolve;});
    await page.route("**/studio/topics-vectors.mjs",async route=>{started();await resume;await route.continue();});
    await page.evaluate(()=>{location.hash="#concurrent";});
    await waiting;
    await page.evaluate(()=>{location.hash="#studio/concurrent/model";});
    await page.waitForURL("**/#studio/concurrent/model");
    release();
    await page.locator('body.studio-focus .topic-studio[data-topic="concurrent"][data-part="model"]').waitFor();
    await lab.locator("button[data-handle]").first().press("ArrowDown");
    const ropeReadings=await numbers();
    await page.setViewportSize({width:390,height:844});
    await page.waitForFunction(()=>document.querySelector(".studio-inspector").getBoundingClientRect().top>=document.querySelector(".studio-stage").getBoundingClientRect().bottom-1);
    assert.deepEqual(await numbers(),ropeReadings);
    assert.equal(new URL(page.url()).hash,"#studio/concurrent/model");
    await page.goto(base+"#studio/split/bench");
    await page.setViewportSize({width:1024,height:768});
    await page.locator('.topic-studio[data-topic="split"][data-part="bench"]').waitFor();
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const before=await numbers();
    const grips=await lab.locator("button[data-handle]").evaluateAll(items=>items.map(b=>{
      const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};
    }));
    const touch=await ctx.newCDPSession(page);
    const fingers=t=>grips.map((p,i)=>({id:i+1,x:p.x+(i?-20:20)*t,y:p.y+23*t}));
    await touch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:fingers(0)});
    for(const t of [.33,.66,1]) await touch.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:fingers(t)});
    await touch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    const after=await numbers();
    assert.notEqual(after[0],before[0]); assert.notEqual(after[1],before[1]);
    assert.equal(after[2],"4","two independent angles must continue to give a 4 N resultant");
    await ctx.close();
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
