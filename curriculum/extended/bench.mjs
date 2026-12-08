// Shared drawing vocabulary for the apparatus and the model fitted to it.
import {apparatusMarkup} from '../apparatus.mjs';
export const ink='#274953',blue='#27768b',red='#a94e35',gold='#ac7b25',pale='#d9ecea';
export const num = n => Number(n.toFixed(3));
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export const line=(x,y,X,Y,color=ink,width=2,extra='')=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${color}" stroke-width="${width}" ${extra}/>`;
export const dot=(x,y,r=6,color=blue)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
export const box=(x,y,w,h,color=pale)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${color}" stroke="${ink}"/>`;
export const label=(x,y,s,anchor='middle')=>`<text x="${x}" y="${y}" fill="${ink}" font-family="sans-serif" font-size="12" text-anchor="${anchor}">${esc(s)}</text>`;
export const path=(pts,color=blue,width=2)=>`<polyline points="${pts.map(p=>p.map(num).join(',')).join(' ')}" stroke="${color}" stroke-width="${width}" fill="none"/>`;
export const ellipse=(x,y,rx,ry,color=blue)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" stroke="${color}" stroke-width="2" fill="none"/>`;
export const arrow=(x,y,X,Y,color=red)=>{
  const dx=X-x,dy=Y-y,d=Math.hypot(dx,dy);
  if(d<1) return dot(x,y,2,color);
  const a=Math.min(8,d*.5),u=dx/d,v=dy/d;
  return line(x,y,X,Y,color,2.5)+path([[X-a*u+v*a*.5,Y-a*v-u*a*.5],[X,Y],[X-a*u-v*a*.5,Y-a*v+u*a*.5]],color);
};
export const markScale=(x,y,X,div=10)=>line(x,y,X,y)+Array.from({length:div+1},(_,i)=>line(x+(X-x)*i/div,y,x+(X-x)*i/div,y+(i%2?4:8))).join('');
export const plot=(f,lo,hi,n=50)=>Array.from({length:n+1},(_,i)=>f(lo+(hi-lo)*i/n));
export const rad=d=>d*Math.PI/180;
export const deg=r=>r*180/Math.PI;
export function lab(name, control, domain, unit, measured, outUnit, setup, law, predict, fn, mark, variant, scene){
  const e={name,kind:'extended',control,domain,unit,measured,outUnit,setup,law,predict,fn,mark,variant};
  e.settingFromPoint=(nx,ny,stage)=>{
    const [lo,hi,step]=domain, x=nx*420, y=ny*195;
    const fraction=stage===2?(x-54)/314:(x-12)/396;
    const raw=stage!==2 && y<162 && e.gesture ? e.gesture(x,y) : lo+(hi-lo)*fraction;
    return num(Math.max(lo,Math.min(hi,lo+Math.round((raw-lo)/step)*step)));
  };
  e.paint=(q,stage)=>{
    if(stage===2 && !['号','个'].includes(unit)) return apparatusMarkup('',e,q,2);
    if(stage===2){
      const [lo,hi]=domain, xs=Array.from({length:hi-lo+1},(_,i)=>lo+i);
      const low=Math.min(0,...xs.map(fn)), high=Math.max(0,...xs.map(fn));
      const X=i=>54+(i-lo)*314/(hi-lo),Y=v=>140-84*(v-low)/(high-low||1);
      return `<svg class="cu-instrument" viewBox="0 0 420 195" role="img" aria-label="${esc(name+'，各记录分别标点')}">${line(54,37,54,145)}${line(54,Y(0),376,Y(0))}${label(40,26,measured+' / '+outUnit,'start')}${xs.map(i=>dot(X(i),Y(fn(i)),i===Math.round(q)?7:4,i===Math.round(q)?red:blue)+label(X(i),164,i)).join('')}${label(210,188,control)}</svg>`;
    }
    const ratio=(q-domain[0])/(domain[1]-domain[0]);
    const body=scene(q,ratio,stage);
    return `<svg class="cu-instrument" viewBox="0 0 420 195" role="img" aria-label="${esc(name+'，'+control+' '+num(q)+' '+unit)}">${body}${line(12,178,408,178,'#b6cbc9')}${dot(12+396*ratio,178,5,red)}${label(210,193,'横向拖动调节'+control)}</svg>`;
  };
  return e;
}
