'use strict';
const old=require('./lap-v509.cjs');
const {geometry}=require('./render.cjs');
const {resample,getHands,target}=require('./lap-v510-motion.cjs');
const {layers}=require('./lap-v510-layers.cjs');
const {correct}=require('./lap-v509-grip.cjs');
const {run}=require('./lap-v509-contact.cjs');
const {visibility}=require('./lap-v510-visibility.cjs');
function variants(set,c,i,stats,checks){
 const key=old.spriteKey(c,c.frames[i]);
 [c,i]=old.first.get(key);
 if(!target(c))return old.variants(set,c,i,stats);
 const v=resample(set,c,i),all=old.entries(v);
 v.hands=0;
 for(const [q,a]of all){
   const points=getHands(set.id,a);
   const count=stats?run(set,a,key,q,stats):correct(set,a);
   const lift=layers(set,c,i,a);
   if(!points)continue;
   const raw=v.edits.find(edit=>edit.q===q);
   if(raw||lift)v.active=true;
   if(checks){
     const far=visibility(a,set.id,points),near=visibility(a,set.id,points,'near');
     checks.push({key,q,i,name:c.name,library:c.library||'Knight',
       lift,edit:raw?.mode||null,before:raw?.before||points,after:points,
       near:near.visible,far:far.visible,cross:far.cross});
   }
   v.hands+=count;
 }
 if(v.hands){
   const box=geometry(all.flatMap(([,a])=>a.list),{box:[-1,-1,1,1]},-1);
   for(const [,a] of all)a.geometry=box;
 }
 return v;
}
function poseFor(set,c,i){return variants(set,c,i).normal}
module.exports={...old,variants,poseFor,target};
