'use strict';
const assert=require('node:assert/strict');
const old=require('./lap-v510.cjs');
const {source,entries,spriteKey,first,crest}=old;
const {rebuild,getHands}=require('./lap-v510-motion.cjs');
const {correct,fit}=require('./lap-v509-grip.cjs');
const {run}=require('./lap-v509-contact.cjs');
const {layers}=require('./lap-v510-layers.cjs');
const {visibility}=require('./lap-v510-visibility.cjs');
const {geometry}=require('./render.cjs');

// HeroController selects the effect BEFORE toggling altAttack. The body
// animation reads it AFTER the toggle. SlashAlt leads, then Slash repeats
// cel 3 at 5. UpSlash reuses unmodified Hunter addresses from cel 5 on.
// Angles in right-facing screen space. Arm, forearm and sword, followed
// by projected sword lengths. The two rigs use opposite attachment names.
const plan={
 UpSlash:{
   0:[[23,-30,162],[109,84,14],1,.87,{reachL:2}],
   2:[[15,-37,194],[111,87,15],1,.86,{reachL:2,raiseL:3}],
   3:[[-29,-46,220],[111,89,14],.98,.85,{reachL:6,raiseL:6}],
   4:[[-45,-47,254],[108,84,14],1,.82,{reachL:6,raiseL:3}]
 },
 SlashAlt:{
   0:[[60,-25,-55],[116,93,11],.94,.94,{lean:-2,look:5,dip:12,shift:-2}],
   1:[[-26,-26,-123],[117,98,13],.79,.88,{lean:-8,look:10,dip:8,shift:0,reachL:5,raiseL:5}],
   2:[[30,-25,-39],[96,76,12],.65,.86,{lean:9,look:4,dip:12,shift:9,reachL:2}],
   3:[[8,-7,-1],[90,63,15],.99,.94,{lean:18,look:3,dip:16,shift:12,reachL:6}],
   4:[[25,6,1],[91,64,12],1,.9,{lean:13,dip:13,shift:11,reachL:6}],
   5:[[43,5,1],[101,75,13],.99,.9,{lean:6,dip:9,shift:6,reachL:4}],
   6:[[59,22,-2],[111,92,14],.96,.96]
 },
 Slash:{
   0:[[68,21,-12],[118,115,20],.91,.75],
   1:[[58,11,-22],[116,98,18],.94,.84],
   2:[[35,-9,-26],[84,51,8],.9,.88],
   3:[[-5,-31,-43],[62,28,-6],.91,1,{reachR:10,reachL:10,raiseL:4}],
   4:[[-10,-37,-48],[59,26,-10],.91,1,{reachR:11,reachL:12,raiseL:6}],
   6:[[52,19,-10],[105,84,15],.95,.98]
 }
};
// At 20 fps the 24 fps stock flash overlaps cels 1..4. Each tip aims
// into the visible band shared by the effect frames at that time. In an
// upward strike the blade travels *behind* the body while the wrist stays
// extended on the same side. No changes to the attack clock or effects.
const tips={
 UpSlash:{0:[-100,22],2:[-102,-37],3:[-70,-114],4:[-6,-170]},
 SlashAlt:{1:[-28,-108],2:[139,-57],3:[198,1],4:[206,13]},
 Slash:{0:[50,74],1:[84,64],2:[129,50],3:[185,24],4:[196,16]}
};
function target(c,i){
 return crest(c)==='Scythe'&&Object.hasOwn(plan,c.name)&&(i===undefined||Object.hasOwn(plan[c.name],i));
}
function solve(set,c,i,q,a){
 const k=a.hands,roll=k.roll||0;
 const [f,n,depthFar,depthNear,extra={}]=plan[c.name][i];
 const unroll=arm=>arm.map((angle,j)=>angle-roll*(j===2?1:.95));
 const opts={...k,far:unroll(f),near:unroll(n),depthFar,depthNear,...extra};
 if(q==='air'&&c.name==='SlashAlt'){
   opts.dip=0;opts.shift=k.shift;opts.lean=(extra.lean??k.lean)*.77;
 }
 let pose=rebuild(set,c,a,opts);
 const aim=tips[c.name][i],lower=c.name==='Slash';
 const side=lower?'near':'far',depth=lower?'depthNear':'depthFar';
 // Solve each rig in its own projected plane. The pivot is the actual
 // palm texel. Never move a wrist to hit an effect, or stretch a glove.
 if(aim)for(let pass=0;pass<6;pass++){
   const {p:[x,y],tip:[tx,ty]}=getHands(set.id,pose)[lower?'n':'f'];
   const dx=aim[0]-x,dy=aim[1]-y,u=tx-x,v=ty-y;
   const turn=Math.atan2(u*dy-v*dx,u*dx+v*dy)*180/Math.PI;
   opts[side][2]+=turn;
   opts[depth]=Math.min(1.075,Math.max(.54,opts[depth]*Math.hypot(dx,dy)/Math.hypot(u,v)));
   pose=rebuild(set,c,a,opts);
   if(Math.abs(turn)<1e-4)break;
 }
 return pose;
}
function order(set,c,i,a){
 if(c.name!=='UpSlash'||i>3)return layers(set,c,i,a);
 const list=a.list,leg=set.id==='base'?/^F_L_(Leg|Calf|Foot)$/:/^F_R_(Leg|Calf|Foot)$/;
 const back=list.filter(p=>leg.test(p.name)||['F_Tail','F_B_Coat','F_Coat_g'].includes(p.name));
 // Keep the entire far hand/hilt group behind the face and chest, in
 // front of the tail and raised knee. The reverse grip points backwards,
 // so the previous forward-reaching sleeve test would skip these cels.
 assert.equal(back.filter(t=>leg.test(t.name)).length,3);
 for(const p of back)list.splice(list.indexOf(p),1);
 const palm=list.findIndex(p=>p.name===fit[set.id][0].palm);
 assert(palm>=0);
 list.splice(palm,0,...back);
 return true;
}
function variants(set,c,i,stats,checks){
 const key=spriteKey(c,c.frames[i]);[c,i]=first.get(key);
 if(!target(c,i))return old.variants(set,c,i,stats,checks);
 const v=source(set,c,i);
 v.active=true;v.hands=0;
 assert(v.normal&&v.air&&!v.exit?.size);
 for(const [q,original]of entries(v)){
   const a=solve(set,c,i,q,original);
   const after=getHands(set.id,a);
   const count=stats?run(set,a,key,q,stats):correct(set,a);
   assert.equal(count,2,key);
   const lift=order(set,c,i,a);
   const far=visibility(a,set.id,after),near=visibility(a,set.id,after,'near');
   assert(far.visible>.98&&near.visible>.98&&far.cross<.01,key+' '+q+' glove coverage '+JSON.stringify(far));
   assert(after.d>40&&after.f.p[0]>after.n.p[0]+5&&after.f.p[1]<after.n.p[1]-8,key+' '+q+' hand order');
   if(checks)checks.push({key,q,i,name:c.name,library:c.library,lift,after,
     near:near.visible,far:far.visible,cross:far.cross,blade:c.name==='Slash'?'near':'far'});
   v[q==='main'?'normal':'air']=a;v.hands+=count;
 }
 const box=geometry(entries(v).flatMap(([,a])=>a.list),{box:[-1,-1,1,1]},-1);
 for(const [,a]of entries(v))a.geometry=box;
 return v;
}
function poseFor(set,c,i){return variants(set,c,i).normal}
module.exports={...old,variants,poseFor,target,plan,tips};
