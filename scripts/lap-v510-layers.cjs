'use strict';
const {bounds}=require('./rig.cjs');
const {fit,local}=require('./lap-v509-grip.cjs');
const {target}=require('./lap-v510-motion.cjs');
// A forward-reaching arm clears the raised far knee. Keep the chest,
// face, near limbs and trailing overhead pose in their authored order.
function layers(set,c,i,a){
 if(!target(c)||a.rig!==set.front)return false;
 const id=set.id,alt=id==='boc',list=a.list;
 const slot=fit[id][0],blade=list.find(o=>o.name===slot.weapon),fist=list.find(o=>o.name==='Grip_Far');
 if(!blade||!fist||!a.hands)return false;
 const [x,y]=local(fist,alt?[10,10.5]:[10.8,11.7]),tip=local(blade,slot.tip);
 const [l,t,r,b]=bounds(list.filter(p=>p.name==='F_Chest'));
 let u=(a.hands.roll||0)*Math.PI/180;
 const ahead=(dx,dy)=>dx*Math.cos(u)+dy*Math.sin(u);
 if(ahead(x-(l+r)/2,y-(t+b)/2)<8||ahead(tip[0]-x,tip[1]-y)<-3)return false;
 const match=alt?/^F_R_(?:Leg|Calf|Foot)$/:/^F_L_(?:Leg|Calf|Foot)$/;
 const leg=list.filter(p=>match.test(p.name));
 const [x0,y0,x1,y1]=bounds(leg);
 if(x<x0-18||x>x1+18||y<y0-18||y>y1+18)return false;
 if(alt){
   const arm=list.filter(p=>p===fist||p===blade||/^F_R_(?:Hand_b|Forearm|Arm)$/.test(p.name));
   if(arm.length!==5)throw Error('Far sleeve count '+a.info);
   for(const p of arm)list.splice(list.indexOf(p),1);
   list.splice(list.indexOf(leg.at(-1))+1,0,...arm);
 }else{
   // The default rig paints the head before the far knee. Bring the
   // sleeve forward only as far as the head, never over eyes or hair.
   const tail=list.filter(p=>p.name==='F_Tail'||p.name==='F_B_Coat');
   for(const p of [...tail,...leg])list.splice(list.indexOf(p),1);
   list.splice(list.findIndex(p=>p.name===slot.palm),0,...tail,...leg);
 }
 return true;
}
module.exports={layers};
