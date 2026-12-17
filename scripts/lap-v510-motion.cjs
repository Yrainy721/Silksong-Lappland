'use strict';
const assert=require('node:assert/strict');
const {crest,play}=require('./lap-v403-motion.cjs');
const {project}=require('./lap-v5-flight.cjs');
const {perform}=require('./lap-v4-pose.cjs');
const {strike}=require('./lap-v4-strikes.cjs');
const {fit,metrics,local}=require('./lap-v509-grip.cjs');
const {source,first,spriteKey,entries}=require('./lap-v508-source.cjs');
const swing=/^(?:Slash|UpSlash|Wall Slash|v3 Down Slash|Down(?:Spike|spike|Slash|stab)|Dash Attack|Dash Upper|Wanderer Dash Attack|Revenge Slash|Needle Art|Copy of Slash|Drill Grind)/;
function target(c){
 return swing.test(c.name)&&!c.guard&&!/Bounce|To Run|Land Run/.test(c.name)&&(!c.library||/^(?:Knight|Hornet (?:CrestWeapon .+|Cloakless) Anim)$/.test(c.library));
}

const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const shifted=([arm,elbow,blade],z)=>[arm+z,elbow+z,blade];
function getHands(id,a){
 const hands=fit[id].map(s=>{
    const m=metrics(a.list,s);
    return m&&{p:m.center,tip:local(m.blade,s.tip),guard:local(m.blade,s.guard)};
 });
 if(hands.some(h=>!h))return;
 const [f,n]=hands;
 return {f,n,d:dist(f.p,n.p)};
}
const isLimb=n=>/^F_(?:[LR]_(?:Arm|Shoulder|Hand|Finger|Forearm)(?:_[a-zAB])?|Coat_a)$/.test(n);
// Re-solve the original skeleton with its original leg and torso inputs.
// The two rigs use opposite *attachment* letters on the same arm bones.
function rebuild(set,c,a,k){
 if(k.legs)return project(set,k,a.info);
 if(a.group)return play(set,c,k,a.group);
 return perform(set,{...k,q:a.q},a.info);
}
// The fourth and sixth displayed cells share the same sprite. A single
// continuous low arc on 3-4-3 prevents an artificial second handoff.
const reach={
 load:[[74,42,12],[47,4,-7],.92,1],
 push:[[62,29,5],[27,-9,-13],.97,1],
 pass:[[70,32,10],[36,-1,-4],1,.96],
 sink:[[76,44,12],[44,6,-4],.96,.99],
 gather:[[110,93,17],[72,32,-3],.96,.95],
 rest:[[114,96,18],[80,37,0],1,.94],
 scoop:[[105,88,16],[56,14,-1],.82,.88],
 rear:[[71,46,12],[136,139,161],.76,.42]
};
function reaper(c,i,k,q){
 if(crest(c)!=='Scythe')return;
 const name=c.name;
 const key=({
   Slash:{3:'pass',4:'sink',6:'gather'},
   SlashAlt:{0:'scoop',1:'load',2:'push',6:'rest'},
   Slash_Charged:{4:'push',5:'sink',9:'gather'},
   UpSlash:{0:'rear'},
   'Dash Attack':{1:'push',2:'sink',3:'pass'},
   'Dash Upper':{0:'load',1:'push'}
 })[name]?.[i];
 if(!key)return;
 const [n,f,depthNear,depthFar]=reach[key];
 const near=n.slice(),far=f.slice();
 if(key==='rear'&&q==='air'){
   near[0]+=10;near[1]+=10;near[2]+=4;
   far[0]+=3;far[1]+=3;far[2]+=3;
 }else if(q==='air'&&name==='SlashAlt')near[0]+=4;
 return {...k,near,far,depthNear,depthFar};
}
function remap(set,c,i,q,a,turn){
 if(!target(c)||a.rig!==set.front)return;
 const before=getHands(set.id,a);
 if(!before)return;
 const k=a.hands||(/^Dash Attack Antic/.test(c.name)?strike(c,i):undefined);
 if(!k)return;
 const custom=reaper(c,i,k,q);
 const next=custom||(turn&&{...k,near:shifted(k.near,turn[0]),far:shifted(k.far,turn[1])});
 if(next&&turn?.length===4){
   next.near[1]+=turn[2];next.far[1]+=turn[3];
 }
 if(!next)return;
 const original=rebuild(set,c,a,k);
 const revised=rebuild(set,c,a,next);
 const map=new Map(revised.list.map(p=>[p.name,p]));
 const src=new Map(original.list.map(p=>[p.name,p]));
 let delta=0;
 for(const p of a.list){
   if(!isLimb(p.name)&&!(custom&&/^F_Weapon_[ABab]$/.test(p.name)))continue;
   const s=src.get(p.name),t=map.get(p.name);
   assert(s&&t&&s.xy.length===p.xy.length&&t.xy.length===p.xy.length,p.name+' on '+a.info);
   for(let j=0;j<p.xy.length;j++)delta=Math.max(delta,Math.abs(p.xy[j]-s.xy[j]));
   p.xy=t.xy;
 }
 assert(delta<.001,a.info+' '+i+' '+q+' skeleton mismatch '+delta);
 a.hands=next;
 const after=getHands(set.id,a);
 return {q,mode:custom?'reaper':'space',before,after};
}
function resample(set,c,i,plan=require('../data/Lappland/attack510.json').turns){
 const key=spriteKey(c,c.frames[i]);
 [c,i]=first.get(key);
 const v=source(set,c,i),edits=[];
 for(const [q,a]of entries(v)){
   const record=remap(set,c,i,q,a,plan[key]?.[q]);
   if(record)edits.push(record);
 }
 return {...v,edits};
}
module.exports={target,remap,resample,getHands,isLimb,rebuild,dist,reaper,shifted};
