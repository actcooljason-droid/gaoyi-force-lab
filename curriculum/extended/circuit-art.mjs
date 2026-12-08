import {line,label,ellipse,dot,arrow,box,path,blue,red,gold} from './bench.mjs';
export function resistor(x,y,w=77,text='R'){
 return line(x,y,x+10,y)+box(x+10,y-8,w-20,16)+line(x+w-10,y,x+w,y)+label(x+w/2,y-15,text);
}
export function dial(r,lo,hi,l='仪表示意'){
 const a=Math.PI*(.88-.76*r),cx=207,cy=126;
 const point=(a,n)=>[cx+n*Math.cos(a),cy-n*Math.sin(a)];
 const rim=Array.from({length:61},(_,i)=>point(Math.PI*(.88-.76*i/60),87));
 return path(rim,blue)+Array.from({length:11},(_,i)=>{const a=Math.PI*(.88-.76*i/10);return line(...point(a,82),...point(a,i%5?87:92));}).join('')+
 arrow(cx,cy,...point(a,78),red)+dot(cx,cy,4)+label(105,122,lo)+label(314,122,hi)+label(207,153,l);
}
export function wireLoop(text,frac=.5){
 const x=78+258*frac;
 return path([[74,98],[74,60],[160,60]])+resistor(160,60,94,text)+path([[254,60],[342,60],[342,133],[74,133],[74,110]])+
 line(60,99,88,99,red,3)+line(65,110,83,110,blue,3)+dot(x,133,4,gold);
}
export function branches(top,bottom,r=.5){
 return path([[46,92],[110,92],[110,62],[160,62]])+resistor(160,62,95,top)+path([[255,62],[310,62],[310,92],[374,92]])+
 path([[110,92],[110,126],[160,126]])+resistor(160,126,95,bottom)+path([[255,126],[310,126],[310,92]])+dot(110,92,3)+dot(310,92,3)+arrow(60,92,66+25*r,92,gold);
}
export function energyFlow(labels,ratio=.5){
 return box(35,69,86,42)+label(78,94,labels[0])+arrow(125,90,163,90,blue)+box(166,69,96,42)+label(214,94,labels[1])+
 arrow(266,90,298+30*ratio,90,gold)+box(330,69,62,42)+label(361,94,labels[2]);
}
