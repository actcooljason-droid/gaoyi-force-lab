// Shared drawing space is 500 by 250, with coordinates measured from its top left.
export const P = {
  ink: "var(--lab-ink)", muted: "var(--lab-muted)", edge: "var(--lab-edge)", paper: "var(--lab-paper)",
  A: "var(--lab-a)", B: "var(--lab-b)", R: "var(--lab-r)", P: "var(--lab-p)",
  wood: "#bf9c70", metal: "var(--lab-metal, #75858a)",
};
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
export const round = (n, digits = 1) => Number(n.toFixed(digits));
const safe = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

export const defs = `<defs>
  <linearGradient id="lab-steel" x2="0" y2="1">
    <stop stop-color="#647781"/><stop offset=".17" stop-color="#e4eded"/><stop offset=".45" stop-color="#a8b7b8"/><stop offset=".60" stop-color="#e7ede8"/><stop offset="1" stop-color="#768583"/>
  </linearGradient>
  <linearGradient id="lab-wood" x2=".16" y2="1"><stop stop-color="#ddbf91"/><stop offset=".47" stop-color="#c6a076"/><stop offset="1" stop-color="#b38b61"/></linearGradient>
  <linearGradient id="lab-brass" x2=".25" y2="1"><stop stop-color="#9d7d46"/><stop offset=".27" stop-color="#ebd18f"/><stop offset=".62" stop-color="#bc9b59"/><stop offset="1" stop-color="#8c754d"/></linearGradient>
  <linearGradient id="lab-tire" x2="0" y2="1"><stop stop-color="#61686c"/><stop offset="1" stop-color="#2d363a"/></linearGradient>
</defs>`;
export const line = (x1, y1, x2, y2, color = P.edge, width = 2, dash = "") =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"${dash ? ' stroke-dasharray="' + dash + '"' : ""}/>`;
export const rect = (x, y, w, h, fill, rx = 0, stroke = "none", sw = 1) =>
  `<rect x="${x}" y="${y}" width="${Math.max(0,w)}" height="${Math.max(0,h)}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
export const circle = (x, y, r, fill, stroke = "none", sw = 1) =>
  `<circle cx="${x}" cy="${y}" r="${Math.max(0,r)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
export const path = (d, fill = "none", stroke = P.edge, width = 2) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const group = (inner, transform = "") => `<g transform="${transform}">${inner}</g>`;
export const label = (x, y, value, { fill = P.ink, size = 16, anchor = "middle", weight = 600 } = {}) =>
  `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" dominant-baseline="middle">${safe(value)}</text>`;

export function arrow(x1,y1,x2,y2,color=P.A,tag="") {
  const len=Math.hypot(x2-x1,y2-y1);
  if (len<1) return circle(x1,y1,2.2,color);
  const dx=(x2-x1)/len, dy=(y2-y1)/len, head=Math.min(11,len*.44);
  const x=x2-head*dx, y=y2-head*dy;
  const tip=path(`M${x2} ${y2}L${x-dy*head*.44} ${y+dx*head*.44}L${x+dy*head*.44} ${y-dx*head*.44}Z`,color,"none");
  const caption=tag ? label(clamp(x2-dy*13+dx*7,23,477),clamp(y2+dx*13+dy*8,14,235),tag,{fill:color,size:14}) : "";
  return line(x1,y1,x+dx,y+dy,color,3.2)+tip+caption;
}
function screw(x,y,r=2.7) {
  return circle(x,y,r,"url(#lab-steel)","#727e7b",.8)+line(x-r*.55,y+r*.44,x+r*.55,y-r*.44,"#596660",.85);
}
export function board(x,y,w,h=12) {
  return rect(x+1,y+3,w,h,"#51443235",2)+rect(x,y,w,h,"url(#lab-wood)",2,"#876a4c",1)
    +line(x+2,y+2,x+w-2,y+2,"#f7e4c3",1.6)+line(x+4,y+h*.72,x+w-4,y+h*.64,"#95764f",.8);
}
export function block(x,y,w,h,tag="") {
  const grain = h>=18 ? path(`M${x+5} ${y+h*.76}q${w*.17} -3 ${w*.32} -1t${w*.29} 0`,"none","#ac865d",.8) : "";
  return rect(x+1.5,y+2.4,w,h,"#483e342b",3)+rect(x,y,w,h,"url(#lab-wood)",3,"#80684c",1.35)
    +line(x+3,y+2,x+w-3,y+2,"#f4dfb8",1.2)+grain
    +(tag ? label(x+w/2,y+h*.53,tag,{size:14,fill:"#473c31"}) : "");
}
export function cart(x,y,w=76,tag="") {
  let shape=rect(x,y+2,w,29,"url(#lab-steel)",5,"#596d72",1.4)+rect(x+3,y+6,w-6,4,"#e8f1ec",2)
    +rect(x-4,y+24,w+8,6,"#566568",2);
  for(const cx of [x+w*.20,x+w*.80]) shape+=circle(cx,y+33,7.5,"url(#lab-tire)","#424e50",1)+circle(cx,y+33,2.7,"#bec8c4");
  return shape+(tag?label(x+w/2,y+18,tag,{fill:"#344a4c",size:14}):"");
}
export function stand(x,y,h=115,arm=65) {
  const tip=x+arm;
  return rect(x-24,y-5,52,10,"url(#lab-steel)",3,"#6b787b",1.2)
    +rect(x-2.6,y-h,5.2,h-5,"url(#lab-steel)",2,"#6b797c",1)
    +line(x,y-h+5,tip,y-h+5,"#738384",4)+line(x,y-h+4,tip,y-h+4,"#d5dfd9",1.4)
    +screw(x,y-h+5,4.1)+circle(tip,y-h+7,2.8,"none","#6e7873",1.2);
}
export function spring(x1,y1,x2,y2,amp=6,turns=10) {
  const length=Math.hypot(x2-x1,y2-y1);
  if (length<.5) return "";
  const nx=-(y2-y1)/length, ny=(x2-x1)/length;
  const lead=Math.min(9,length*.12)/length;
  let d=`M${x1} ${y1}L${x1+(x2-x1)*lead} ${y1+(y2-y1)*lead}`;
  for(let i=1;i<=turns*2;i++) {
    const t=lead+(1-2*lead)*i/(turns*2+1), off=(i%2?1:-1)*amp;
    d+=`L${round(x1+(x2-x1)*t+nx*off,2)} ${round(y1+(y2-y1)*t+ny*off,2)}`;
  }
  d+=`L${x2-(x2-x1)*lead} ${y2-(y2-y1)*lead}L${x2} ${y2}`;
  return path(d,"none","#566970",3.2)+path(d,"none","#bfccc9",1.05);
}
export function ring(x,y,r=7) {
  return circle(x,y,r,"none","#526360",3.8)+circle(x-.25,y-.35,r,"none","url(#lab-steel)",2.4);
}
export function ruler(x,y,length,divisions=10,caption="") {
  let ticks=line(x,y,x+length,y,P.muted,1.4);
  for(let i=0;i<=divisions;i++) {
    const tx=x+length*i/divisions;
    ticks+=line(tx,y,tx,y-(i%5?4:8),P.muted,1);
  }
  return ticks+(caption?label(x+length/2,y+13,caption,{fill:P.muted,size:13}):"");
}
export function grid(x,y,w,h,step=20) {
  let lines="";
  for(let xx=x;xx<=x+w+.01;xx+=step) lines+=line(xx,y,xx,y+h,P.edge,.65);
  for(let yy=y;yy<=y+h+.01;yy+=step) lines+=line(x,yy,x+w,yy,P.edge,.65);
  return group(lines);
}
