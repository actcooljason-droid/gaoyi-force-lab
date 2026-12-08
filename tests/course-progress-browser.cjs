const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.COURSE_URL||'http://127.0.0.1:4287/').split('#')[0];
(async()=>{
  const browser=await chromium.launch({channel:process.env.COURSE_CHANNEL||'chrome',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1450,height:950}});
    await page.goto(base+'#unit/B1-1-1-K1');
    await page.locator('.cu-question-nav').waitFor();
    for(const earlierWrong of [false,true]){
      await page.evaluate(async wrong=>{
        const {apply,changes,emptySnapshot,materialize}=await import('./account/progress.mjs');
        const {modelQuestions}=await import('./curriculum/course-quiz.mjs');
        const {experiments}=await import('./curriculum/experiments.mjs');
        const {submitAssessment,assessmentStatus}=await import('./assessment/engine.mjs');
        const {default:lesson}=await import('./curriculum/sections/B1-1-1.mjs');
        const atom=lesson.atoms[0], topic=modelQuestions(atom,lesson.items.filter(q=>q.atom_id===atom.id),experiments[atom.id]);
        const snap=emptySnapshot(),key='curriculum:'+atom.id;
        function attempt(id,items,correct) {
          const quiz={};
          for(const item of items)submitAssessment(quiz[item.key]={},item.question,String(correct?item.question[2]:9999));
          const state={curriculum:{[key]:{quiz,mastered:assessmentStatus(quiz,topic).mastered}}};
          apply(snap,{id,at:id==='A'?1:2,writer:id,patches:changes({},state,emptySnapshot())});
        }
        attempt('A',topic.items.slice(0,1),!wrong);
        attempt('B',wrong?topic.items:topic.items.slice(1),true);
        const state=materialize(snap);state.curriculum[key].mastered=wrong;
        localStorage.setItem('force-course-v1',JSON.stringify(state));
      },earlierWrong);
      await page.reload();await page.locator('.cu-question-nav').waitFor();
      assert.match(await page.locator('#progress').innerText(),earlierWrong?/已验证 0 \//:/已验证 1 \//);
      assert.match(await page.locator('#verify').innerText(),earlierWrong?/已独立验证 2 \/ 3/:/已独立验证 3 \/ 3/);
      for(const mode of ['知识体系','教材目录']){
        await page.locator('[data-nav="'+mode+'"]').click();
        assert.equal(await page.locator('[data-leaf="B1-1-1-K1"] .learned').count(),earlierWrong?0:1);
        assert.equal(await page.locator('.review-queue .leaf').count(),earlierWrong?1:0);
      }
    }
    console.log('PASS 合并记录刷新后的答题面板、章节计数、双导航勾选与待巩固清单。');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
