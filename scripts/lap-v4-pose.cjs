'use strict';
const {pose,drawList,bounds}=require('./lappland.cjs');
const {feet}=require('./lap-motion.cjs');
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b));
const rad=Math.PI/180;
const wrap=a=>((a+540)%360+360)%360-180;
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
// Data is keyed in world angles (screen Y down). The skeleton root is
// reflected. The two supplied outfits also use different grip constraints.
const ready={near:[117,112,27],far:[112,102,18],lean:0,dip:0,shift:0,spread:0,look:0,wind:0};
function frame(near,far,lean=0,dip=0,shift=0,spread=0,look=0,wind=0,extras={}){
 return {near,far,lean,dip,shift,spread,look,wind,...extras};
}
function blend(a,b,t){
 const key={};
 for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
  if(k==='near'||k==='far'){
   key[k]=a[k].map((v,j)=>v+wrap(b[k][j]-v)*t);
  }else if(typeof a[k]==='number'||typeof b[k]==='number'){
   const def=k.startsWith('depth')?1:0;
   key[k]=mix(a[k]??def,b[k]??def,t);
  }else key[k]=t<.5?a[k]:b[k];
 }
 return key;
}
function keyframe(keys,t){
 const pos=clamp(t)*(keys.length-1),i=Math.min(keys.length-2,Math.floor(pos));
 return keys.length===1?keys[0]:blend(keys[i],keys[i+1],pos-i);
}
function follow(sk,wind,lag){
 const turn=(k,delta)=>{const b=sk.findBone('F_'+k);if(b)b.rotation+=delta};
 // Delay the ends of locks, tails and loose cuffs past the torso's return.
 for(const k of ['B_Hair','Hair_h'])turn(k,-.38*wind);
 for(const k of ['Hair_h2','Hair_a2','Hair_b2','Hair_d2'])turn(k,-.15*wind-.24*lag);
 for(const k of ['L_Hair','R_Hair','Hair_e','Hair_g'])turn(k,-.15*wind);
 for(const k of ['L_Ear','R_Ear'])turn(k,-.1*wind+.09*lag);
 for(const k of ['L_Coat','R_Coat','Coat_b','Coat_f','Coat_g'])turn(k,-.32*wind);
 for(const k of ['Streamer','Coat_b2','Coat_f2','Coat_g2'])turn(k,-.45*lag);
 turn('Tail',-.62*wind-.22*lag);
}
const expressions=new WeakMap();
// Reuse the face tracks already in the uploaded rig without importing
// root motion, attack timing or a second copy of the character.
function expression(sk,rig,name){
 if(!name)return;
 if(!expressions.has(rig))expressions.set(rig,new Map());
 const cache=expressions.get(rig);
 if(!cache.has(name)){
   const [anim,q]=name==='smile'?['Combat',.403]:name==='focus'?['Attack',.444]:['Skill',.64];
   cache.set(name,pose(rig,anim,q));
 }
 const src=cache.get(name),facial=/^F_(?:Face|Eye|Mouth)/;
 for(const b of sk.bones)if(facial.test(b.data.name)){
   const other=src.findBone(b.data.name);
   for(const k of ['rotation','x','y','scaleX','scaleY','shearX','shearY'])b[k]=other[k];
 }
 for(const slot of sk.slots)if(facial.test(slot.data.name)){
   const from=src.findSlot(slot.data.name);
   slot.setAttachment(from.attachment);
   slot.color.setFromColor(from.color);
   slot.deform.length=from.deform.length;
   for(let j=0;j<from.deform.length;j++)slot.deform[j]=from.deform[j];
 }
}
function body(sk,k){
 const {lean=0,dip=0,shift=0,spread=0,look=0,wind=0,lag=wind}=k;
 const b=n=>sk.findBone('F_'+n);
 const hip=b('Hip');
 hip.x-=dip;hip.y-=shift;
 b('Waist').rotation-=lean*.66;b('Chest').rotation-=lean*.34;
 b('Head').rotation+=lean*.57+look;
 for(const side of ['L','R']){
   const dx=(side==='L'?spread:-spread)+(k['step'+side]||0);
   const up=k['knee'+side]||0;
   // In the alternate outfit the leg target is a child of the foot target.
   for(const suffix of ['Leg','Foot']){
     const joint=sk.findBone('Ik_F_'+side+'_'+suffix);
     if(joint.parent===hip){joint.x+=dip+up;joint.y+=shift-dx}
   }
   b(side+'_Foot').rotation+=k['foot'+side]||0;
 }
 // Two independent projected lengths for each hilt turning through depth.
 b('Weapon_A').scaleX*=k.depthFar??1;
 b('Weapon_B').scaleX*=k.depthNear??1;
 follow(sk,wind,lag);
}
function aimArms(sk,k){
 for(const [name,arr]of [['R',k.near],['L',k.far]]){
   const s='F_'+name+'_';
   const align=(joint,theta)=>{
     const b=sk.findBone(s+joint);
     // Refresh after changing the parent. Otherwise the previous elbow
     // angle is sampled before the upper arm's rotation has propagated.
     b.updateWorldTransform();
     b.rotation+=wrap(b.getWorldRotationX()-theta);
     b.updateWorldTransform();
   };
   align('Arm',arr[0]);
   align('Shoulder',arr[1]);
   align('Hand',arr[1]+(name==='R'?13:-7));
 }
}
function aimProps(sk,k,boc){
 for(const [name,target,edge] of [['B',k.near,'bone6'],['A',k.far,'bone5']]){
  const anchor=sk.findBone(edge),blade=sk.findBone('F_Weapon_'+name);
  // Grounded poses limit down-angle by the available distance to the
  // sole plane. Never scale up the hands or change combat colliders.
  let desired=wrap(target[2]);
  if(!k.air&&desired>0){
    // The default rig's authored 0.8 X scale is already in the measured
    // silhouette. Only apply the projection added by the pose itself.
    const depth=(name==='A'?k.depthFar:k.depthNear)??1;
    const reach=(boc?154:133)*Math.min(1,Math.abs(depth));
    const limit=Math.asin(clamp((-blade.worldY-(boc?8:9))/reach))/rad;
    desired=desired>90?Math.max(desired,180-limit):Math.min(desired,limit);
  }
  const tipOffset=boc?(name==='A'?-3:.5):-2;
  anchor.rotation+=wrap(blade.getWorldRotationX()+tipOffset-desired);
 }
}
function stage(sk,set,k,info){
 const rig=set.front;
 expression(sk,set.front,k.expression);
 sk.updateWorldTransform();
 aimArms(sk,k);
 sk.updateWorldTransform();
 aimProps(sk,k,set.id==='boc');
 sk.updateWorldTransform();
 let list=drawList(sk);
 if(k.freeLeft){
   const held=new Set(sk.drawOrder.filter(a=>a.attachment&&a.bone.data.name==='F_Weapon_A').map(a=>a.attachment.name));
   list=list.filter(part=>!held.has(part.name));
 }
 const kind=k.wall?'wall':k.air?'air':'ground';
 const roll=(k.roll||0)*rad,si=Math.sin(roll),co=Math.cos(roll);
 const base=k.air?96:99-bounds(feet(list))[3];
 const pts=new Set(list.flatMap(a=>a.clip?[a.xy,a.clip]:[a.xy]));
 for(const xy of pts)for(let j=0;j<xy.length;j+=2){
   const x=xy[j],y=xy[j+1]+base;
   xy[j]=(k.face||1)*(x*co-y*si);
   xy[j+1]=x*si+y*co+(k.y||0);
 }
 if(k.wall){
   const dx=30-bounds(list.filter(p=>!/Weapon/.test(p.name)))[2];
   for(const xy of pts)for(let j=0;j<xy.length;j+=2)xy[j]+=dx;
 }
 if(!bounds(list).every(Number.isFinite))throw Error('姿势坐标无效 '+info);
 return {list,rig,kind,info,anim:'Idle',q:k.q??.06};
}
function perform(set,k,info){
 const sk=pose(set.front,'Idle',k.q??.06,z=>body(z,k));
 return stage(sk,set,k,info);
}
module.exports={frame,ready,clamp,wrap,mix,ease,blend,keyframe,follow,body,aimArms,aimProps,stage,perform};
