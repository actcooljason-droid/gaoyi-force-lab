import {motion} from './b2-motion.mjs';
import {gravity} from './b2-gravity.mjs';
import {energy} from './b2-energy.mjs';
export const experiments=Object.fromEntries(Object.entries({...motion,...gravity,...energy}).map(([key,lab])=>['B2-'+key,lab]));

// Apparatus hit coordinates share the same viewBox used to draw each physical object.
const gestures={
 '5-1-K1':(x,y)=>Math.atan2(86-y,x-205)*180/Math.PI,
 '5-1-K2':(x,y)=>Math.atan2(126-y,x-125)*180/Math.PI,
 '5-2-K1':x=>(x-62)/56, '5-4-K1':x=>(x-50)/240,
 '5-4-K2':x=>(x-74)/115, '6-1-K1':x=>(x-185)/120,
 '6-1-K3':(x,y)=>Math.hypot(x-267,y-90)/4,
 '6-2-K3':x=>(x-200)/25,
 '6-3-K1':(x,y)=>Math.atan2(136-y,x-135)*180/Math.PI,
 '6-4-K1':(x,y)=>Math.atan2(x-170,y-24)*180/Math.PI,
 '6-4-K3':(x,y)=>(116-y)/40,
 '7-1-K1':x=>Math.abs(x-210)/7,'7-2-K1':x=>(x-84)/55,
 '7-2-K2':x=>1+(x-160)/3.12,'7-2-K3':(x,y)=>(86-y)/22,
 '7-3-K2':x=>(x-160)/37,'7-4-K3':x=>(x-123)/37,
 '8-1-K1':(x,y)=>Math.atan2(93-y,x-205)*180/Math.PI,
 '8-1-K2':x=>(x-65)/65,'8-1-K3':x=>Math.sqrt(Math.max(0,x-62)/14),
 '8-2-K1':(x,y)=>(143-y)/33,'8-2-K2':(x,y)=>(147-y)/34,
 '8-2-K3':x=>(x-175)/7,'8-3-K1':x=>(x-66)/62,
 '8-3-K2':x=>Math.sqrt(Math.max(0,x-65)/4.3),
 '8-4-K1':x=>(x-76)/126,'8-4-K2':(x,y)=>(y-95)/30,
 '8-4-K3':x=>(x-65)/65,'8-4-K4':(x,y)=>(150-y)/24,
 '8-5-K3':x=>(198-x)/6
};
for(const [id,gesture] of Object.entries(gestures)) experiments['B2-'+id].gesture=gesture;
for(const [id,tolerance] of Object.entries({
 '8-5-K1':.0015,'8-5-K2':.0015,'8-5-K3':.0015
}))experiments['B2-'+id].tolerance=tolerance;
