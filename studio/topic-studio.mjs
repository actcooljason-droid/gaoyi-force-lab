import { defs, clamp } from "./apparatus.mjs";
import { fitStudioBoard, studioFrame } from "./shell.mjs";

const sections = { bench: "实物场景", model: "力学模型分析", challenge: "动手测试" };
const copy = (obj) => structuredClone(obj);
const tones = ["A", "B", "R"];
const readNote = (note, state) => typeof note === "function" ? note(state) : (note || "");

// When handles coincide, spread only the touch targets. The instrument and the model stay put.
function separate(handles, bounds) {
  const placed = [];
  return handles.map(({x, y}) => {
    const limit = (cx, cy) => ({x:clamp(cx,22,bounds.width-22), y:clamp(cy,22,bounds.height-22)});
    const preferred = limit(x,y);
    const clear = p => placed.every(q => Math.hypot(p.x-q.x,p.y-q.y) >= 44);
    let position = preferred;
    if (!clear(position)) {
      const candidates = [];
      for (const radius of [22,45,68,90])
        for (const angle of [-90,90,0,180,-45,45,-135,135])
          candidates.push(limit(x+radius*Math.cos(angle*Math.PI/180), y+radius*Math.sin(angle*Math.PI/180)));
      position = candidates.find(clear) ?? preferred;
    }
    placed.push(position);
    return position;
  });
}

