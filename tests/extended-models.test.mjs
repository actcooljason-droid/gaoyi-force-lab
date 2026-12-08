import {reference} from './extended-reference.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../curriculum/catalog.mjs';
import {extendedPointIds,hasExtendedExperiment,loadExtendedExperiment} from '../curriculum/extended/index.mjs';

test('all registered points exist, controls reach each target, graphics show the setting in every stage',async()=>{
  assert.equal(new Set(extendedPointIds).size,extendedPointIds.length);
  const names=new Set();
  for(const id of extendedPointIds){
    const e=await loadExtendedExperiment(id),sec=id.split('-K')[0];
    const {default:data}=await import('../curriculum/sections/'+sec+'.mjs');
    assert.ok(data.atoms.some(a=>a.id===id),id);
    const [lo,hi,step]=e.domain;
    assert.ok(lo<=e.mark && e.mark<=hi,id);
    assert.ok(Math.abs((e.mark-lo)/step-Math.round((e.mark-lo)/step))<1e-8,id);
    assert.ok(!names.has(e.name),id+' title'); names.add(e.name);
    for(const q of [lo,e.mark,hi]){
      assert.ok(Number.isFinite(e.fn(q)),id);
      for(const stage of [1,2,3]){
        const svg=e.paint(q,stage);
        assert.match(svg,/^<svg/);assert.match(svg,/aria-label=/);
        assert.doesNotMatch(svg,/NaN|Infinity|undefined|<script/);
      }
    }
    assert.notEqual(e.paint(lo,1),e.paint(hi,1));
    assert.notEqual(e.paint(e.mark,1),e.paint(e.mark,2));
  }
  assert.equal(hasExtendedExperiment('B1-3-1-K1'),false);
  assert.equal(await loadExtendedExperiment('B9-999'),null);
});
for(const bookId of ['B2','B3']){
  const book=catalog.find(b=>b.id===bookId);
  for(const chapter of book.chapters){
    test(chapter.id+' catalogue, all reference readings, each legal setting and domain sampling',async()=>{
      const registered=extendedPointIds.filter(id=>id.startsWith(chapter.id+'-')).sort();
      const authored=[];
      for(const section of chapter.sections){
        const {default:data}=await import('../curriculum/sections/'+section.id+'.mjs');
        const row=reference[bookId][section.id.slice(3)];
        assert.equal(data.atoms.length,row.length,section.id);
        for(const [idx,atom] of data.atoms.entries()){
          authored.push(atom.id);
          const e=await loadExtendedExperiment(atom.id);
          assert.ok(e,atom.id);
          assert.ok(Math.abs(e.fn(e.mark)-row[idx])<.001,atom.id+' expected '+row[idx]+' got '+e.fn(e.mark));
          const [lo,hi,step]=e.domain,ticks=Math.round((hi-lo)/step);
          for(let n=0;n<=ticks;n++){
            const x=Number((lo+n*step).toFixed(8));
            assert.ok(Number.isFinite(e.fn(x)),atom.id+' at '+x);
            for(const stage of [1,2,3])assert.doesNotMatch(e.paint(x,stage),/NaN|undefined|Infinity/,atom.id+' stage '+stage+' at '+x);
          }
          for(let i=0;i<=2048;i++)assert.ok(Number.isFinite(e.fn(lo+(hi-lo)*i/2048)),atom.id);
        }
      }
      assert.deepEqual(registered,authored.sort());
    });
  }
}
test('signed quantities, inverse square units and contact boundaries',async()=>{
 const checks=[
 ['B2-5-4-K3',0,0],['B2-5-4-K3',90,0],['B2-6-4-K2',0,100],['B2-6-4-K2',10,0],
 ['B2-7-2-K2',1,9800],['B2-7-2-K2',60,9800/3600],['B2-7-4-K2',12,360],['B2-7-4-K2',24,0],['B2-7-4-K2',48,-180],
 ['B2-8-1-K1',0,10],['B2-8-1-K1',90,0],['B2-8-1-K1',180,-10],['B2-8-4-K4',2.5,0],
 ['B3-9-3-K2',2,0],['B3-9-3-K2',4,-200],['B3-10-5-K1',40,0],['B3-10-5-K2',3,15],['B3-10-5-K2',4,20],['B3-10-5-K2',8,20],
 ['B3-11-3-K1',0,11.95],['B3-11-3-K2',0,3.506],['B3-12-3-K3',-.1,1.4],
 ['B3-13-2-K2',90,0],['B3-13-2-K2',180,-10],['B3-13-2-K3',.3,0],['B3-13-3-K2',0,0],
 ['B3-13-3-K2',2,10],['B3-13-3-K2',4,10],['B3-13-3-K2',6,10],['B3-13-3-K2',8,0]];
 for(const [id,setting,expected] of checks){
   const e=await loadExtendedExperiment(id);
   assert.ok(Math.abs(e.fn(setting)-expected)<1e-7,id+' at '+setting);
 }
});
test('direct hand positions hit the apparatus markings and the universal strip spans every setting',async()=>{
 for(const id of extendedPointIds){
   const e=await loadExtendedExperiment(id),[lo,hi]=e.domain;
   for(const stage of [1,3]){
     assert.equal(e.settingFromPoint(12/420,178/195,stage),lo,id);
     assert.equal(e.settingFromPoint(408/420,178/195,stage),hi,id);
   }
   assert.equal(e.settingFromPoint(54/420,.5,2),lo,id);
   assert.equal(e.settingFromPoint(368/420,.5,2),hi,id);
 }
 const b=await loadExtendedExperiment('B2-5-1-K1'),a=40*Math.PI/180;
 assert.equal(b.settingFromPoint((205+56*Math.cos(a))/420,(86-56*Math.sin(a))/195,1),40);
 const c=await loadExtendedExperiment('B3-10-4-K3');
 assert.equal(c.settingFromPoint((160+38*2.5)/420,90/195,3),2.5);
});
test('calibrated instruments distinguish corrected and uncorrected measurements',async()=>{
 for(const [id,uncorrected] of [['B3-11-3-K1',12.35],['B3-11-3-K2',3.760],['B3-12-3-K3',1.50]]){
   const e=await loadExtendedExperiment(id);
   assert.ok(Math.abs(e.fn(e.mark)-uncorrected)>e.tolerance,id);
   assert.ok(Math.abs(e.fn(e.mark)-Number(e.fn(e.mark).toFixed(3)))<=e.tolerance,id);
 }
});
test('physical challenges, numeric core tasks and remedial tasks apply the instrument precision',async()=>{
 const {modelQuestions}=await import('../curriculum/course-quiz.mjs');
 const {gradeAnswer}=await import('../assessment/engine.mjs');
 const {matchesPrediction,toleranceForModel}=await import('../curriculum/grading.mjs');
 for(const id of extendedPointIds){
   const e=await loadExtendedExperiment(id),{default:d}=await import('../curriculum/sections/'+id.split('-K')[0]+'.mjs');
   const topic=modelQuestions(d.atoms.find(a=>a.id===id),d.items.filter(q=>q.atom_id===id),e);
   const expected=e.fn(e.mark),round=value=>Number(value.toFixed(e.decimals??3));
   assert.ok(matchesPrediction(round(expected),expected,toleranceForModel(e,expected),e.outUnit),id);
   for(const item of topic.items)for(const q of [item.question,...item.variants]){
     if(Array.isArray(q[1]))continue;
     assert.match(q[0],/位小数/,id);assert.ok(q[4]>0,id);
     assert.ok(gradeAnswer(q,round(q[2])+q[1]),id);
     assert.equal(gradeAnswer(q,'0x07'),false,id);
     if(id==='B3-11-3-K1'||id==='B3-11-3-K2')assert.equal(gradeAnswer(q,q[2]+(id.endsWith('K1')?.05:.006)),false,id);
   }
 }
 assert.ok(matchesPrediction('−0.4 J',-.4,.001,'J'));
 assert.equal(matchesPrediction('0.01',0,.000501),false);
});
