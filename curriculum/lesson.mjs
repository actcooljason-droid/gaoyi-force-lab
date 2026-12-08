import {modelQuestions,mountModelQuiz} from './course-quiz.mjs';
import {escapeHTML as esc} from './index.mjs';
import {experiments} from './experiments.mjs';
import {apparatusMarkup} from './apparatus.mjs';
import {numericAnswer} from '../assessment/engine.mjs';
import {gradePoint,recordAttempt,matchesPrediction,toleranceForModel,modelPrecision} from './grading.mjs';
const fmt=x=>Number(x.toFixed(3));
const option=(n,t)=>`<span class="cu-letter">${'ABCD'[n]??(n+1)}</span> ${esc(t)}`;
export function mount({target,verify,atom,section,data,readState,writeState,signal,onNavigate,extension,displayTitle}) {
  const key='curriculum:'+atom.id,e=experiments[atom.id]??extension,saved=readState?.(key)??{};
  const state={stage:1,setting:atom.id==='B1-1-1-K1'?35:e?.domain[0],observations:[],quiz:{},...saved};
  const persist=()=>writeState?.(key,structuredClone(state));
  const checkedStage=Number(state.stage);
  state.stage=[1,2,3].includes(checkedStage)?checkedStage:1;
  if(e&&!Number.isFinite(state.setting))state.setting=e.domain[0];
  const items=data.items.filter(q=>q.atom_id===atom.id);
  const listen=(el,type,fn)=>el.addEventListener(type,fn,{signal});
  target.innerHTML=`<article class="cu-article"><h2>${esc(displayTitle??atom.title)}</h2><div data-work></div><p class="cu-source">${esc(section.title)} · 教材第 ${atom.source_pages.join('—')} 页</p><p class="cu-lead">${esc(atom.claim)}</p><details class="cu-details"><summary>概念、例子与适用条件</summary><p>${esc(atom.reason)}</p><p>${esc(atom.worked)}</p><p>${esc(atom.boundary)}</p></details>${onNavigate?'<button type="button" data-text>阅读教材原文</button>':''}</article>`;
  if(onNavigate)listen(target.querySelector('[data-text]'),'click',()=>onNavigate(section.id,'book',atom.id));
  const pane=target.querySelector('[data-work]');
  function renderStage() {
    if(!e){pane.innerHTML='';return;}
    const n=state.stage,q=state.setting;
    pane.innerHTML=`<section class="cu-lab"><h3>${esc(e.name)}</h3><nav class="cu-stage-nav" aria-label="实验阶段">${['实物实验台','规律与模型','动手挑战'].map((title,i)=>`<button type="button" data-stage="${i+1}" aria-pressed="${i+1===n}">${i+1}　${title}</button>`).join('')}</nav><p>${esc(n===1?e.setup:n===2?e.law:e.predict+modelPrecision(e))}</p><div class="cu-bench"><div class="cu-board" data-board></div><div class="cu-inspector"><label class="cu-slider">${esc(e.control)} <output data-setting></output><input type="range" data-setting-input min="${e.domain[0]}" max="${e.domain[1]}" step="${e.domain[2]}" value="${q}"></label>
      ${n<3?`<p class="cu-reading"><span>${esc(e.measured)}</span> <strong data-value></strong></p><button type="button" data-record>记录这次读数</button><div data-measures></div>`:`<label class="cu-field">将仪器设到题定条件，输入你的预测值（${esc(e.outUnit)}）<input inputmode="decimal" data-challenge value="${esc(state.challengeDraft)}"></label><button type="button" data-check>核对预测</button><p role="status" data-message>${esc(state.challengeMessage)}</p>`}
      </div></div></section>`;
    updateInstrument(); updateMeasures();
  }
  function updateInstrument() {
    if(!e)return;
    const q=state.setting;
    pane.querySelector('[data-board]').innerHTML=(e.paint?.(q,state.stage)??apparatusMarkup(atom.id,e,q,state.stage));
    pane.querySelector('[data-setting]').textContent=fmt(q)+' '+e.unit;
    pane.querySelector('[data-setting-input]').value=q;
    const value=pane.querySelector('[data-value]');if(value)value.textContent=fmt(e.fn(q))+' '+e.outUnit;
  }
  function updateMeasures() {
    const el=pane.querySelector('[data-measures]');if(!el)return;
    el.innerHTML=state.observations.length?`<table><caption>我的测量记录</caption><thead><tr><th>${esc(e.control)} / ${esc(e.unit)}</th><th>${esc(e.measured)} / ${esc(e.outUnit)}</th></tr></thead><tbody>${state.observations.map(q=>`<tr><td>${fmt(q)}</td><td>${fmt(e.fn(q))}</td></tr>`).join('')}</tbody></table>`:'';
  }
  renderStage();
  if(e){
    let pointer=null;
    const setFromPointer=ev=>{
      const board=pane.querySelector('[data-board]'), svg=board.querySelector('svg'); if(!svg)return;
      const screen=svg.getScreenCTM();if(!screen)return;
      const local=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(screen.inverse());
      const area=svg.viewBox.baseVal,x=Math.max(0,Math.min(1,(local.x-area.x)/area.width)),y=Math.max(0,Math.min(1,(local.y-area.y)/area.height));
      const [min,max,step]=e.domain;
      let raw;
      if(e.settingFromPoint)raw=e.settingFromPoint(x,y,state.stage);
      else if(atom.id==='B1-1-1-K1'&&state.stage!==2)raw=(145-local.x)/1.12;
      else raw=min+(max-min)*(state.stage!==2&&['lift','fall'].includes(e.kind)?y:x);
      state.setting=fmt(Math.min(max,Math.max(min,min+Math.round((raw-min)/step)*step)));updateInstrument();
    };
    listen(pane,'pointerdown',ev=>{const board=ev.target.closest('[data-board]');if(!board||!ev.isPrimary)return;pointer=ev.pointerId;board.setPointerCapture(pointer);setFromPointer(ev);});
    listen(pane,'pointermove',ev=>{if(pointer===ev.pointerId)setFromPointer(ev);});
    const stop=ev=>{if(pointer===ev.pointerId){pointer=null;persist();}};
    listen(pane,'pointerup',stop);listen(pane,'pointercancel',stop);listen(pane,'lostpointercapture',stop);
    listen(pane,'input',ev=>{if(ev.target.matches('[data-setting-input]')){state.setting=Number(ev.target.value);updateInstrument();persist();}if(ev.target.matches('[data-challenge]')){state.challengeDraft=ev.target.value;state.challengeMessage='';persist();}});
    listen(pane,'click',ev=>{
      const b=ev.target.closest('button');if(!b)return;
      if(b.dataset.stage){state.stage=Number(b.dataset.stage);renderStage();}
      if(b.hasAttribute('data-record')){if(!state.observations.includes(state.setting))state.observations.push(state.setting);updateMeasures();}
      if(b.hasAttribute('data-check')){
        const v=numericAnswer(state.challengeDraft,e.outUnit),correct=e.fn(e.mark);
        if(Math.abs(state.setting-e.mark)>e.domain[2]/3)state.challengeMessage='先将仪器调至题中给出的条件，再提交预测。';
        else if(!String(state.challengeDraft??'').trim()||!Number.isFinite(v))state.challengeMessage='请先填写一个数值。';
        else if(matchesPrediction(v,correct,toleranceForModel(e,correct),e.outUnit)){state.challengePassed=true;state.challengeMessage='预测与模型吻合。'+e.law;}
        else state.challengeMessage='再试一次。'+e.law;
        pane.querySelector('[data-message]').textContent=state.challengeMessage;
      }
      persist();
    });
  }
  const quiz=verify??document.createElement('div');if(!verify)target.append(quiz);
  if (e) {
    mountModelQuiz(quiz,modelQuestions(atom,items,e),state,persist);
    return;
  }
  function quizView(){
    const results=gradePoint(items,state.quiz);
    const status={independent:'独立掌握',variant:'变式复核掌握','self-reviewed':'已记录自评',learning:'学习中'}[results.masteryKind];
    quiz.innerHTML=`<section class="cu-quiz"><h3>验证理解</h3><p class="cu-source">${status} · 独立首答 ${items.filter(q=>state.quiz[q.id]?.independent).length} / ${items.length}</p>${items.map((q,i)=>{
      const s=state.quiz[q.id]??{},choice=q.type==='choice',numeric=q.type==='numeric';
      const input=choice?`<div class="cu-answers">${q.options.map((t,j)=>`<button type="button" data-answer="${j}" aria-pressed="${s.choice===j}">${option(j,t)}</button>`).join('')}</div>`:numeric?`<label class="cu-field">我的数值<input inputmode="decimal" data-draft="numberDraft" value="${esc(s.numberDraft)}"></label><button data-numeric>提交答案</button>`:`<label class="cu-field">我的解释<textarea data-draft="draft">${esc(s.draft)}</textarea></label><button data-reveal>对照评分点</button>`;
      return `<div class="cu-question" data-q="${q.id}"><h4>第 ${i+1} 题 · ${({concept:'概念判断',boundary:'适用条件',transfer:'迁移应用'})[q.ability]??'验证'}</h4><p>${esc(q.prompt)}</p>${input}${s.feedback?`<p role="status" class="cu-feedback">${esc(s.feedback)}</p>`:''}
      ${choice||numeric?`<button class="cu-hint" data-hint>${s.seen?'已查看解析':'查看解析'}</button>${s.seen?`<p>${esc(q.explanation)}</p>`:''}`:(s.reveal?`<div class="cu-rubric">${q.rubric.map((t,j)=>`<label><input type="checkbox" data-rubric="${j}" ${s.rubric?.includes(j)?'checked':''}> ${esc(t)}</label>`).join('')}<button data-self>保存自评</button></div>`:'')}
      </div>`;
    }).join('')}</section>`;
  }
  function commit(){Object.assign(state,gradePoint(items,state.quiz));persist();}
  quizView();
  listen(quiz,'input',ev=>{
    const parent=ev.target.closest('[data-q]');if(!parent)return;
    const s=state.quiz[parent.dataset.q]??={};
    const field=ev.target.dataset.draft;
    if(field){s[field]=ev.target.value;if(field==='draft'){s.selfAssessed=false;s.passed=false;s.rubric=[];s.reveal=false;s.feedback='';parent.querySelector('.cu-rubric')?.remove();}}
    if(ev.target.hasAttribute('data-rubric')){s.rubric=Array.from(parent.querySelectorAll('[data-rubric]:checked'),x=>Number(x.dataset.rubric));s.selfAssessed=false;}
    commit();
  });
  listen(quiz,'click',ev=>{
    const b=ev.target.closest('button'),parent=b?.closest('[data-q]');if(!parent)return;
    const q=items.find(q=>q.id===parent.dataset.q),s=state.quiz[q.id]??={};
    if(b.hasAttribute('data-answer')||b.hasAttribute('data-numeric')){
      const choice=b.hasAttribute('data-answer'),answer=choice?Number(b.dataset.answer):s.numberDraft;
      if(choice)s.choice=answer;
      if(!choice&&!String(answer??'').trim()){s.feedback='请先填写数值。';}
      else {const correct=choice?answer===q.answer:matchesPrediction(answer,q.expected);recordAttempt(s,answer,correct);s.feedback=correct?(s.independent?'独立首答正确。':'订正正确。'):'这次未答对。可查看解析，订正后再完成变式。';}
    }
    if(b.hasAttribute('data-hint'))s.seen=true;
    if(b.hasAttribute('data-reveal')){s.reveal=!!s.draft?.trim();s.seen=s.reveal;s.feedback=s.reveal?'对照评分点核对自己的原答。':'请先写下自己的解释。';}
    if(b.hasAttribute('data-self')){s.selfAssessed=true;s.passed=s.rubric?.length===q.rubric.length;s.feedback=s.passed?'已保存自评，全部评分点已覆盖。':'已保存自评，可继续补充理由。';}
    commit();quizView();
  });
}
