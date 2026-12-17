'use strict';
const old=require('./lap-v403.cjs');
const {geometry}=require('./render.cjs');
const {hud,ui}=require('./lap-v5-sigil.cjs');
const {typeOf,primary,aerial}=require('./lap-v5-aerial.cjs');
const {emits,fx}=require('./lap-v5-fx.cjs');
const {spriteKey,crest}=old;
if(hud.gameVersion!==old.data.gameVersion)throw Error('HUD index for a different build');
const data={...old.data,clips:old.data.clips.concat(hud.clips)},first=new Map(old.first);
for(const c of hud.clips)for(const [i,f] of c.frames.entries()){
 const k=spriteKey(c,f);
 if(old.first.has(k))throw Error('HUD collision '+k);
 if(!first.has(k))first.set(k,[c,i]);
}
function groupOf(c){
 if(c.library==='HUD Anim')return 'hud';
 return typeOf(c)||(!c.guard&&(primary(c)||crest(c))&&emits.test(c.name)?'fx':undefined);
}
function variants(set,clip,index){
 const [c,i]=first.get(spriteKey(clip,clip.frames[index])),group=groupOf(c);
 if(group==='hud')return {group,raw:ui(set.id,c,i)};
 if(!group)return {};
 const ground=group==='switch'||group==='fx'?old.poseFor(set,c,i):undefined;
 const normal=fx(set,c,i,ground||aerial(set,c,i,group));
 const air=group==='switch'?fx(set,c,i,aerial(set,c,i,group,ground)):undefined;
 if(air){
   // A single Tk2d mesh and pivot serve both textures on a shared frame.
   normal.geometry=air.geometry=geometry(normal.list.concat(air.list),{box:[-1,-1,1,1]},-1);
 }
 return {normal,air,group};
}
const runtimeKey=(c,i)=>(c.frames[i].sprite||c.frames[i].id)+'#'+c.name;
module.exports={...old,first,data,groupOf,variants,runtimeKey,hud};
