'use strict';
const source=require('./lap-v508-source.cjs');
const {correct}=require('./lap-v508-grip.cjs');
const cross=require('./lap-v402-cross.cjs');
const {geometry}=require('./render.cjs');
function variants(set,c,i,stats){
 const key=source.spriteKey(c,c.frames[i]);
 const result=source.source(set,...source.first.get(key));
 const all=source.entries(result);
 let count=0;
 for(const [q,a] of all){
   count+=stats?require('./lap-v508-contact.cjs').run(set,a,key,q,stats):correct(set,a);
 }
 if(count){
   const box=geometry(all.flatMap(([,a])=>a.list),{box:[-1,-1,1,1]},-1);
   for(const [,a]of all)a.geometry=box;
   result.hands=count;
 }
 return result;
}
function crossSlash(set,k,stats){
 const a=cross.crossSlash(set,k);
 const total=stats?require('./lap-v508-contact.cjs').run(set,a,k,'cross',stats):correct(set,a);
 if(total!==2)throw Error('Cross Slash has no pair of weapons '+k);
 return a;
}
function poseFor(set,c,i){return variants(set,c,i).normal}
module.exports={...source,variants,poseFor,crossSlash};
