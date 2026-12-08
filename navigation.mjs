import { resourcePanel } from './workbench.mjs';

function node(tag, text, cls) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
const ordinal = n => String(n);

export function mountNavigation(host, directory, selected, mode, actions) {
  const oldScroll = host.scrollTop;
  const sameLocation = host.dataset.point === selected.id && host.dataset.mode === mode;
  const previousOpen = sameLocation ? new Set([...host.querySelectorAll('details[open]')].map(el=>el.dataset.branch)) : null;
  host.dataset.point = selected.id;
  host.dataset.mode = mode;
  const tabs=node('div',undefined,'tabs path-tabs');
  tabs.setAttribute('role','group');
  tabs.setAttribute('aria-label','知识导航方式');
  for (const name of ['教材目录','知识体系']) {
    const btn=node('button',name);
    btn.dataset.nav=name;
    btn.setAttribute('aria-pressed',String(name===mode));
    btn.classList.toggle('active',name===mode);
    btn.onclick=()=>actions.mode(name);
    tabs.append(btn);
  }
  const input=node('input',undefined,'find-topic');
  input.type='search'; input.placeholder='查找知识点'; input.setAttribute('aria-label','查找知识点');
  const results=node('div',undefined,'search-results');
  const body=node('div',undefined,'nav-tree');
  host.replaceChildren(node('h2','学习导航'),tabs,input,results,body);
  function branch(parent,title,key,selectedHere,cls='') {
    const details=node('details',undefined,cls);
    details.open=previousOpen ? previousOpen.has(key) : selectedHere;
    details.dataset.branch=key;
    details.append(node('summary',title));
    parent.append(details);
    return details;
  }
  function leaf(parent,point,showLocation=false) {
    const button=node('button',point.title,'leaf');
    button.type='button';
    button.dataset.leaf=point.id;
    if (showLocation) button.append(node('small',point.book.title+' · '+point.section.title));
    if (point.id===selected.id) {button.classList.add('active');button.setAttribute('aria-current','page');}
    if (actions.mastered(point)) button.append(node('span',' ✓','learned'));
    button.onclick=()=>actions.point(point);
    parent.append(button);
  }
  function exercise(parent,title,callback,attr) {
    const button=node('button',title,'sectionExercise');
    if (attr) Object.assign(button.dataset,attr);
    button.onclick=callback;
    parent.append(button);
    return button;
  }
  function chapterLinks(parent,chapter) {
    const point=chapter.sections.find(s=>s.points.length)?.points[0];
    if (!point) return;
    const supplemental=resourcePanel(point,undefined,true);
    if (supplemental) parent.append(supplemental);
    if (chapter.id==='B1-3' || chapter.capabilities?.review) {
      const b=exercise(parent,'章末 · 复习与提高',()=>actions.review(chapter));
      if (chapter.id==='B1-3') b.id='chapterReview';
    }
    const paper=node('button','章节验证卷 · 待添加','paper-slot');
    paper.disabled=true;paper.dataset.paperChapter=chapter.id;parent.append(paper);
  }
  if (mode==='教材目录') {
    for (const book of directory.books) {
      const bk=branch(body,book.title,'book/'+book.id,book.id===selected.book.id,'nav-book');
      for (const chapter of book.chapters) {
        const ch=branch(bk,'第 '+ordinal(chapter.number)+' 章　'+chapter.title,chapter.id,chapter.id===selected.chapter.id,'nav-chapter');
        for (const section of chapter.sections) {
          const sec=branch(ch,'第 '+ordinal(section.number)+' 节　'+section.title,section.id,section.id===selected.section.id,'nav-section');
          for (const point of section.points) leaf(sec,point);
          if (section.points.length && (chapter.id==='B1-3' || actions.supportsPractice(section.points[0]))) {
            const btn=exercise(sec,'练习与应用',()=>actions.practice(section),{section:chapter.id==='B1-3' ? String(section.number-1) : section.id});
            if (section.id===selected.section.id) btn.id='allEx';
          }
        }
        chapterLinks(ch,chapter);
      }
    }
  } else {
    for (const [domain,families] of directory.domains) {
      const area=branch(body,domain,'domain/'+domain,domain===selected.domain,'nav-book');
      for (const [family,strands] of families) {
        const familyKey=domain+'/'+family;
        const ch=branch(area,family,'discipline/'+familyKey,family===selected.family,'nav-chapter');
        for (const [name,points] of strands) {
          const sec=branch(ch,name,familyKey+'/'+name,points.includes(selected),'nav-section');
          for (const point of points) leaf(sec,point);
        }
      }
    }
    const quick=node('div',undefined,'chapter-links');
    if (selected.force || actions.supportsPractice(selected)) {
      const b=exercise(quick,'本节 · 练习与应用',()=>actions.practice(selected.section));
      b.id='allEx';
    }
    chapterLinks(quick,selected.chapter);
    body.append(quick);
  }
  input.oninput=()=>{
    const query=input.value.trim().toLowerCase();
    body.hidden=Boolean(query);
    results.replaceChildren();
    if (!query) return;
    for (const point of directory.points.values()) {
      if ((point.title + ' ' + point.statement).toLowerCase().includes(query)) leaf(results,point,true);
    }
    if (!results.children.length) results.append(node('p','没有找到对应知识点，试试教材里的关键词。'));
  };
  host.scrollTop=sameLocation ? oldScroll : 0;
}
