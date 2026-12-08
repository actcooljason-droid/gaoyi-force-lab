import {withLegacyFirsts} from './point-progress.mjs';
import {assessmentRound,peekAssessment,startNextRound,submitAssessment} from '../assessment/engine.mjs';
import {settingFor,modelPrecision,toleranceForModel} from './grading.mjs';

const neat = value => Number(value.toPrecision(6));
const roles = {concept:'概念判断',boundary:'适用条件',transfer:'迁移应用'};
function at(lab,x) { return lab.control + '为 ' + neat(x) + ' ' + lab.unit; }

export function modelQuestions(atom, questions, lab) {
  const numberTask=(prompt,value,why)=>[
    prompt+modelPrecision(lab),lab.outUnit,neat(value),why,toleranceForModel(lab,value)
  ];
  const items = questions.map((q,index) => {
    const numeric = q.type !== 'choice';
    const coreX = settingFor(lab,.72);
    const question = numeric ? numberTask(
      lab.setup + ' 当' + at(lab,coreX) + '时，' + lab.measured + '是多少？',
      lab.fn(coreX),lab.law
    ) : [q.prompt,q.options,q.answer,q.explanation];
    const low = settingFor(lab,[.1,.2,.32][index]);
    const high = settingFor(lab,[.83,.91,1][index]);
    const from = index===1 ? high : low, to = index===1 ? low : high;
    const a=lab.fn(from), b=lab.fn(to);
    const difference=b-a;
    const delta=Math.abs(difference)<=Number.EPSILON*32*Math.max(1,Math.abs(a),Math.abs(b))?0:neat(difference);
    const explanation = lab.law + ' 两次读数依次为 ' + neat(lab.fn(from))+' '+lab.outUnit+' 和 '+neat(lab.fn(to))+' '+lab.outUnit+'。';
    const compare = [lab.setup+' 将'+lab.control+'从 '+from+' '+lab.unit+' 调到 '+to+' '+lab.unit+'，其余条件不变。'+lab.measured+'怎样变化？',
      ['增大','减小','保持不变'],delta>0?0:delta<0?1:2,explanation];
    const change = numberTask(lab.setup+' 先在'+at(lab,from)+'时测量，再在'+at(lab,to)+'时测量。第二次读数减去第一次，差值是多少？',
      delta,explanation+' 差值为 '+delta+' '+lab.outUnit+'。');
    const extraX=settingFor(lab,[.46,.58,.06][index]);
    const prediction=numberTask(lab.setup+' 单独改变一个条件。'+at(lab,extraX)+'时，预测'+lab.measured+'的读数。',
      lab.fn(extraX),lab.law+' 代入该条件得到 '+neat(lab.fn(extraX))+' '+lab.outUnit+'。');
    return {key:q.id+(numeric?'/model-v1':''),role:roles[q.ability]||'迁移应用',question,
      variants:index===0?[compare,prediction]:index===1?[change,compare]:[prediction,change]};
  });
  return {id:atom.id,items};
}

function el(tag,text,cls) {
  const n=document.createElement(tag);
  if (text!=null) n.textContent=text;
  if (cls) n.className=cls;
  return n;
}
function button(text,action,cls) {
  const b=el('button',text,cls);b.type='button';b.onclick=action;return b;
}
function title(entry) {
  return entry.variant<0 ? '核心题 '+(entry.index+1) : '变式 '+(entry.index+1)+'·'+(entry.variant+1);
}
export function mountModelQuiz(host, topic, state, persist) {
  const records=state.quiz=withLegacyFirsts(state.quiz,topic.items);
  function draw() {
    const round=assessmentRound(records,topic);
    const entry=round.history.find(q=>q.key===state.quizCursor) || round.entries[0];
    const record=records[entry.key]??={};
    const [prompt,options,answer,why]=entry.question;
    const multiple=Array.isArray(options);
    const card=el('section',null,'card cu-question'), controls=el('div',null,'actions');
    card.dataset.q=entry.key;
    card.append(el('p',title(entry)+' · '+entry.role,'kicker'),el('h3',prompt,'question-stem'));
    function select(value) { record.draft=value; record.visible=false; feedback.hidden=true;persist(); }
    if (multiple) {
      for (const [i,label] of options.entries()) {
        const row=el('label',null,'choice'),input=el('input');
        input.type='radio';input.name='unit-answer';input.value=String(i);
        input.checked=String(record.draft)===String(i);
        input.oninput=()=>select(String(i));
        row.append(input,document.createTextNode(' '+label));card.append(row);
      }
    } else {
      const label=el('label','数值答案（'+options+'）','cu-field'),input=el('input');
      input.type='text';input.inputMode='decimal';input.value=record.draft??'';input.oninput=()=>select(input.value);
      label.append(input);card.append(label);
    }
    const feedback=el('div',null,'feedback');
    feedback.setAttribute('aria-live','polite');feedback.hidden=!record.visible;
    if(record.visible){
      const msg=record.mark==='peek'?'已看解析':record.correct ? record.first?.correct&&!record.first?.afterHint?'首次独立答对':'订正正确':'需要订正';
      feedback.append(el('strong',msg),el('p','参考答案　'+(multiple?options[answer]:answer+' '+options)),el('p',why));
    }
    function update() {
      const status=assessmentRound(records,topic).status;
      state.mastered=status.mastered;
      state.masteryKind=status.mastered ? status.evidence.includes('variant')?'variant':'independent' : 'learning';
      persist();draw();
    }
    controls.append(button('提交答案',()=>{
      if(!String(record.draft??'').trim()){feedback.textContent='请先作答。';feedback.hidden=false;return;}
      submitAssessment(record,entry.question,record.draft);update();
    },'primary'),button('看解析',()=>{peekAssessment(record);update();}));
    card.append(controls,feedback);
    const nav=el('nav',null,'actions cu-question-nav');
    nav.setAttribute('aria-label','选择本轮验证题');
    function jump(q) {
      const b=button(title(q),()=>{state.quizCursor=q.key;persist();draw();});
      b.setAttribute('aria-pressed',String(q.key===entry.key));b.classList.toggle('active',q.key===entry.key);
      b.dataset.quizKey=q.key;return b;
    }
    nav.append(...round.entries.map(jump));
    const progress='已独立验证 '+round.status.verified+' / 3 项'+(round.status.mastered?' · 已掌握':'');
    host.replaceChildren(el('h2','即时验证'),el('p','第 '+round.number+' 轮 · '+progress,'cu-source'),card,nav);
    if(round.nextRound)host.append(button('开始下一轮复测',()=>{
      startNextRound(records,topic);delete state.quizCursor;persist();draw();
    }));
    if(round.exhausted)host.append(el('p','本知识点待巩固。可返回模型和教材，重新梳理判断依据。','cu-source'));
    const earlier=round.history.filter(q=>!round.entries.some(x=>x.key===q.key));
    if(earlier.length){
      const history=el('details');history.append(el('summary','前几轮作答'),...earlier.map(jump));host.append(history);
    }
  }
  draw();
}
