import {gradeAnswer} from '../assessment/engine.mjs';
export function recordAttempt(row,answer,correct) {
  row.attempts??=[];
  if(!row.first) {
    if(typeof row.firstCorrect==='boolean') {
      row.first={value:row.firstAnswer,correct:row.firstCorrect,afterHint:row.independent!==true};
    } else if(!row.attempts.length) {
      row.first={value:answer,correct,afterHint:!!row.seen};
    }
  }
  if(row.first) {
    row.firstAnswer=row.first.value;
    row.firstCorrect=row.first.correct;
    row.independent=row.first.correct===true && row.first.afterHint===false;
  }
  row.attempts.push({answer,correct});
  row.passed=correct;
  row.corrected=correct&&!row.independent;
  if(!correct)row.wrong=true;
}
export function gradePoint(items,rows) {
  const independentFirst=r=>r?.first ? r.first.correct===true && r.first.afterHint===false : r?.independent===true;
  const independent=items.every(q=>independentFirst(rows[q.id])&&rows[q.id]?.passed);
  const recovered=items.every(q=>{const r=rows[q.id];return !!r?.passed&&(independentFirst(r)||r.variantPassed);});
  return {independentMastery:independent,mastered:independent||recovered,masteryKind:independent?'independent':recovered?'variant':items.some(q=>rows[q.id]?.selfAssessed)?'self-reviewed':'learning'};
}
export function settingFor(e,ratio) {
  const [min,max,step]=e.domain;
  return Number(Math.min(max,min+Math.round((max-min)*ratio/step)*step).toFixed(4));
}
export function toleranceForModel(lab, expected) {
  if (Number.isFinite(lab.tolerance)) return lab.tolerance;
  if (lab.kind === 'extended') return Math.max(.000501, Math.abs(expected)*.005);
}
export function modelPrecision(lab) {
  if (lab.kind !== 'extended' && !Number.isFinite(lab.tolerance)) return '';
  return '需要近似时可保留 '+(lab.decimals??3)+' 位小数。';
}
export function matchesPrediction(raw,expected,tolerance=Math.max(.012,Math.abs(expected)*.012),unit='') {
  return gradeAnswer(['',unit,expected,'',tolerance],raw);
}
