'use strict';
const old=require('./lap-v402.cjs');
const {crest,spriteKey}=old;
const {stop,isStop}=require('./lap-v403-stop.cjs');
const {slots,play,names}=require('./lap-v403-motion.cjs');
const {flourish,echo}=require('./lap-v403-flourish.cjs');
const {shrine,scene}=require('./lap-v403-shrine.cjs');
const {shared,supported}=require('./lap-v403-shared.cjs');
const families={
 Scythe:require('./lap-v403-reaper.cjs').reaper,
 Dagger:require('./lap-v403-wanderer.cjs').wanderer,
 'Drill Lance':require('./lap-v403-architect.cjs').architect,
 Whip:require('./lap-v403-witch.cjs').witch,
 Warrior:require('./lap-v403-beast.cjs').beast,
 Shaman:require('./lap-v403-shaman.cjs').shaman
};
const guards=require('../data/Lappland/crest-guards.json');
if(guards.gameVersion!==old.data.gameVersion)throw Error('Guard index for a different build');
const data={...old.data,clips:old.data.clips.concat(guards.clips)},first=new Map(old.first);
for(const c of guards.clips)for(const [i,f] of c.frames.entries()){
 const k=spriteKey(c,f);
 if(old.first.has(k))throw Error('Duplicate overlay '+k);
 if(!first.has(k))first.set(k,[c,i]);
}
function groupOf(c){
 if(c.guard)return 'echo';
 if(isStop(c))return 'stop';
 if(scene(c))return 'shrine';
 if(Object.hasOwn(families,crest(c)))return crest(c);
 if(!c.library||c.library==='Knight'){
   if(c.name.startsWith('BindCharge Witch'))return 'Whip';
   if(supported.has(c.name))return 'Knight';
 }
}
function update(set,c,i){
 const group=groupOf(c);
 if(!group)return;
 if(group==='stop')return stop(set,c,i);
 if(group==='echo')return echo(set,c);
 if(group==='shrine')return flourish(set,shrine(set,c,i));
 const f=group==='Knight'?shared:families[group];
 return flourish(set,play(set,c,f(slots(c,i)),group));
}
function poseFor(set,clip,index){
 const [c,i]=first.get(spriteKey(clip,clip.frames[index]));
 return update(set,c,i)||old.poseFor(set,c,i);
}
module.exports={...old,first,poseFor,data,groupOf,update,guards,families,names};
