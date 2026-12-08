import {catalog} from './catalog.mjs';
import {assessmentStatus} from '../assessment/engine.mjs';
import {gradePoint} from './grading.mjs';

// The three semantic IDs are part of the textbook question-bank contract.
// The experimental transfer item has a separate identity from the written response.
const abilities=['concept','boundary','transfer'];
const topics=new Map();
for(const book of catalog) for(const chapter of book.chapters) for(const section of chapter.sections) {
  if(section.mode==='force') continue;
  for(const point of section.points) {
    const items=abilities.map(ability=>{
      const id=point.id+'-'+ability;
      const key=ability==='transfer' && point.studio ? id+'/model-v1' : id;
      return {id,key,variants:[1,2]};
    });
    topics.set('curriculum:'+point.id,{id:point.id,model:point.studio,items});
  }
}

export function withLegacyFirsts(records,items) {
  let result=records;
  for(const item of items) {
    const old=records[item.key];
    if(!old || old.first || typeof old.firstCorrect!=='boolean') continue;
    if(result===records) result={...records};
    result[item.key]={...old,first:{value:old.firstAnswer,correct:old.firstCorrect,afterHint:old.independent!==true}};
  }
  return result;
}

export function pointProgress(key,entry) {
  const topic=topics.get(key);
  if(!topic) return null;
  const records=entry?.quiz??{};
  if(topic.model) {
    const status=assessmentStatus(withLegacyFirsts(records,topic.items),topic);
    const masteryKind=status.mastered ? (status.evidence.includes('variant')?'variant':'independent') : 'learning';
    return {mastered:status.mastered,masteryKind,review:status.evidence.includes('review')};
  }
  const result=gradePoint(topic.items,records);
  const review=!result.mastered && topic.items.some(({id})=>{
    const r=records[id];
    return !!r && (r.seen || r.wrong || r.passed===false);
  });
  return {...result,review};
}

// Called on the assembled storage view, after the per-field merge has chosen
// the first submission. An older independently merged success flag is advisory.
export function reconcileCourseProgress(state) {
  for(const [key,entry] of Object.entries(state.curriculum??{})) {
    if(!entry || (!entry.quiz && entry.mastered===undefined)) continue;
    const result=pointProgress(key,entry);
    if(result) {
      entry.mastered=result.mastered;
      entry.masteryKind=result.masteryKind;
      if('independentMastery' in entry) entry.independentMastery=result.masteryKind==='independent';
    }
  }
  return state;
}
