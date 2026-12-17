'use strict';
const core=require('./lap-v401-grip.cjs');
const {spriteKey,poseFor:prior}=core;
const {seafarer,seaPose}=require('./lap-v402-seafarer.cjs');
if(seafarer.gameVersion!==core.data.gameVersion)throw Error('Seafarer build mismatch');
const data={...core.data,clips:[...core.data.clips,...seafarer.clips]};
const {glide}=require('./lap-v402-wings.cjs');
const {seated}=require('./lap-v402-seat.cjs');
const {recovery}=require('./lap-v402-return.cjs');
const first=new Map();
for(const c of data.clips)for(const [i,f] of c.frames.entries()){
 const key=spriteKey(c,f);if(!first.has(key))first.set(key,[c,i]);
}
function update(set,c,i){
 return seaPose(set,c,i)||glide(set,c,i)||seated(set,c,i)||recovery(set,c,i);
}
function poseFor(set,clip,index){
 const [c,i]=first.get(spriteKey(clip,clip.frames[index]));
 return update(set,c,i)||prior(set,c,i);
}
module.exports={...core,data,first,update,poseFor};
