'use strict';
const {pose,drawList,bounds}=require('./lappland.cjs');
const {feet}=require('./lap-motion.cjs');
const clamp=v=>Math.max(0,Math.min(1,v));
const mix=(a,b,t)=>a+(b-a)*clamp(t);
function timing(c,i){
 const f=c.frames[i],n=c.totalFrames||c.frames.length,k=f.index??i;
 const start=c.wrap===1?c.loop:0;
 const phase=k<start?k/n:(k-start)/Math.max(1,n-start);
 const t=k/Math.max(1,n-1),p=phase*Math.PI*2;
 return {t,phase,p,w:Math.sin(p),s:Math.sin(Math.PI*t),f,box:c.sprites[f.id].box,sprite:f.sprite||f.id};
}
// Animate in the source skeleton. Root adjustments happen before posing
// the constrained legs, so the length of a stride follows the IK controls.
function act(set,c,i,o={}){
 const {phase,p}=timing(c,i);
 const back=o.back, key=back?'B_':'F_',rig=back?set.back:o.combat?set.front:set.home;
 const anim=o.anim||(rig===set.home?'Relax':'Idle'),q=clamp(o.q??phase);
 const {drop=0,lean=0,head=0,left=0,right=0,foreL=0,foreR=0,wind=0}=o;
 const sk=pose(rig,anim,q,z=>{
   const bone=k=>z.findBone(key+k),rot=(k,v)=>{const a=bone(k);if(a)a.rotation+=v};
   const hip=bone('Hip');hip.x-=drop;hip.y-=o.shift||0;
   for(const side of ['L','R']){
     const l=side==='L',step=(l?o.stepL:o.stepR)||0,knee=(l?o.kneeL:o.kneeR)||0;
     for(const target of ['Foot','Leg']){
       const joint=z.findBone('Ik_'+key+side+'_'+target);
       if(joint?.parent===hip){joint.x+=drop+knee;joint.y-=step}
     }
     rot(side+'_Foot',(l?o.footL:o.footR)||0);
   }
   rot('Waist',-.66*lean);rot('Chest',-.34*lean);
   rot('Head',head+.45*lean);
   rot('L_Arm',left);rot('R_Arm',right);
   rot('L_Shoulder',foreL);rot('R_Shoulder',foreR);
   for(const name of ['B_Hair','Hair_h','Hair_a','Coat_b','Tail'])rot(name,wind*(-.8+.25*Math.sin(p)));
   rot('Hair_h2',wind*.25*Math.cos(p));rot('L_Coat',-wind*.3);rot('R_Coat',-wind*.3);
   if(o.adjust)o.adjust(z);
 });
 let list=drawList(sk);
 if(!o.armed)list=list.filter(a=>!/Weapon/i.test(a.name));
 if(o.decorate)o.decorate(sk,list);
 const sole=bounds(feet(list))[3],raw=bounds(list);
 if(!raw.every(Number.isFinite))throw Error('Empty '+c.name);
 const kind=o.kind||'ground';
 const base=kind==='chair'?39:kind==='floor'?98-raw[3]:kind==='ground'?99-sole:96;
 const rad=(o.angle||0)*Math.PI/180,co=Math.cos(rad),si=Math.sin(rad),face=o.face||1;
 const pts=new Set(list.flatMap(a=>a.clip?[a.xy,a.clip]:[a.xy]));
 for(const xy of pts)for(let j=0;j<xy.length;j+=2){
   const x=xy[j],y=xy[j+1]+base;
   xy[j]=face*(co*x-si*y)+(o.x||0);xy[j+1]=si*x+co*y+(o.y||0);
 }
 if(o.center){
   const [l,b,r,t]=o.center,[xmin,ymin,xmax,ymax]=bounds(list);
   const dx=-(l+r+xmin+xmax)/2,dy=-(b+t+ymin+ymax)/2;
   for(const xy of pts)for(let j=0;j<xy.length;j+=2){xy[j]+=dx;xy[j+1]+=dy}
 }
 return {list,rig,anim,q,kind,info:o.info||c.label};
}
function kneel(set,c,i,amount,o={}){
 const {w}=timing(c,i),a=clamp(amount);
 return act(set,c,i,{drop:36*a,lean:13*a,head:-8*a+2*w,stepL:14*a,stepR:-16*a,kneeR:4*a,footR:-32*a,
   left:14*a,right:11*a,foreL:32*a,foreR:42*a,...o});
}
function sleep(set,c,i,o={}){
 return act(set,c,i,{anim:'Sleep',kind:'floor',...o});
}
function sit(set,c,i,o={}){
 return act(set,c,i,{anim:'Sit',kind:'chair',...o});
}
module.exports={act,kneel,sleep,sit,clamp,timing,mix};
