// Full course entry points, actual mouse/touch input and each topic's independently specified solution.
const { chromium }=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const base=process.env.COURSE_URL || "http://127.0.0.1:4294/";
const evidence=process.env.COURSE_EVIDENCE;
const devices=[
  {name:"desktop",width:1440,height:900,touch:false},
  {name:"tablet",width:1024,height:768,touch:true},
  {name:"tablet-compact",width:812,height:600,touch:true},
  {name:"phone",width:390,height:844,touch:true},
];
const frame=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const clone=state=>structuredClone(state);

function trialGesture(config,state) {
  const before=config.draw(state)+JSON.stringify(config.metrics(state));
  for (const h of config.handles(state)) {
    for (const [dx,dy] of [[68,-43],[-68,43],[120,0],[0,-90],[-140,0],[0,110],[215,75],[-205,-78]]) {
      const x=Math.max(28,Math.min(472,h.x+dx)),y=Math.max(22,Math.min(228,h.y+dy));
      const trial=clone(state);
      const trialHandle=config.handles(trial).find(v=>v.id===h.id);
      trialHandle.move(trial,x,y);trialHandle.end?.(trial);
      if(config.draw(trial)+JSON.stringify(config.metrics(trial))!==before) return {handle:h.id,x,y,body:Boolean(h.body)};
    }
  }
  throw Error("No visible response to a drag in "+config.title);
}
async function run(browser,device,items,solutions) {
  const ctx=await browser.newContext({viewport:{width:device.width,height:device.height},hasTouch:device.touch,isMobile:device.touch,deviceScaleFactor:2});
  const p=await ctx.newPage(), cdp=await ctx.newCDPSession(p), errors=[];
  p.setDefaultTimeout(7000);
  p.on("pageerror",e=>errors.push(e.message));
  p.on("response",r=>{if(r.url().includes("/studio/")&&r.status()>=400)errors.push(r.status()+" "+r.url());});
  const lab=p.locator(".topic-studio"), figure=lab.locator(".topic-figure"), data=async()=>[await figure.locator("[data-drawing]").innerHTML(),await lab.locator(".studio-meters").innerText()].join("\n");
  async function drag(config,state,job) {
    const h=config.handles(state).find(v=>v.id===job.handle);
    const button=lab.locator('button[data-handle="'+job.handle+'"]');
    await button.scrollIntoViewIfNeeded();
    const rect=await button.boundingBox();
    assert.ok(rect.width>=44 && rect.height>=44,config.title+" small target");
    const scales=await figure.evaluate(e=>{const m=e.getScreenCTM();return [m.a,m.d];});
    const hit=job.body ? await button.locator(".grip-barrel").boundingBox() : rect;
    const x=hit.x+hit.width/2,y=hit.y+hit.height/2;
    const dx=(job.x-h.x)*scales[0], dy=(job.y-h.y)*scales[1];
    if(device.touch) {
      const pts=t=>[{x:x+dx*t,y:y+dy*t,id:1,radiusX:4,radiusY:4}];
      await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:pts(0)});
      for(const t of [.34,.68,1]) await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:pts(t)});
      await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    } else {
      await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx,y+dy,{steps:4});await p.mouse.up();
    }
    h.move(state,job.x,job.y);h.end?.(state);
    await frame(p);
  }
  let parts=0;
  async function checkLayout(label) {
    const layout=await lab.evaluate(el=>{
      const stage=el.querySelector(".studio-stage").getBoundingClientRect();
      const rail=el.querySelector(".studio-inspector").getBoundingClientRect();
      const controls=el.querySelector(".studio-tools").getBoundingClientRect();
      const clipped=[...el.querySelectorAll(".studio-meters strong,.studio-meters small,.studio-tools button")].filter(n=>{
        const box=n.getBoundingClientRect();
        return box.width && (box.right>rail.right+1 || box.left<rail.left-1);
      }).map(n=>n.textContent);
      return {width:el.clientWidth,side:rail.left>=stage.right-1 && Math.abs(rail.top-stage.top)<2,
        stacked:rail.top>=stage.bottom-1,controlsBottom:scrollY+controls.bottom,clipped,
        overflow:document.documentElement.scrollWidth-innerWidth};
    });
    const split=device.width>device.height && layout.width>=595;
    assert.equal(layout.overflow,0,label+" horizontal overflow");
    assert.equal(layout.side,split,label+" drawer position");
    assert.equal(layout.stacked,!split,label+" drawer position");
    assert.deepEqual(layout.clipped,[],label+" clipped reading / control");
    if(device.name.startsWith("tablet")) assert.ok(layout.controlsBottom<=device.height+1,label+" tablet first screen "+JSON.stringify(layout));
  }
  try {
    for(const {lesson,topic} of items) {
      await p.goto(base+"#"+lesson.id);
      await p.locator('.topic-studio[data-topic="'+lesson.id+'"][data-part="bench"]').waitFor();
      const shared=clone(topic.initial);
      for(const key of ["bench","model","challenge"]) {
        const config=topic[key], state=key==="challenge"?clone(config.initial):shared;
        await lab.locator('a[data-part="'+key+'"]').click();
        await p.waitForURL("**/#"+lesson.id+"/"+key);
        await p.locator('.topic-studio[data-part="'+key+'"]').waitFor();
        assert.equal(await lab.locator("h2").innerText(),config.title);
        assert.equal(await lab.locator("button[data-handle]").count(),config.handles(state).length);
        await checkLayout(lesson.id+"/"+key);
        if(evidence && (device.name==="desktop" || ["slide","freebody","split"].includes(lesson.id))) {
          fs.mkdirSync(evidence,{recursive:true});
          await lab.locator(".studio-card").screenshot({path:path.join(evidence,device.name+"-"+lesson.id+"-"+key+".png"),scale:"css"});
        }
        if(key!=="challenge") {
          const before=await data(), job=trialGesture(config,state);
          await drag(config,state,job);
          assert.notEqual(await data(),before,lesson.id+" "+key+" "+device.name+" direct manipulation");
        } else {
          await lab.locator('[data-action="check"]').click();
          assert.equal(await lab.locator(".studio-status").getAttribute("data-result"),"retry",lesson.id);
          for(const job of solutions[lesson.id]){
            if(job.handle) await drag(config,state,job);
            else {
              await lab.locator('[data-action="'+job.action+'"]').click();
              config.actions(state).find(a=>a.id===job.action).run(state);
            }
          }
          await lab.locator('[data-action="check"]').click();
          assert.equal(await lab.locator(".studio-status").getAttribute("data-result"),"success",lesson.id+": "+await lab.locator(".studio-status").innerText());
          await lab.locator(".studio-expand").click();
          await p.waitForURL("**/#studio/"+lesson.id+"/challenge");
          assert.equal(await lab.locator(".studio-status").getAttribute("data-result"),"success");
          await checkLayout(lesson.id+" expanded challenge");
          await lab.locator(".studio-expand").click();
          await p.waitForURL("**/#"+lesson.id+"/challenge");
          await lab.locator('[data-action="reset"]').click();
          await lab.locator('[data-action="check"]').click();
          assert.equal(await lab.locator(".studio-status").getAttribute("data-result"),"retry",lesson.id+" fresh attempt");
        }
        parts++;
      }
      console.log(device.name,lesson.id,"three stages and correctable hands-on challenge PASS");
    }
    assert.deepEqual(errors,[]);
    console.log(device.name,items.length+" topics",parts+" stages PASS");
  } finally {await ctx.close();}
}
(async()=>{
  const [{lessons},{loadTopic}]=await Promise.all([import("../course.mjs"),import("../studio/topics.mjs")]);
  const filter=process.env.COURSE_TOPICS?.split(",") || [];
  const items=await Promise.all(lessons.filter(l=>l.id!=="equivalent" && (!filter.length||filter.includes(l.id))).map(async lesson=>({lesson,topic:await loadTopic(lesson)})));
  assert.ok(items.length,"No matching workshop");
  const groups=new Set(items.map(({lesson})=>lesson.g<=2?"basics":lesson.g<=4?"interactions":"vectors"));
  const fixtures=await Promise.all([...groups].map(group=>import("./gestures-"+group+".mjs")));
  const solutions=Object.assign({},...fixtures.map(f=>f.gestures));
  const browser=await chromium.launch({channel:process.env.COURSE_CHANNEL||"chrome",headless:true});
  try{
    for(const device of devices.filter(d=>!process.env.COURSE_DEVICE||process.env.COURSE_DEVICE===d.name))
      await run(browser,device,items,solutions);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
