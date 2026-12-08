const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const base=(process.env.COURSE_URL || "http://127.0.0.1:4387/").split("#")[0];
(async()=>{
  const {practiceIds,loadPractice}=await import("../curriculum/b2-practice/index.mjs");
  const browser=await chromium.launch({channel:process.env.COURSE_CHANNEL || "chrome",headless:true});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:"reduce"});
    page.setDefaultTimeout(10000);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    let total=0,images=0,tables=0;
    for(const id of practiceIds){
      const {questions,solutions}=await loadPractice(id);
      const section=id.split("-").length===3;
      const hash=(section?"practice/":"review/")+id;
      await page.goto(base+"#"+hash);
      const pick=page.locator("[data-pick]");
      const text=page.locator(".cu-article .cu-prose");
      await page.waitForFunction(prompt=>document.querySelector(".cu-article .cu-prose")?.textContent.replace(/\s/g,"").startsWith(prompt),
        questions[0].text.replace(/\s/g,"").slice(0,20));
      assert.equal(await pick.locator("option").count(),questions.length,id);
      for(const [i,q] of questions.entries()){
        await pick.selectOption(String(i));
        assert.equal((await text.innerText()).replace(/\s/g,""),q.text.replace(/\s/g,""),id+"/"+q.number);
        const article=page.locator(".cu-article");
        assert.equal(await article.locator(".cu-adapt").count(),q.adapted?1:0);
        assert.ok((await article.locator(".cu-source").innerText()).includes("印刷第 "+q.page+" 页"));
        const figures=article.locator("figure img");
        assert.equal(await figures.count(),q.figures.length);
        images+=await figures.evaluateAll(async nodes=>{
          await Promise.all(nodes.map(node=>node.decode()));
          return nodes.filter(node=>node.naturalWidth>0).length;
        });
        assert.equal(await article.locator("table").count(),q.table?1:0);
        if(q.table)tables++;
        const solution=article.locator("[data-solution]");
        await solution.locator("summary").click();
        assert.ok((await solution.innerText()).replace(/\s/g,"").endsWith(solutions[i].replace(/\s/g,"")),id+"/"+q.number);
        total++;
      }
    }
    const draft=page.locator("[data-workdraft]");
    await draft.fill("有效水头从 2 m 降至零。");
    await page.reload();
    await page.locator("[data-pick]").waitFor();
    assert.equal(await page.locator("[data-pick]").inputValue(),"12");
    assert.equal(await draft.inputValue(),"有效水头从 2 m 降至零。");
    assert.equal(await page.locator("[data-solution]").getAttribute("open"),"");
    assert.deepEqual(errors,[]);
    assert.deepEqual([total,images,tables],[132,68,3]);
    console.log("PASS B2 " + practiceIds.length + " 组教材入口、" + total + " 道题干和解析、" + images + " 次题图引用、" + tables + " 张表与草稿刷新恢复。");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
