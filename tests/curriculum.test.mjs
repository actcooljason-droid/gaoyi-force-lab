import test from 'node:test';
import assert from 'node:assert/strict';
import {access,readFile} from 'node:fs/promises';
import {catalog} from '../curriculum/catalog.mjs';
import {experiments} from '../curriculum/experiments.mjs';
import {apparatusMarkup} from '../curriculum/apparatus.mjs';
import {solutions} from '../curriculum/solutions.mjs';
import {gradePoint,recordAttempt,matchesPrediction,settingFor} from '../curriculum/grading.mjs';
const base=new URL('../curriculum/',import.meta.url);
const sections=catalog.flatMap(b=>b.chapters.flatMap(c=>c.sections.map(s=>({b,c,s}))));
test('六册、章、节、知识点和原始题库逐项对应',async()=>{
  assert.equal(catalog.length,6);assert.equal(catalog.flatMap(b=>b.chapters).length,27);assert.equal(sections.length,125);
  let count=0,points=0;
  for(const {b,c,s} of sections){
    const {default:unit}=await import(new URL('sections/'+s.id+'.mjs',base));
    assert.ok(c.reviewStart>=0);assert.ok(Number.isFinite(s.practiceStart));assert.deepEqual(unit.atoms.map(a=>a.id),s.points.map(a=>a.id));
    for(const a of unit.atoms){assert.deepEqual(unit.items.filter(q=>q.atom_id===a.id).map(q=>q.ability).sort(),['boundary','concept','transfer']);points++;}
    count+=unit.items.length;
    const {default:source}=await import(new URL('readings/'+s.id+'.mjs',base));
    assert.ok(source.some(p=>p.paragraphs.length||p.figures.length||p.supplements?.length),s.id);
    for(const p of source){
      for(const f of p.figures)await access(new URL('figures/'+f.src,base));
      for(const f of (p.supplements??[]))await access(new URL('layout/'+f.src,base));
      if(p.adapted){assert.equal(p.figures.length,0);assert.equal((p.supplements??[]).length,0);}
    }
    for(const p of unit.pages){const ref=new URL(`pages/${b.id}/${p.print}.webp`,base);if(p.adapted)await assert.rejects(access(ref));else await access(ref);}
  }
  assert.equal(points,426);assert.equal(count,1278);
});
test('必修一新增三个章的四种原题顺序与100份解答、独立配图相符',async()=>{
  let count=0;const expected={ 'B1-1-1':3,'B1-1-2':6,'B1-1-3':3,'B1-1-4':5,'B1-1':12,'B1-2-1':2,'B1-2-2':4,'B1-2-3':6,'B1-2-4':6,'B1-2':12,'B1-4-1':3,'B1-4-2':2,'B1-4-3':6,'B1-4-4':5,'B1-4-5':4,'B1-4-6':5,'B1-4':16 };
  for(const [id,answer] of Object.entries(solutions)){const {default:qs}=await import(new URL('practice/'+id+'.mjs',base));assert.equal(qs.length,expected[id]);assert.equal(answer.length,qs.length);
    for(const [i,q] of qs.entries()){assert.ok(answer[i].length>12);assert.ok(q.text.length>15);for(const f of q.figures)await access(new URL('practice-figures/'+f+'.webp',base));}
    count+=qs.length;
  }
  assert.equal(count,100);
});
test('29个B1实验在全部可调范围内均有物理读数，初始场景、模型、挑战可绘制',()=>{
  const ids=sections.filter(({b,s})=>b.id==='B1'&&s.mode==='studio').flatMap(({s})=>s.points.map(p=>p.id));
  assert.deepEqual(new Set(ids),new Set(Object.keys(experiments)));assert.equal(ids.length,29);
  for(const id of ids){const e=experiments[id];for(const ratio of [0,.22,.5,.78,1]){
    const q=settingFor(e,ratio);assert.ok(Number.isFinite(e.fn(q)));
    for(const n of [1,2,3]){const svg=apparatusMarkup(id,e,q,n);assert.match(svg,/^<svg/);assert.doesNotMatch(svg,/NaN|undefined|Infinity/);}
  }assert.ok(e.mark>=e.domain[0]&&e.mark<=e.domain[1]);}
});
test('订正、先看解析、主观自评与独立首答分别记录',()=>{
 const items=[{id:'a'},{id:'b'},{id:'c'}],rows={a:{},b:{},c:{}};
 recordAttempt(rows.a,0,false);recordAttempt(rows.a,2,true);recordAttempt(rows.b,1,true);rows.c.seen=true;recordAttempt(rows.c,3,true);
 assert.equal(rows.a.firstAnswer,0);assert.equal(rows.a.corrected,true);assert.equal(rows.c.independent,false);
 assert.equal(gradePoint(items,rows).mastered,false);
 rows.a.variantPassed=true;rows.c.variantPassed=true;assert.equal(gradePoint(items,rows).masteryKind,'variant');
 rows.c={selfAssessed:true,passed:true};assert.equal(gradePoint(items,rows).mastered,false);
 assert.equal(gradePoint(items,rows).masteryKind,'self-reviewed');
 assert.ok(!matchesPrediction('',0));assert.ok(matchesPrediction('0',0));assert.ok(!matchesPrediction('nan',2));
});
test('教学改写不会公开原页，B1第87页保留题号和其他小问',async()=>{
 const {default:qs}=await import('../curriculum/practice/B1-4-1.mjs');
 assert.ok(qs[0].adapted);assert.match(qs[0].text,/小车释放软球/);assert.match(qs[0].text,/（4）/);
 for(const [book,nums] of Object.entries({B1:[87],B2:[9,17,21,88],S3:[120,121,124]}))for(const n of nums)await assert.rejects(access(new URL(`pages/${book}/${n}.webp`,base)));
 const source=await readFile(new URL('readings/S3-5-4.mjs',base),'utf8');assert.doesNotMatch(source,/临界质量|引爆原子弹/);
});
