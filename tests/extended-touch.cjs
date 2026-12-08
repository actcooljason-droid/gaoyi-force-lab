// Exercise the published course route with real Chromium touch events.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
async function swipe(page,cdp,worldFrom,worldTo){
 const svg=page.locator('[data-board] svg'); await svg.scrollIntoViewIfNeeded();
 const [from,to]=await svg.evaluate((svg,points)=>points.map(([x,y])=>{
   const pt=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());return {x:pt.x,y:pt.y};
 }),[worldFrom,worldTo]);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[to]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}
const apparatusRoutes=[
 ['B2-5-1-K1',40,130,[261,86],[205+56*Math.cos(40*Math.PI/180),86-56*Math.sin(40*Math.PI/180)]],
 ['B3-10-4-K3',2.5,10,[198,90],[255,90]],
 ['B3-11-2-K2',1.5,4.5,[202,92],[272,92]],
 ['B3-11-3-K1',7,12.30,[64,86],[169,86]],
 ['B3-11-3-K2',26,3.766,[12,178],[12+396*26/49,178]],
 ['B3-12-2-K2',5.5,8.25,[128,96],[232.5,96]],
 ['B3-13-3-K2',7,5,[110,70],[320,70]]
];
async function replay(browser,base,width,rows,full=false){
 const {loadExtendedExperiment}=await import('../curriculum/extended/index.mjs');
 const ctx=await browser.newContext({viewport:{width,height:900},hasTouch:true,isMobile:true});
 const page=await ctx.newPage(),cdp=await ctx.newCDPSession(page),errors=[];
 page.setDefaultTimeout(7000);page.on('pageerror',e=>errors.push(e.message));
 try{
  for(const [id,q,prediction,from,to] of rows){
   const e=await loadExtendedExperiment(id);
   await page.goto(base+'#unit/'+id);
   await page.locator('.cu-lab h3').filter({hasText:e.name}).waitFor();
   await page.locator('[data-stage="1"]').click();
   await swipe(page,cdp,from,to);
   assert.equal(Number(await page.locator('[data-setting-input]').inputValue()),q,id);
   await page.locator('[data-record]').click();
   assert.equal(await page.locator('[data-measures] tbody tr').count(),1,id);
   const physical=await page.locator('[data-board]').innerHTML();
   await page.locator('[data-stage="2"]').click();
   assert.notEqual(await page.locator('[data-board]').innerHTML(),physical,id);
   await page.locator('[data-stage="3"]').click();
   const wrong=id==='B3-11-3-K1'?12.35:id==='B3-11-3-K2'?3.760:prediction+Math.abs(prediction)*.5+7;
   await page.locator('[data-challenge]').fill(String(wrong));
   await page.locator('[data-check]').click();
   assert.match(await page.locator('[data-message]').innerText(),/再试一次/,id);
   await page.locator('[data-challenge]').fill(String(prediction));await page.locator('[data-check]').click();
   assert.match(await page.locator('[data-message]').innerText(),/吻合/,id);
   await page.reload();await page.locator('[data-stage="1"]').click();
   assert.equal(await page.locator('[data-measures] tbody tr').count(),1,id);
   if(!full)console.log(width,id,'direct apparatus touch, reading, model, challenge and restored observation passed');
  }
  assert.deepEqual(errors,[]);
 }finally{await ctx.close();}
}
(async()=>{
 const {reference}=await import('./extended-reference.mjs');
 const {loadExtendedExperiment}=await import('../curriculum/extended/index.mjs');
 const base=process.env.COURSE_URL||'http://127.0.0.1:4381/';
 const browser=await chromium.launch({headless:true,channel:'chrome'});
 try{
   for(const width of [390,820])await replay(browser,base,width,apparatusRoutes);
   if(process.env.COURSE_FULL==='1'){
     const tasks=[];
     for(const [book,sections] of Object.entries(reference)){
       const chapters={};
       for(const [section,answerRow] of Object.entries(sections)){
         const chapter=section.split('-')[0];
         for(const [index,answer] of answerRow.entries()){
           const id=book+'-'+section+'-K'+(index+1),e=await loadExtendedExperiment(id);
           const [lo,hi]=e.domain;
           (chapters[chapter]??=[]).push([id,e.mark,answer,[12,178],[12+396*(e.mark-lo)/(hi-lo),178]]);
         }
       }
       for(const [chapter,rows] of Object.entries(chapters))tasks.push(async()=>{
         await replay(browser,base,390,rows,true);
         console.log(book+'-'+chapter,rows.length,'mobile route/physical control/model/challenge/reload passed');
       });
     }
     async function worker(){while(tasks.length)await tasks.shift()();}
     await Promise.all([worker(),worker(),worker()]);
   }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
