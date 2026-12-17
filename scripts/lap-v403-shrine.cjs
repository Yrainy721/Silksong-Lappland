'use strict';
const {F,P,leap,rest,gather,cross,jump,tuck,dive,recoil,play,wrap}=require('./lap-v403-motion.cjs');
const {keyframe}=require('./lap-v4-pose.cjs');
const {act}=require('./lap-stage.cjs');
const {pose,bounds,drawList}=require('./lappland.cjs');
const {feet}=require('./lap-motion.cjs');
const {move}=require('./lap-v402-layer.cjs');
const {poseFor:prior,data}=require('./lap-v402.cjs');
const idle=data.clips.find(c=>c.name==='Idle'&&!c.library);
const ground=P(gather,{dip:19,lean:17,wind:12,lag:23,look:-5,spread:9});
const land=P(ground,{dip:31,lean:27,wind:22,lag:12,look:-8,near:[95,53,7],far:[69,24,-11],depthFar:.8});
const plant=leap(P(tuck,{near:[68,35,36],far:[68,36,27]}),-5,31,27,{look:-18,wind:14});
const salute=F([84,22,-23],[70,19,12],-3,7,1,6,9,9,{depthNear:.78,depthFar:.8,lag:14});
const open=P(salute,{near:[66,6,-31],far:[43,-16,-57],look:16,lag:16,raiseL:5,wind:16});
const focus=w=>P(salute,{lean:-2+w,look:11+w,dip:8-w,wind:10+3*w,lag:12-2*w,
 near:[84,22-4*w,-23-3*w],far:[70,19+3*w,9+w],tail:5*w,ears:4*w});
const scene=c=>c.library==='Crest Get Anim'||c.library==='Crest Get Seafarer Anim'||
 (c.library==='Knight'&&c.name==='Crest Shrine Powerup Loop');