export function mountTopicStudio(host, lesson, topic, saved) {
  const fig = '<svg class="topic-figure" viewBox="0 0 500 250" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="topic-figure-title"><title id="topic-figure-title"></title>'
    + defs + '<g data-drawing></g></svg>';
  host.classList.add("topic-studio");
  host.dataset.topic = lesson.id;
  host.innerHTML = studioFrame(fig, "topic-readout");
  const get = selector => host.querySelector(selector);
  const stage = get(".studio-stage"), svg = get(".topic-figure"), pieces = get(".studio-pieces"),
    drawing = get("[data-drawing]"), status = get(".studio-status"), toolbar = get(".studio-tools"),
    meters = get(".studio-meters"), expand = get(".studio-expand"), announcer = get("[data-announce]");
  const links = Object.entries(sections).map(([key,name]) => {
    const a = document.createElement("a");
    a.dataset.part = key;
    a.textContent = name;
    get(".studio-tabs").append(a);
    return a;
  });
  const grips = new Map(), pointers = new Map(), buttons = new Map();
  let part, config, state, list = [], actions = [], frame = 0, disposed = false;
  saved.experiment ??= copy(topic.initial);
  saved.answer ??= copy(topic.challenge.initial);

  function say() {
    announcer.textContent = config.metrics(state).map(([n,v,u])=>n+" "+v+" "+(u||"")).join("，")+"。"+status.textContent;
  }
  function tool(id, title, primary=false, pressed, disabled=false) {
    let b=buttons.get(id);
    if (!b) {
      b=document.createElement("button");
      b.type="button"; b.dataset.action=id;
      buttons.set(id,b); toolbar.append(b);
    }
    b.textContent=title;
    b.classList.toggle("studio-primary",primary);
    if (typeof pressed==="boolean") b.setAttribute("aria-pressed",String(pressed));
    else b.removeAttribute("aria-pressed");
    b.disabled=Boolean(disabled);
  }
  function updatePanel() {
    const reading=config.metrics(state);
    while(meters.children.length < reading.length) {
      const row=document.createElement("div");
      row.innerHTML='<span class="meter-name"></span><strong></strong><small></small>';
      meters.append(row);
    }
    while(meters.children.length>reading.length) meters.lastElementChild.remove();
    meters.style.setProperty("--reading-count",String(reading.length));
    reading.forEach(([name,value,unit],i)=>{
      const row=meters.children[i];
      row.dataset.color=tones[i];
      row.children[0].textContent=name;
      row.children[1].textContent=value;
      row.children[1].classList.toggle("word-reading", String(value).length>5 || /[\u3400-\u9fff]/.test(String(value)));
      row.children[2].textContent=unit??"";
    });
    const judged=part==="challenge" && saved.result;
    status.textContent=judged ? judged.feedback : readNote(config.note,state);
    if (part==="challenge" && saved.hintOpen && config.hint)
      status.textContent += (status.textContent ? " " : "") + config.hint;
    if(judged) status.dataset.result=judged.ok ? "success":"retry";
    else status.removeAttribute("data-result");
    actions=config.actions?.(state)??[];
    const current=new Set(["reset",...actions.map(a=>a.id)]);
    for(const a of actions) tool(a.id,a.label,false,a.pressed,a.disabled);
    if(part==="challenge") {
      tool("check","检验操作",true); current.add("check");
      if(config.hint) {tool("hint",saved.hintOpen?"收起提示":"提示",false,!!saved.hintOpen); current.add("hint");}
    }
    tool("reset","重置");
    for(const [id,b] of buttons) if(!current.has(id)) {b.remove();buttons.delete(id);}
  }
  function buttonFor(h) {
    let b=grips.get(h.id);
    if (!b) {
      b=document.createElement("button"); b.type="button";
      b.className="studio-grip topic-grip"; b.dataset.handle=h.id;
      b.innerHTML='<span aria-hidden="true"></span>';
      pieces.append(b); grips.set(h.id,b);
    }
    b.setAttribute("aria-label","拖动"+h.label+"，方向键可微调"+(h.releaseLabel?"，按回车"+h.releaseLabel:""));
    b.dataset.tone=h.tone??"A";
    b.firstElementChild.textContent=h.badge??"";
    b.classList.toggle("has-badge",Boolean(h.badge));
    return b;
  }
  function positionHandles() {
    const matrix=svg.getScreenCTM(), box=pieces.getBoundingClientRect();
    if(!matrix || box.width<1 || box.height<1) return;
    const modelPoints=list.map(h=>({x:matrix.a*h.x+matrix.e-box.left,y:matrix.d*h.y+matrix.f-box.top}));
    const places=separate(modelPoints,box);
    list.forEach((h,i)=>{
      const b=buttonFor(h), at=places[i], tip=modelPoints[i];
      b.style.left=at.x+"px"; b.style.top=at.y+"px";
      const dx=tip.x-at.x, dy=tip.y-at.y, distance=Math.hypot(dx,dy);
      b.classList.toggle("offset-handle",distance>3);
      if(distance>3) {
        b.style.setProperty("--leader-width",distance+"px");
        b.style.setProperty("--leader-angle",Math.atan2(dy,dx)+"rad");
      }
      if(h.body) {
        let body=b.querySelector(".grip-barrel");
        if(!body) {
          body=document.createElement("i");body.className="grip-barrel";
          body.setAttribute("aria-hidden","true");b.append(body);
        }
        body.style.left="calc(50% + "+(matrix.a*h.body.x+matrix.e-box.left-at.x)+"px)";
        body.style.top="calc(50% + "+(matrix.d*h.body.y+matrix.f-box.top-at.y)+"px)";
        body.style.width=Math.max(28,h.body.length*matrix.a)+"px";
        body.style.transform="translate(-50%,-50%) rotate("+h.body.angle+"rad)";
      } else if(b.lastElementChild.classList.contains("grip-barrel")) b.lastElementChild.remove();
    });
    const ids=new Set(list.map(h=>h.id));
    for(const [id,b] of grips) if(!ids.has(id)){b.remove();grips.delete(id);}
  }
  function render() {
    if(disposed||!part) return;
    list=config.handles(state);
    drawing.innerHTML=config.draw(state);
    updatePanel();
    if(!pointers.size) fitStudioBoard(stage);
    positionHandles();
  }
  function schedule() {
    if(!frame && !disposed) frame=requestAnimationFrame(()=>{frame=0;render();});
  }
  function edited() { if(part==="challenge") saved.result=null; }
  pieces.onpointerdown=e=>{
    const b=e.target.closest("[data-handle]");
    if(!b || (e.pointerType==="mouse" && e.button!==0)) return;
    const h=list.find(v=>v.id===b.dataset.handle), matrix=svg.getScreenCTM();
    if(!h || !matrix?.a || !matrix.d || [...pointers.values()].some(p=>p.id===h.id)) return;
    e.preventDefault(); b.focus({preventScroll:true}); b.classList.add("is-held");
    // Removing a previous answer can shorten the inspector. Keep the apparatus still under the finger.
    if(!pointers.size) stage.style.minHeight=stage.clientHeight+"px";
    pointers.set(e.pointerId,{id:h.id,x:h.x,y:h.y,b,startX:e.clientX,startY:e.clientY,scaleX:matrix.a,scaleY:matrix.d,release:h.end});
    b.setPointerCapture(e.pointerId);
  };
  function move(e) {
    const p=pointers.get(e.pointerId);
    if(!p) return;
    const h=config.handles(state).find(v=>v.id===p.id);
    if(!h) return;
    h.move(state,p.x+(e.clientX-p.startX)/p.scaleX,p.y+(e.clientY-p.startY)/p.scaleY);
    edited(); schedule();
  }
  pieces.onpointermove=move;
  function end(e) {
    const p=pointers.get(e.pointerId);
    if(!p) return;
    if(e.type==="pointerup" && (e.clientX!==p.startX || e.clientY!==p.startY)) move(e);
    p.release?.(state);
    pointers.delete(e.pointerId);p.b.classList.remove("is-held");
    if(!pointers.size) stage.style.removeProperty("min-height");
    render();say();
  }
  pieces.onpointerup=pieces.onpointercancel=pieces.onlostpointercapture=end;
  pieces.onkeydown=e=>{
    const shift={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    const h=list.find(v=>v.id===e.target.dataset.handle);
    if(h?.end && (e.key==="Enter" || e.key===" ")) {
      e.preventDefault();h.end(state);render();say();return;
    }
    if(!shift || !h) return;
    e.preventDefault();
    const step=(h.step??5)*(e.shiftKey?4:1);
    const before=JSON.stringify(state);
    // A single arrow key must reach the next detent on instruments with discrete positions.
    for(let delta=step;delta<=Math.max(500,step);delta+=step) {
      h.move(state,h.x+shift[0]*delta,h.y+shift[1]*delta);
      if(JSON.stringify(state)!==before) break;
    }
    edited();render();say();
  };
  pieces.onfocusout=e=>{
    const h=list.find(v=>v.id===e.target.dataset.handle);
    if(h?.end && !pointers.size) {h.end(state);schedule();}
  };
  function releaseItems() {
    for(const h of list) h.end?.(state);
  }
  toolbar.onclick=e=>{
    const id=e.target.closest("button")?.dataset.action;
    if(!id) return;
    if(id==="reset") {
      if(part==="challenge") {
        state=saved.answer=copy(topic.challenge.initial);saved.result=null;saved.hintOpen=false;
      } else state=saved.experiment=copy(topic.initial);
    } else if(id==="check") saved.result=config.check(state);
    else if(id==="hint") saved.hintOpen=!saved.hintOpen;
    else {
      const a=actions.find(a=>a.id===id);
      if(!a || a.disabled) return;
      a.run(state);edited();
    }
    render();say();
  };
  function select(desired,focused) {
    const key=Object.hasOwn(sections,desired)?desired:"bench";
    const prefix=focused?"#studio/"+lesson.id+"/":"#"+lesson.id+"/";
    for(const a of links) {
      a.href=prefix+a.dataset.part;
      if(a.dataset.part===key) a.setAttribute("aria-current","page");
      else a.removeAttribute("aria-current");
    }
    expand.href=(focused?"#"+lesson.id+"/":"#studio/"+lesson.id+"/")+key;
    expand.textContent=focused?"返回课程":"展开实验";
    if(part!==key) {
      releaseItems();
      pointers.clear();pieces.replaceChildren();grips.clear();toolbar.replaceChildren();buttons.clear();
      stage.style.removeProperty("min-height");
      part=key;config=topic[key];saved.selected=key;
      svg.setAttribute("viewBox",config.viewBox ?? "0 0 500 250");
      host.dataset.mode=key==="model"?"plot":key;
      host.dataset.part=key;
      state=key==="challenge"?saved.answer:saved.experiment;
      get("#studio-title").textContent=config.title;
      get("[data-instruction]").textContent=config.instruction;
      get("#topic-figure-title").textContent=lesson.title+"，"+sections[key]+"。"+config.instruction;
      announcer.textContent="";
    }
    render();
  }
  const ro=new ResizeObserver(schedule);
  ro.observe(stage);
  window.addEventListener("resize",schedule);
  return {select,dispose(){
    releaseItems();disposed=true;ro.disconnect();window.removeEventListener("resize",schedule);
    cancelAnimationFrame(frame);pointers.clear();
  }};
}
