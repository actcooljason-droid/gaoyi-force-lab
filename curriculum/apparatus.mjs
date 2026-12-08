const fmt = n => Number(n.toFixed(3));
const line = (x1,y1,x2,y2,cls='metal') => `<line class="${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
const rect = (x,y,w,h,cls,r=5)=>`<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const circ = (x,y,r,cls) => `<circle class="${cls}" cx="${x}" cy="${y}" r="${r}"/>`;
const label = (x,y,t,anchor='middle')=>`<text x="${x}" y="${y}" text-anchor="${anchor}">${t}</text>`;
function cart(x,y,w=70,passenger=false) {
  return rect(x,y,w,30,'chassis',7)+ (passenger?rect(x+6,y+5,w-12,12,'window',3):'')+circ(x+13,y+32,7,'wheel')+circ(x+w-13,y+32,7,'wheel');
}
const track = line(26,146,394,146,'rail')+line(26,152,394,152,'fine');
const ruler = Array.from({length:37},(_,i)=>line(30+10*i,158,30+10*i,i%5===0?171:164,'fine')).join('');
const arrow = (x,y,len)=> len===0?'':line(x,y,x+len,y,'arrow')+`<path class="tip" d="M${x+len} ${y}l${-Math.sign(len)*9} -5v10z"/>`;
function bridgeTrain(q) {
  const length=q*1.12,start=145,end=257;
  function train(nose,dim) {
    const tail=nose-length,bodyY=95;
    if(length<4)return circ(nose,112,4,'tip');
    const windows=Array.from({length:Math.floor(length/13)},(_,i)=>rect(tail+4+13*i,101,8,7,'window',1)).join('');
    return `<g opacity="${dim}"><path d="M${tail} ${bodyY}h${Math.max(0,length-6)}l6 9v12H${tail}Z" fill="#587b92" stroke="#2b4f65" stroke-width="1.4"/>${windows}${circ(tail+Math.min(6,length/4),119,3,'wheel')}${circ(nose-Math.min(7,length/4),119,3,'wheel')}</g>`;
  }
  const girders=Array.from({length:4},(_,i)=>{const a=start+28*i;return `M${a} 134l14 16 14 -16`;}).join(' ');
  return `<path d="M20 138H${start}v27H20zm${end-20} 0h145v27H${end}z" fill="#d4c5a7"/><path d="M${start} 158q17 -3 36 0t36 0t40 0v11H${start}z" fill="#d1e3e8"/>`+
    line(21,124,400,124,'rail')+line(start,133,end,133,'metal')+line(start,151,end,151,'metal')+
    `<path d="${girders}" class="cord" fill="none"/>`+
    train(start,1)+train(end+length,.6)+label(start-7,77,'车头进桥','end')+label(end+3,77,'车尾出桥','start')+
    line(start,57,end+length,57,'arrow')+circ(start,57,3,'tip')+circ(end+length,57,3,'tip')+
    label((start+end+length)/2,44,'车头行程')+label((start+end)/2,184,'桥长 100 m')+
    `<g data-train-tail>${circ(start-length,106,6,'tip')}${circ(start-length,106,13,'handle-ring')}</g>`;
}
function scene(id,e,q,r) {
  const x=40+280*r;
  switch(e.kind) {
    case 'clock':
      return rect(32,66,356,76,'case',8)+line(52,108,372,108)+line(52,83,52,135,'arrow')+line(52+320*r,83,52+320*r,135,'arrow')+label(65,59,'启动 2 s')+label(300,62,'可移动终点');
    case 'meter': {
      const a=(1-r)*Math.PI,px=209+90*Math.cos(a),py=145-90*Math.sin(a);
      return `<path class="case" d="M85 148a125 125 0 0 1 250 0Z"/>`+Array.from({length:13},(_,i)=>{const a=i*Math.PI/12;return line(209+105*Math.cos(a),145-105*Math.sin(a),209+116*Math.cos(a),145-116*Math.sin(a),'fine');}).join('')+line(209,145,px,py,'arrow')+circ(209,145,7,'wheel')+label(210,173,'双刻度速度表');
    }
    case 'lift':
      return rect(94,26,228,148,'shaft',9)+rect(113,41,190,119,'case',3)+rect(130,143,154,9,'wheel')+rect(165,132,82,10,'chassis')+circ(205,75,11,'tip')+`<path d="M205 86v24m0-18l-17 13m17-13l18 13m-18 5l-13 21m13-21l13 21" class="person"/>`+
        line(287,56,287,122,'fine')+circ(287,56+66*r,6,'tip')+label(211,185,'电梯内的力传感器');
    case 'fall': {
      const y=44+105*r*r;
      return line(257,34,257,165,'rail')+Array.from({length:12},(_,i)=>line(257,38+i*11,i%2?269:279,38+i*11,'fine')).join('')+
        Array.from({length:7},(_,i)=>circ(194,44+105*(i/6)**2,4,'ghost')).join('')+circ(194,y,10,'chassis')+label(122,180,'静止释放');
    }
    case 'tape': {
      const pos=i=>36+340*(e.name.includes('拟合')?(.4*i+.6*i*i):i*i);
      return rect(20,88,380,46,'tape')+Array.from({length:17},(_,i)=>circ(pos(i/16),110,2.4,'wheel')).join('')+rect(pos(r)-12,83,24,56,'outline',1)+label(210,174,'计数点按等时间间隔留下');
    }
    case 'gate':
      return track+ruler+cart(32,107,50)+line(93,78,93,144,'metal')+line(110+r*260,70,110+r*260,144,'metal')+line(93,79,110+r*260,79,'fine')+label(98,62,'起点')+label(290,58,'可移动测量门');
    case 'pulley':
      return line(34,132,280,132,'rail')+cart(115,94)+circ(280,107,13,'wheel')+line(184,94,280,94,'cord')+line(293,107,293,143,'cord')+rect(277-r*8,142,32+r*16,12+r*18,'mass')+label(135,170,'小车 1 kg');
    case 'blocks':
      return track+cart(130,108,86)+cart(216,108,50)+arrow(55,120,68*r)+label(171,95,'2 kg')+label(243,95,'1 kg');
    case 'mass':
      return track+cart(152,107,96)+Array.from({length:Math.round(r*6)+1},(_,i)=>rect(171+(i%2)*25,95-Math.floor(i/2)*12,22,11,'mass',2)).join('')+arrow(252,120,55)+label(292,105,'4 N');
    case 'force':
      return track+cart(150,107,88)+rect(83,112,44,13,'case',2)+line(128,118,150,118,'cord')+arrow(240,119,(id==='B1-4-1-K1'?-1:1)*(12+65*r))+label(107,96,'测力计');
    case 'route': {
      const progress=id.endsWith('1-2-K1')?(q<=6?q/6:(12-q)/6):(q<=4?q/4:(8-q)/4);
      return track+ruler+cart(34+290*progress,109,42)+line(54,68,54,145,'fine')+line(345,68,345,145,'fine')+label(54,59,'起点')+label(345,59,'折返点');
    }
    case 'train':
      if(id==='B1-1-1-K1')return bridgeTrain(q);
      if(id==='B1-2-3-K3')return track+cart(35+135*r,105,46,true)+cart(113+54*r,60,43,true)+line(26,98,395,98,'rail')+label(326,84,'前车')+label(326,131,'后车');
      return track+cart(x,108,66,true)+line(113,72,113,148,'arrow')+label(113,65,'站台标志');
    default: {
      const coords={'B1-1-4-K1':(10*q-q*q)/25,'B1-2-2-K1':(2*q+.75*q*q)/39,'B1-2-2-K2':(12*Math.min(4,q)-1.5*Math.min(4,q)**2)/24,'B1-2-3-K1':(4*q-q*q+12)/16,'B1-4-5-K1':r*r};
      return track+ruler+cart(36+282*(coords[id]??r),108,61)+label(210,63,'水平直轨 · 位置示踪');
    }
  }
}
function graph(e,q) {
  const [lo,hi]=e.domain, vs=Array.from({length:81},(_,i)=>e.fn(lo+(hi-lo)*i/80));
  const min=Math.min(0,...vs),max=Math.max(0,...vs),X=x=>54+314*(x-lo)/(hi-lo),Y=y=>148-103*(y-min)/(max-min||1);
  return line(54,35,54,151,'metal')+line(54,Y(0),374,Y(0),'metal')+
   `<polyline fill="none" class="curve" points="${vs.map((y,i)=>X(lo+(hi-lo)*i/80)+','+Y(y)).join(' ')}"/>`+
   line(X(q),Y(e.fn(q)),X(q),Y(0),'dashed')+circ(X(q),Y(e.fn(q)),5,'tip')+label(54,21,e.measured+' / '+e.outUnit,'start')+
   label(371,181,e.control+' / '+e.unit,'end')+label(46,50,fmt(max),'end')+label(43,149,fmt(min),'end')+label(55,167,lo)+label(368,167,hi);
}
export function apparatusMarkup(id,e,q,stage) {
  const v=Math.max(0,Math.min(1,(q-e.domain[0])/(e.domain[1]-e.domain[0])));
  return `<svg class="cu-instrument" viewBox="0 0 420 195" role="img" aria-label="${e.name}，${e.control} ${fmt(q)} ${e.unit}">${stage===2?graph(e,q):scene(id,e,q,v)}</svg>`;
}
