import test from "node:test";
import assert from "node:assert/strict";
import {readFile, readdir} from "node:fs/promises";
import {catalog} from "../curriculum/catalog.mjs";
import {hasPractice, loadPractice, practiceIds} from "../curriculum/b2-practice/index.mjs";
const chapters = [
  {chapter:5, counts:[5,5,4,4], pages:[5,9,13,18], review:[7,6], reviewStart:19,reviewEnd:21},
  {chapter:6, counts:[4,5,4,5], pages:[26,30,34,38], review:[7,7], reviewStart:40,reviewEnd:42},
  {chapter:7, counts:[4,4,4,4,3], pages:[48,54,58,64,70], review:[7,6], reviewStart:71,reviewEnd:72},
  {chapter:8, counts:[7,4,5,6,2], pages:[78,82,88,93,98], review:[6,7], reviewStart:99,reviewEnd:101},
];
test("必修第二册原书 18 节、4 章末逐题核对编号、分组与页码", async () => {
  const book=catalog.find(x=>x.id==="B2");
  assert.equal(book.sourceHash,"df035766eef5d7e7bc4e2277dc680e043864c6089d75d4678be44b030c75e60b");
  const collected=new Set();let total=0;
  for(const c of chapters){
    const chapter=book.chapters.find(x=>x.number===c.chapter);
    for(const [i,count] of c.counts.entries()){
      const s=chapter.sections[i],{questions,solutions}=await loadPractice(s.id);
      assert.equal(s.practiceStart,c.pages[i]);
      assert.equal(questions.length,count);assert.equal(solutions.length,count);
      assert.deepEqual(questions.map(q=>q.number),Array.from({length:count},(_,n)=>n+1));
      for(const q of questions)assert.ok(!q.group && q.page>=c.pages[i] && q.page<=s.printedEnd);
      total+=count;collected.add(s.id);
    }
    const {questions,solutions}=await loadPractice(chapter.id);
    assert.deepEqual(questions.map(q=>q.group+q.number),c.review.flatMap((v,i)=>Array.from({length:v},(_,j)=>(i?"B":"A")+(j+1))));
    assert.ok(questions.every(q=>q.page>=c.reviewStart && q.page<=c.reviewEnd));
    assert.equal(solutions.length,questions.length);total+=questions.length;collected.add(chapter.id);
  }
  assert.deepEqual(new Set(practiceIds),collected);
  assert.equal(total,132);assert.equal(hasPractice("B2-7-99"),false);
  await assert.rejects(loadPractice("../unrelated"),RangeError);
});
test("132 道题有实质解析，67 幅图及三张数据表均与题号对应", async () => {
  const figures=new Set(),replacements=[],tables=[];
  for(const id of practiceIds){
    const {questions,solutions}=await loadPractice(id);
    for(const [i,q] of questions.entries()){
      assert.ok(q.text.length>=20 && solutions[i].length>=37,id+q.number);
      assert.doesNotMatch(q.text+solutions[i],/[\uFFFD]|参考解析待核对/);
      assert.deepEqual([...new Set([...q.text.matchAll(/图\s*(\d+(?:\.\d+)?-\d+)/g)].map(m=>m[1]))],q.figures);
      q.figures.forEach(f=>figures.add(f+".webp"));
      if(q.adapted)replacements.push(id+"/"+q.group+q.number);
      if(q.table){assert.ok(q.table.every(row=>row.length===q.table[0].length));tables.push(id+"/"+q.group+q.number);}
    }
  }
  assert.deepEqual(replacements,["B2-5-2/1","B2-5-2/3","B2-5/B3","B2-6/B6","B2-8-3/3"]);
  assert.deepEqual(tables,["B2-6/A6","B2-7/B6","B2-8-2/4"]);
  const dir=new URL("../curriculum/b2-practice/figures/",import.meta.url);
  assert.equal(figures.size,67);assert.deepEqual(new Set(await readdir(dir)),figures);
  for(const name of figures){
    const data=await readFile(new URL(name,dir));
    assert.ok(data.length>300,name);assert.equal(data.toString("ascii",8,12),"WEBP",name);
  }
});
test("独立对照教材图形的关键读数、易错方向和数值答案",async()=>{
  const check=async(id,index,pattern)=>assert.match((await loadPractice(id)).solutions[index],pattern,id+" "+index);
  await check("B2-5",1,/虚线 a/);await check("B2-5",12,/2.25,7.5/);
  await check("B2-6-2",4,/选丙/);await check("B2-6",1,/4∶1∶2∶4/);
  await check("B2-7",9,/7Gmm′\/\(36R²\)/);await check("B2-7",10,/4.0 h/);
  await check("B2-8-1",0,/\+10√3 J、−10√3 J、\+10√3 J/);
  await check("B2-8",11,/√\(2gh\/5\)/);await check("B2-8",12,/2.7×10⁶ kWh/);
});
