const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const origin = 143, scale = 9, handleOffset = 148;
export function slideRig(values, t) {
  const distance = t + (values.mode === 3 ? t*t/2 : 0);
  const blockX = origin + scale*distance;
  return {blockX, handleX:blockX+handleOffset};
}
export function moveTraction(values, handleX) {
  const distance = Math.max(0,(handleX-origin-handleOffset)/scale);
  return clamp(values.mode === 3 ? Math.sqrt(1+2*distance)-1 : distance,0,5);
}
export function dropWeight(from,x,y,rig,mass) {
  if (from === 'rack' && Math.abs(x-rig.blockX)<50 && y>50 && y<166) return Math.min(4,mass+1);
  if (from === 'loaded' && x>=12 && x<=116 && y>=38 && y<=102) return Math.max(1,mass-1);
  return mass;
}

function metal(p,x,y,w,h) {
  p.box(x-1,y-1,w+2,h+2,'#65716b');
  p.box(x,y,w,h,'#a9b5ac');
  p.box(x,y,w,Math.max(2,h*.28),'#e1e1d1');
  p.box(x+1,y+1,w-2,1,'#f4f2e3');
  p.box(x,y+h-2,w,2,'#87958b');
}
export function drawInstruments(p,values,t,state,held) {
  const {blockX:x,handleX} = slideRig(values,t);
  p.box(16,76,96,4,'#756957');
  p.label(21,93,'砝码架 · 每片 1 kg','#514c40',10);
  for (let i=0;i<3;i++) {
    const loaded=i<values.mass-1;
    const pos=loaded ? [x-21,100-9*i] : [21+28*i,65];
    metal(p,pos[0],pos[1],loaded?42:23,loaded?7:9);
  }
  if (held) metal(p,held.x-15,held.y-5,30,9);
  p.line(x+33,135,x+55,135,'#626d68',2);
  metal(p,x+55,123,74,23);
  p.box(x+60,127,63,14,'#faf7e9');
  for(let k=0;k<=15;k++){
    const px=x+61+k*4;
    p.line(px,140,px,140-(k%5?4:8),'#5d6966',1);
  }
  const needle=x+61+state.pull*2;
  p.line(needle,125,needle,141,'#a94826',2.5);
  p.line(x+129,135,handleX,135,'#546c68',3);
  p.dot(handleX,135,10,'#076c70'); p.dot(handleX,135,5,'#e0eee8');
  p.label(x+55,113,state.pull.toFixed(1)+' N','#165857');
  p.label(320,207,'水平牵引 · 量程 30 N','#4d594f',12);
}

export function bindSlideGestures(canvas,lab,{stop,render,updateMass,predict,save}) {
  let drag;
  const point=e=>{
    const r=canvas.getBoundingClientRect();
    return {x:(e.clientX-r.left)*500/r.width,y:(e.clientY-r.top)*232.5/r.height};
  };
  canvas.onpointerdown=e=>{
    if(drag || e.button!==0) return;
    const {x,y}=point(e), rig=slideRig(lab.values,lab.t);
    let kind='predict';
    if(lab.values.mode>=2) {
      if (Math.abs(y-134)<25 && x>rig.blockX+47 && x<rig.handleX+20) kind='meter';
      else if(x>12 && x<115 && y>43 && y<88 && lab.values.mass<4) kind='rack';
      else if(Math.abs(x-rig.blockX)<36 && y>65 && y<112 && lab.values.mass>1) kind='loaded';
    }
    if (kind!=='predict') stop();
    drag={kind,id:e.pointerId,startX:x,initial:rig.handleX,x,y};
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(!drag || e.pointerId!==drag.id) return;
    Object.assign(drag,point(e));
    if(drag.kind==='meter') lab.t=moveTraction(lab.values,drag.initial+drag.x-drag.startX);
    lab.held = ['rack','loaded'].includes(drag.kind) ? {x:drag.x,y:drag.y} : null;
    render();
  };
  function end(e) {
    if(!drag || drag.id!==e.pointerId) return;
    const {x,y}=point(e);
    if(e.type==='pointerup') {
      if(drag.kind==='meter') lab.t=moveTraction(lab.values,drag.initial+x-drag.startX);
      else if(drag.kind==='predict' && Math.abs(x-drag.startX)>12) predict(x>drag.startX?'向右':'向左');
      else if (drag.kind==='rack'||drag.kind==='loaded') {
        const m=dropWeight(drag.kind,x,y,slideRig(lab.values,lab.t),lab.values.mass);
        if(m!==lab.values.mass) updateMass(m);
      }
    }
    lab.held=null; drag=null; render(); save();
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=end;
}
