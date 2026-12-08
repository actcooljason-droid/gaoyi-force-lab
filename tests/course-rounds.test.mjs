import test from 'node:test';
import assert from 'node:assert/strict';
import { modelQuestions } from '../curriculum/course-quiz.mjs';
import { assessmentRound, assessmentStatus, submitAssessment, peekAssessment } from '../assessment/engine.mjs';
import {experiments} from '../curriculum/experiments.mjs';
import first from '../curriculum/sections/B1-1-1.mjs';
test('通用课的三道核心题共用两次追加名额，看过答案不算掌握',()=>{
 const atom=first.atoms[0], lab=experiments[atom.id], records={};
 const topic=modelQuestions(atom,first.items.filter(q=>q.atom_id===atom.id),lab);
 assert.equal(topic.items.length,3);
 for (const item of topic.items) {
   assert.equal(item.variants.length,2);
   assert.notEqual(item.variants[0][0],item.variants[1][0]);
   peekAssessment(records[item.key]={});
 }
 const round=assessmentRound(records,topic);
 assert.equal(round.entries.length,5);assert.equal(round.status.mastered,false);
 const entry=round.entries[3];submitAssessment(records[entry.key]={},entry.question,String(entry.question[2]));
 assert.equal(assessmentStatus(records,topic).verified,1);
});