function shrine(set,c,i){
 if(!scene(c))return;
 if(c.library==='Crest Get Seafarer Anim')return bay(set,c,i);
 const n=c.name,f=c.frames[i],id=+(f.sprite||f.id).slice(-2);
 const t=i/Math.max(1,c.frames.length-1),v=n==='Crest Shrine Powerup Loop'?(i-2)*Math.PI/2:i*Math.PI/2;
 const breathe=Math.sin(v),base=()=>({...prior(set,idle,0),info:'纹章 · 回正',group:'shrine'});
 let k;
 switch(n){
 case 'Crest Shrine Powerup Loop':k=i===0?rest:i===1?ground:P(focus(breathe),{extra:'prayer',phase:v,expression:'focus'});break;
 case 'Leap Up':k=keyframe([leap(rest,-3,8,14),leap(gather,-9,14,31,{look:14,wind:22}),leap(open,-8,21,33),
   leap(salute,-2,28,31),P(tuck,{roll:5,look:-7}),jump],t);break;
 case 'Stab Antic':k=i<4?[jump,P(tuck,{roll:-5}),leap(cross,-11,28,26,{look:-14}),plant][i]:
    P(plant,{look:-17+2*Math.sin((i-4)*2*Math.PI/3),wind:15+3*Math.cos((i-4)*2*Math.PI/3),lag:17});break;
 case 'Stab':k=i?P(recoil,{roll:17,wind:24,lag:30}):P(dive,{near:[53,61,69],far:[52,49,64],reachR:6,roll:20,lag:26});break;
 case 'Stab Land':k=i<2?[land,ground][i]:P(gather,{look:-5,lean:7,dip:10+Math.cos((i-2)*2*Math.PI/3),lag:10,wind:8+i});break;
 case 'Crest Return Idle':k=focus(breathe);break;
 case 'Crest Return End':
 case 'Thwip To Idle':if(id===11)return base();
   k=[focus(0),P(salute,{wind:14,lag:16}),open,salute,cross,gather,rest][id-4];break;
 case 'Crest Return LeapAntic':k=[focus(0),salute,ground,land][i];break;
 case 'Crest Return LeapDown':{
   const r=(i-2)*90+9;
   k=i<2?[jump,tuck][i]:P(tuck,{lean:27,look:-16,kneeL:31,kneeR:36,near:[94,75,19],far:[75,46,0],
    depthNear:.59,depthFar:.63,roll:r,center:[0,1],wind:20+3*Math.sin(r*Math.PI/180),tail:6*Math.sin(r*Math.PI/180)});
   break;
 }
 case 'Crest Return Land':if(i===5)return base();
   k=[land,ground,P(gather,{wind:9,lag:17}),P(rest,{dip:7,lag:12}),P(rest,{dip:3,lean:2,wind:2,lag:6})][i];break;
 }
 const a=play(set,c,k,'shrine');return {...a,info:'纹章仪式 · '+n};
}
// Transition from sleeping flat to supported elbows, then sitting and
// standing, in the home skeleton. Blend local keys BEFORE the foot IK.
function localFrame(rig,anim,q){
 const map=new Map();
 pose(rig,anim,q,sk=>{for(const b of sk.bones)map.set(b.data.name,{x:b.x,y:b.y,rotation:b.rotation,scaleX:b.scaleX,scaleY:b.scaleY})});
 return map;
}
function wake(set,c,i){
 const n=c.name==='Hornet Sleep'?0:i+1;
 const rig=set.home;
 const p=[0,.03,.12,.3,.56,.8,1,.82,.57,.26,0][n],first=n<=6;
 const a=first?'Sleep':'Relax',b='Sit';
 const qa=first?.09:.52,qb=.42;
 const start=localFrame(rig,a,qa),end=localFrame(rig,b,qb);
 const sk=pose(rig,p<.48?a:b,p<.48?qa:qb,z=>{
  for(const joint of z.bones){
   const name=joint.data.name,from=start.get(name),to=end.get(name);
   if(/^F_(Eye|Mouth|Face)/.test(name))continue;
   for(const key of ['x','y','scaleX','scaleY'])joint[key]=from[key]+p*(to[key]-from[key]);
   joint.rotation=from.rotation+p*wrap(to.rotation-from.rotation);
  }
  const rot=(name,d)=>{const bone=z.findBone('F_'+name);if(bone)bone.rotation+=d};
  rot('Head',[0,-2,-5,-9,-12,-14,-9,-7,-3,2,0][n]);
  rot('Chest',-[0,0,3,7,11,13,6,7,10,5,0][n]);
  rot('R_Arm',[0,0,-6,-14,-23,-17,-10,0,8,3,0][n]);
  rot('L_Arm',[0,0,6,11,23,18,11,6,11,6,0][n]);
  rot('Tail',-8*Math.sin(n*Math.PI/10));
 });
 const list=drawList(sk).filter(o=>!/Weapon/.test(o.name));
 const line=[61,61,62,65,74,87,96,99,99,99,99][n];
 const adjust=[10,10,9,7,5,3,0,0,0,0,0][n];
 move(list,adjust,line-bounds(feet(list))[3]);
 return {list,rig,kind:n>=7?'ground':'scene',group:'shrine',anim:p<.48?a:b,q:p,info:'Seafarer · '+(n?'醒来':'熟睡')};
}
function bay(set,c,i){
 if(c.name!=='Hornet Interrupted')return wake(set,c,i);
 const id=+c.frames[i].sprite.slice(-2),q=(id-2)*2*Math.PI/3,w=Math.sin(q);
 const still=id>=5,react=id===1||id===5;
 const a=act(set,c,i,{q:.12,head:react?14:still?8+3*w:-5+3*w,lean:react?-9:still?-3+w:6+2*w,drop:react?15:still?5+w:11+w,
    right:still?35:21,foreR:still?39+3*w:45+3*w,left:react?46:32,foreL:32-4*w,wind:react?15:4+2*w,
    stepL:3,stepR:-4,info:'Seafarer · 仪式中断'});
 return {...a,group:'shrine'};
}
module.exports={shrine,scene};
