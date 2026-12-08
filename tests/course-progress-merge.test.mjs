import test from 'node:test';
import assert from 'node:assert/strict';
import {emptySnapshot,changes,apply,materialize} from '../account/progress.mjs';
import {createPhysicsAccount} from '../account/index.mjs';
import {assessmentStatus,submitAssessment} from '../assessment/engine.mjs';
import {pointProgress} from '../curriculum/point-progress.mjs';
import {modelQuestions} from '../curriculum/course-quiz.mjs';
import {experiments} from '../curriculum/experiments.mjs';
import first from '../curriculum/sections/B1-1-1.mjs';

const atom=first.atoms[0], key='curriculum:'+atom.id;
const topic=modelQuestions(atom,first.items.filter(q=>q.atom_id===atom.id),experiments[atom.id]);
function deviceEvent(writer,at,items,correct=true) {
  const quiz={};
  for(const item of items) {
    const row=quiz[item.key]={};
    submitAssessment(row,item.question,String(correct?item.question[2]:9999));
  }
  const mastered=assessmentStatus(quiz,topic).mastered;
  const state={curriculum:{[key]:{quiz,mastered,masteryKind:mastered?'independent':'learning'}}};
  return {id:writer,at,writer,patches:changes({},state,emptySnapshot())};
}
function checkMerged(events,expected,review) {
  for(const ordered of [events,[...events].reverse(),[...events,...events]]) {
    const snapshot=emptySnapshot();
    for(const event of ordered) apply(snapshot,event);
    const state=materialize(snapshot),entry=state.curriculum[key];
    assert.equal(entry.mastered,expected);
    assert.equal(entry.masteryKind,expected?'independent':'learning');
    assert.equal(assessmentStatus(entry.quiz,topic).mastered,expected);
    assert.equal(pointProgress(key,entry).mastered,expected);
    assert.equal(pointProgress(key,entry).review,review);
    // Existing guest saves may still carry the previously independently merged flag.
    entry.mastered=!expected;
    const local={getItem:()=>JSON.stringify(state)};
    const guest=createPhysicsAccount({url:'',key:'',local,session:null});
    assert.equal(guest.initialState.curriculum[key].mastered,expected);
  }
}
test('两台设备分别独立答对一题和两题，合并后面板、章节和左右导航均掌握',()=>{
  checkMerged([deviceEvent('A',1,topic.items.slice(0,1)),deviceEvent('B',2,topic.items.slice(1))],true,false);
});
test('较早首答错误与另一设备三个正确首答合并，保留待巩固，拒绝后到的掌握标记',()=>{
  checkMerged([deviceEvent('A',1,topic.items.slice(0,1),false),deviceEvent('B',2,topic.items)],false,true);
});
test('历史选择题仍认首次独立作答，旧书面自评不能替代新版实验迁移题',()=>{
  const records={};
  for(const item of topic.items) {
    const key=item.key.replace('/model-v1','');
    records[key]={firstAnswer:'0',firstCorrect:true,independent:true,passed:true};
  }
  assert.deepEqual(pointProgress(key,{quiz:records,mastered:true}),{mastered:false,masteryKind:'learning',review:false});
  submitAssessment(records[topic.items[2].key]={},topic.items[2].question,String(topic.items[2].question[2]));
  assert.equal(pointProgress(key,{quiz:records}).mastered,true);
});

test('设备先看解析、另一设备后作答，重复查看不会把更早的提示曝光覆盖',()=>{
  const prefix=['curriculum',key,'quiz',topic.items[0].key,'seen'];
  const peek=(id,at)=>({id,at,writer:id,patches:[{p:prefix,v:true}]});
  const correct=deviceEvent('B',2,topic.items);
  checkMerged([peek('A',1),correct,peek('C',3)],false,true);
  // Seeing a solution after an independent first answer keeps that first answer independent.
  checkMerged([correct,peek('C',3)],true,false);
});
