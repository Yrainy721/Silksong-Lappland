'use strict';
const {data,poseFor:legacy,crest,skipped}=require('./lap-v3.cjs');
const {elegantMusic,isMusic}=require('./lap-v4-music.cjs');
const {combat}=require('./lap-v4-strikes.cjs');
const {movement}=require('./lap-v4-move.cjs');
const {safeName}=require('./pack.cjs');
// Stitchwork keys by collection, clip and sprite. An animation may
// repeat a sprite or share the same path with another crest library.
const spriteKey=(c,f)=>[f.coll||data.collection,c.name,f.sprite||f.id].map(safeName).join('/').toLowerCase();
const first=new Map();
for(const c of data.clips)for(const [i,f] of c.frames.entries()){
 const key=spriteKey(c,f);
 if(!first.has(key))first.set(key,[c,i]);
}
function poseFor(set,clip,index){
 const [c,i]=first.get(spriteKey(clip,clip.frames[index]))||[clip,index];
 if(isMusic(c.name))return elegantMusic(set,c,i);
 if(!c.library||c.library==='Knight'||c.library==='Hornet Cloakless Anim'||crest(c)){
   const hit=combat(set,c,i)||movement(set,c,i);
   if(hit)return hit;
 }
 return legacy(set,c,i);
}
module.exports={data,poseFor,crest,skipped,spriteKey};
