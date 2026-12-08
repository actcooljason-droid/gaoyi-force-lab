import {escapeHTML as esc} from './index.mjs';
import {getBookPractice} from './practice-library.mjs';

const reportedPages={
  'B1-1-1':[11,13], 'B1-1-2':[16,15,17], 'B1-1-3':[21,22], 'B1-1-4':[27],
  'B1-2-1':[36,37], 'B1-2-2':[39,40], 'B1-2-3':[42,45,44], 'B1-2-4':[47,49],
  'B1-4-1':[84,86], 'B1-4-2':[88,90,91], 'B1-4-3':[94], 'B1-4-4':[99,101],
  'B1-4-5':[104,106], 'B1-4-6':[109,111]
};
const imageURL=(dir,name)=>new URL('./'+dir+'/'+name,import.meta.url).href;
const paragraphs=s=>s.split(/(?=（\d+）)/).filter(Boolean).map(t=>'<p>'+esc(t)+'</p>').join('');
function showSource(book,printed,pdf) {
  return `<details class="cu-details" data-source-page><summary>对照印刷第 ${printed} 页原版（PDF 第 ${pdf} 页）</summary><div data-original="${imageURL('pages',book.id+'/'+printed+'.webp')}"></div></details>`;
}
function bindOriginal(target,signal){
  target.addEventListener('toggle',ev=>{
    const details=ev.target;if(!details.matches?.('[data-source-page]')||!details.open)return;
    const host=details.querySelector('[data-original]');if(host.firstChild)return;
    const im=new Image();im.alt=details.querySelector('summary').textContent;im.src=host.dataset.original;host.append(im);
  },{capture:true,signal});
}
export async function mount(ctx) {
  const {view,section,chapter,book,atom,data,target,verify,signal,readState,writeState,onNavigate}=ctx;
  if(view==='lesson')return;
  const next=(sectionId,view,pointId)=>onNavigate?.(sectionId,view,pointId);
  const all=book.chapters.flatMap(c=>c.sections),sectionNo=all.findIndex(s=>s.id===section.id);
  const practiceReady=section.capabilities?.practice||book.id==='B1';
  if(view==='book'){
    const {default:pages}=await import('./readings/'+section.id+'.mjs');if(signal.aborted)return;
    const index=section.points.findIndex(p=>p.id===atom.id);
    const start=reportedPages[section.id]?.[index]??atom.source_pages[0];
    const readerKey='curriculum:reader:'+atom.id,jumpKey='curriculum:reader-jump:'+section.id;
    const incoming=readState?.(jumpKey),edge=incoming?.edge==='last'?pages.at(-1)?.page:incoming?.edge==='first'?pages[0]?.page:undefined;
    const requested=Number(ctx.page??incoming?.page??edge??readState?.(readerKey)?.page??start);
    let page=pages.find(p=>p.page===requested)??(incoming?.edge==='last'?pages.at(-1):incoming?.edge==='first'?pages[0]:pages.find(p=>p.page===start))??pages[0];
    if(incoming)writeState?.(jumpKey,null);
    const remember=()=>writeState?.(readerKey,{page:page?.page});
    function supplement(item){return `<figure class="cu-supplement"><img loading="lazy" src="${imageURL('layout',item.src)}" alt="${esc(item.caption)}"><figcaption>${esc(item.caption)}</figcaption>${item.text?'<div class="cu-formula">'+esc(item.text)+'</div>':''}</figure>`;}
    function body(p){if(!p)return '';const extras=p.supplements??[];return extras.filter(i=>i.after<0).map(supplement).join('')+p.paragraphs.map((t,i)=>'<p>'+esc(t)+'</p>'+extras.filter(s=>s.after===i).map(supplement).join('')).join('')+extras.filter(i=>i.after>=p.paragraphs.length).map(supplement).join('');}
    const render=()=>{
      const pp=page?.page??data.pages[0].print,pdf=data.pages.find(p=>p.print===pp)?.pdf;
      target.innerHTML=`<article class="cu-article"><p class="cu-source">${esc(book.sourceTitle)} · ${esc(chapter.title)}</p><h2>${esc(section.title)}</h2><p class="cu-focus">当前知识点　${esc(atom.title)}</p><label class="cu-page-selector">教材页 <select data-pg>${pages.map(p=>`<option value="${p.page}" ${p.page===pp?'selected':''}>第 ${p.page} 页</option>`).join('')}</select></label><div class="cu-prose">${page?.adapted?'<p class="cu-adapt">教学情境改写</p>':''}${body(page)}</div>${(page?.figures??[]).map(f=>`<figure><img loading="lazy" src="${imageURL('figures',f.src)}" alt="${esc(f.caption)}"><figcaption>${esc(f.caption)}</figcaption></figure>`).join('')}${page?.adapted?'':showSource(book,pp,pdf)}
      <nav class="cu-page-nav">${pages.indexOf(page)>0?'<button data-pg-delta="-1">上一页</button>':sectionNo>0?'<button data-section-delta="-1">上一部分</button>':''}${pages.indexOf(page)<pages.length-1?'<button data-pg-delta="1">下一页</button>':sectionNo<all.length-1?'<button data-section-delta="1">下一部分</button>':''}${onNavigate?'<button data-go="lesson">返回本知识点</button>':''}${ctx.onReturnToExercise?'<button data-original-question>返回原题</button>':onNavigate&&practiceReady?'<button data-go="practice">进入本节原题</button>':''}</nav></article>`;
    };
    render();bindOriginal(target,signal);
    target.addEventListener('change',ev=>{if(ev.target.matches('[data-pg]')){page=pages.find(p=>p.page===Number(ev.target.value));remember();render();}},{signal});
    target.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-original-question')){remember();ctx.onReturnToExercise();return;}
      if(b.dataset.pgDelta){page=pages[pages.indexOf(page)+Number(b.dataset.pgDelta)];remember();render();}
      if(b.dataset.go){remember();next(section.id,b.dataset.go,atom.id);}
      if(b.dataset.sectionDelta){remember();const delta=Number(b.dataset.sectionDelta),other=all[sectionNo+delta];if(other){writeState?.('curriculum:reader-jump:'+other.id,{edge:delta>0?'first':'last'});next(other.id,'book',other.points[delta>0?0:other.points.length-1]?.id);}}},{signal});
    if(verify){
      verify.innerHTML=`<section class="cu-quiz"><h3>对照知识点</h3><p>${esc(atom.claim)}</p><p>${esc(atom.worked)}</p>${onNavigate?'<button data-unit>进入知识点验证</button>':''}</section>`;
      verify.querySelector('[data-unit]')?.addEventListener('click',()=>next(section.id,'lesson',atom.id),{signal});
    }
    return;
  }
  const isReview=view==='review',id=isReview?chapter.id:section.id,title=isReview?'复习与提高':'练习与应用';
  const external=await getBookPractice(id);
  if(signal.aborted)return;
  if((book.id!=='B1'&&!external)||section.mode==='force'){
    target.innerHTML=`<article class="cu-article"><h2>${esc(title)}</h2><p>本章的逐题解析正在整理。可以先进入对应知识点，完成概念、适用条件与迁移练习。</p>${onNavigate?'<button data-unit>进入知识点</button>':''}</article>`;
    target.querySelector('[data-unit]')?.addEventListener('click',()=>next(section.id,'lesson',atom.id),{signal});return;
  }
  const [{default:questions},{solutions}]=external?[{default:external.questions},{solutions:{[id]:external.solutions}}]:await Promise.all([import('./practice/'+id+'.mjs'),import('./solutions.mjs')]);if(signal.aborted)return;
  const key='curriculum:practice:'+id,stored=readState?.(key)??{},sol=solutions[id]??[];
  let current=Math.max(0,Math.min(questions.length-1,Number(ctx.exerciseIndex??stored.current)||0));
  const label=q=>(q.group?q.group+' 组 · ':'')+'第 '+q.number+' 题';
  const save=()=>{stored.current=current;writeState?.(key,structuredClone(stored));};
  function render(){
    const q=questions[current],qkey=q.group+q.number,draft=stored[qkey]??{},result=sol[current];
    target.innerHTML=`<article class="cu-article"><p class="cu-source">${esc(book.title)} · ${esc(isReview?chapter.title:section.title)} · 印刷第 ${q.page} 页</p><h2>${title}</h2>
      <label class="cu-page-selector">选题 <select data-pick>${questions.map((t,i)=>`<option value="${i}" ${i===current?'selected':''}>${label(t)}</option>`).join('')}</select></label>
      <h3>${label(q)}</h3>${q.adapted?'<p class="cu-adapt">教学情境改写</p>':''}<div class="cu-prose">${paragraphs(q.text)}</div>${q.table?`<div class="cu-table"><table>${q.table.map((r,i)=>'<tr>'+r.map(v=>i?'<td>'+esc(v)+'</td>':'<th>'+esc(v)+'</th>').join('')+'</tr>').join('')}</table></div>`:''}
      ${q.figures.map(f=>`<figure><img loading="lazy" src="${imageURL(external?.figureDirectory??'practice-figures',f+'.webp')}" alt="${esc(f.startsWith('表')?f:'图 '+f)}"><figcaption>${esc(f.startsWith('表')?f:'图 '+f)}</figcaption></figure>`).join('')}
      <label class="cu-field">我的解题过程<textarea data-workdraft>${esc(draft.text)}</textarea></label>
      ${result?`<details class="cu-details" data-solution ${draft.seen?'open':''}><summary>参考答案与解析</summary>${paragraphs(result)}</details>`:'<p>本题参考解析待核对。</p>'}
      <nav class="cu-page-nav">${current>0?'<button data-delta="-1">上一题</button>':''}${current<questions.length-1?'<button data-delta="1">下一题</button>':''}<button data-go="book">返回教材</button><button data-go="lesson">返回知识点</button></nav></article>`;
    if(verify)verify.innerHTML=`<div class="cu-quiz"><h3>练习记录</h3><p>本组共 ${questions.length} 道题，已写作答 ${questions.filter(p=>stored[p.group+p.number]?.text?.trim()).length} 道。</p><p>课本原题的作答和查看解析记录在本机保存。</p></div>`;
  }
  render();
  function select(i){current=i;save();render();}
  target.addEventListener('change',ev=>{if(ev.target.matches('[data-pick]'))select(Number(ev.target.value));},{signal});
  function markSolutionSeen() {
    const q=questions[current], entry=stored[q.group+q.number]??={};
    if (entry.seen) return;
    entry.seen=true;
    save();
  }
  target.addEventListener('click',ev=>{
    const summary=ev.target.closest('[data-solution] > summary');
    if(summary && !summary.parentElement.open) markSolutionSeen();
    const b=ev.target.closest('button');
    if(b?.dataset.delta)select(current+Number(b.dataset.delta));
    if(b?.dataset.go)next(section.id,b.dataset.go,atom.id);
  },{signal});
  target.addEventListener('input',ev=>{if(ev.target.matches('[data-workdraft]')){const q=questions[current],s=stored[q.group+q.number]??={};s.text=ev.target.value;save();}},{signal});
  target.addEventListener('toggle',ev=>{
    if(ev.target.matches?.('[data-solution]') && ev.target.open) markSolutionSeen();
  },{capture:true,signal});
}
