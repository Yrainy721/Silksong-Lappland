'use strict';
const {slots,F,play}=require('./lap-v403-motion.cjs');
const {project,lift,between,travel}=require('./lap-v5-flight.cjs');
const {primary}=require('./lap-v5-aerial.cjs');
const old=require('./lap-v5.cjs');
const sprint=c=>primary(c)&&/^(?:Air Dash|Sprint Air(?: Short| Loop)?)$/.test(c.name);
const {runPose}=require('./lap-run.cjs');
const landing=c=>primary(c)&&c.name==='Land to Sprint';
function touchdown(set,c,i){
 if(!landing(c)||set.id!=='base'||i>1)return old.poseFor(set,c,i);
 // Follow the trailing arm on contact. runPose preserves the exact foot IK
 // and original stride; the default costume has the lower hilt on landing.
 const t=i===0?1:.51;
 return runPose(set,c,i,sk=>{
   sk.findBone('F_R_Arm').rotation-=26*t;
   sk.findBone('F_R_Shoulder').rotation+=3*t;
   sk.findBone('bone6').rotation+=10*t;
   sk.updateWorldTransform();
 });
}
const upper=c=>old.crest(c)==='Scythe'&&c.name==='UpSlash';
// Sprint FSM: either the full entry goes to Air Sprint Loop, or the
// short version repeats the three sprint_fall cells at loopStart=1.
// Both flow into Land to Sprint. Shoulder and elbow stay in the same
// half-plane as the running arms. Never interpolate through the face.
function drift(j){
 const phase=j*2*Math.PI/3,s=Math.sin(phase),v=Math.cos(phase);
 return lift([127+s*1.4,137+1.4*s,163+1.3*s],[144-v,163+1.25*v,176+1.35*v],
   22+.8*s,7+1.1*v,6+.75*v,24+1.5*v,[39+2*v,27+1.5*s,94+2*v,-49+1.2*s,14-1.8*v,146+3*s],
   15+2*s,{lag:24+2*s,tail:-9+2*s,ears:2*v,depthNear:.78,depthFar:.98,y:8+s*1.1});
}
const bow=lift([143,160,174],[146,168,171],32,16,16,29,[16,19,115,-55,8,152],13,
 {lag:27,tail:-15,ears:4,depthNear:.91,depthFar:.95,y:3});
const press=lift([150,169,177],[146,168,166],35,19,18,30,[11,22,123,-58,7,159],10,
 {lag:30,tail:-17,ears:4,depthNear:.89,depthFar:.95,y:2});
function coast(c,i){
 const {j,count,n}=slots(c,i);
 if(n==='Sprint Air Loop')return drift(j);
 if(n==='Sprint Air Short'){
   if(j)return drift(j-1);
   return between(bow,drift(0),.74);
 }
 if(n==='Air Dash'){
   if(j===0)return between(drift(2),bow,.69);
   const loop=c.loop??1,p=(j-loop)*2*Math.PI/(count-loop),s=Math.sin(p),v=Math.cos(p);
   return {...press,roll:18+1.25*s,lean:35+v,wind:29+1.5*s,lag:29+3*v,stream:11+1.5*v,
      ears:3-1.5*s,tail:-15-3*v,legs:[11+1.5*s,21+2*v,121+3*s,-58-1.7*s,8+2*s,157+2*v]};
 }
 const t=j/(count-1),r=[.16,.46,.73,.94],a=count===4?r[j]:.16+.78*t;
 return between(bow,drift(-.48),a);
}
// The Reaper's visible white effect uses only source frames 2, 3 and 4.
// It starts behind the actor and sweeps over the crown. From frame 5 on
// the crest reuses the ordinary Knight recovery. Keep that shared ending.
const arch=[
 F([98,72,13],[106,110,161],10,12,-2,9,5,5,{depthNear:.79,depthFar:.42,lag:8}),
 F([77,48,9],[139,157,198],8,13,0,10,10,1,{depthNear:.76,depthFar:.84,reachL:3,lag:9}),
 F([79,51,10],[180,209,233],-1,10,0,11,15,-7,{depthNear:.78,depthFar:.91,reachL:4,lag:5}),
 F([97,66,13],[266,300,257],-9,7,-2,10,21,-10,{depthNear:.81,depthFar:1,reachL:4,lag:-4})
];
function reap(set,c,i){
 const {j}=slots(c,i);
 if(j>3||!upper(c))return old.variants(set,c,i);
 const k=arch[j],normal=play(set,c,k,'Scythe');
 const last=old.variants(set,c,i).air.hands;
 const roll=[-4,-6,-9,-15][j];
 const opts={...last,roll,near:[k.near[0]+13,k.near[1]+16,k.near[2]-roll],far:k.far.map((a,i)=>a-roll*(i<2?.6:.74)),
   depthNear:k.depthNear,depthFar:k.depthFar,reachL:k.reachL||0,look:k.look-3,lean:k.lean*.67-2,ears:3,wind:[17,11,4,1][j]};
 return {normal,air:project(set,opts,'Reaper rear arc')};
}
// On release the stock controller may re-enter Airborne on frames
// 0 / 3 / 7 / 9. Only a real transition out of a sprint arms these
// three visual samples. Normal jumps and drops retain their old cels.
const releases=c=>!primary(c)?[]:c.name==='Airborne'?[0,3,7,9]:c.name==='Fall'?[0]:[];
function phases(c,i){return releases(c).map(start=>i-start).filter(p=>p>=0&&p<3)}
function easeOut(c,i,p){
 const target=travel(c,i);
 const ready=drift(1),k=between(ready,target,[.20,.52,.82][p]);
 // Bring the leading hand in close, then unfold it in depth. Rotate
 // past the ground plane with a foreshortened hilt, never through the face.
 const pick=(a,b,t)=>a+(b-a)*t;
 if(i-p===0){
    // Do not lower the already trailing arm for the full jump wind-up.
    // It should meet frame 3 going up, rather than reverse twice.
    const exit=travel(c,3);
    const next=between(ready,exit,[.25,.54,.82][p]);
    k.near=next.near;k.depthNear=next.depthNear;
 }
 // Fold the hand behind the torso before the blade changes sides.
 // Rising and descending exits have different final tangents.
 const high=c.name==='Airborne'&&i-p<7;
 k.far=(high?[[146,106,167],[150,38,70],[86,-5,-18]]:[[140,119,155],[112,75,95],[68,38,45]])[p];
 k.depthFar=(high?[.44,.21,.48]:[.54,.35,.65])[p];
 k.lag=pick(19,target.lag||13,[0,.23,.70][p]);
 k.tail=pick(-11,target.tail||0,[0,.26,.70][p]);
 k.expression=undefined;
 return k;
}
module.exports={landing,touchdown,sprint,upper,coast,drift,reap,arch,phases,releases,easeOut};
