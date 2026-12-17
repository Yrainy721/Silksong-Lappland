'use strict';
const {frame:F,ready,perform,blend,keyframe,clamp,ease,follow,aimArms,aimProps}=require('./lap-v4-pose.cjs');
const {hold,brake,jump,endAir,air,under}=require('./lap-v4-strikes.cjs');
const {runPose}=require('./lap-run.cjs');
const {traverse}=require('./lap-v4-traverse.cjs');
const {data:old,poseFor:legacy,crest}=require('./lap-extra.cjs');
const base=new Map(old.clips.filter(c=>!crest(c)).map(c=>[c.name,c]));
const idle=(set,i=0)=>legacy(set,base.get('Idle'),Math.min(i,5));
const slide=F([145,161,-165],[131,169,175],31,20,12,11,5,26,{lag:15,stepL:3,stepR:-4,kneeR:6,footR:-13});
const dash=F([155,173,-161],[147,183,-176],39,27,16,15,7,33,{lag:30,kneeR:10,footR:-21});
const drift=F([142,150,-172],[115,149,165],18,12,6,6,2,15,{lag:24});
const dip=F([116,148,164],[83,39,6],25,26,3,8,2,18,{lag:5});
const plant=F([109,140,159],[84,56,16],16,17,4,6,1,14,{lag:22});
const settle=F([109,103,25],[94,80,16],7,6,2,3,1,5,{lag:12,depthNear:.82});
const stop=[
 brake,
 F([129,148,167],[106,100,157],17,17,5,7,3,13,{depthFar:.68,lag:21}),
 F([124,122,149],[88,70,24],13,13,3,5,2,9,{depthNear:.59,depthFar:.44,lag:18}),
 F([98,88,24],[86,78,14],9,8,1,3,2,5,{depthNear:.43,depthFar:.78,lag:12}),
 settle,ready
];
const first=F([115,112,164],[89,59,16],12,10,0,4,0,9,{depthNear:.53,lag:2});
const second=F([128,127,174],[116,114,153],15,9,1,4,3,14,{depthNear:.9,depthFar:.57,lag:6});
const start=F([123,127,159],[97,71,12],4,2,0,2,4,7,{depthNear:.68});
function joinRun(set,c,i){
 const n=c.name,remaining=c.frames.length-i;
 const running=n==='Dash To Run';
 const target=n==='Slash To Run'||running?c:base.get('Slash To Run');
 const step=target===c?i:Math.max(0,target.frames.length-remaining);
 const action=runPose(set,target,step,(sk,z)=>{
   // Retain every IK foot target, contact and flight of the original
   // gait. Only the upper body and cloth recover from the previous move.
   const k=running?(i===0?slide:i===1?drift:null):
     remaining>=3?first:remaining===2?second:null;
   if(!k)return;
   const add=running?Math.max(0,26-z.lean-i*6):4;
   sk.findBone('F_Waist').rotation-=add*.66;sk.findBone('F_Chest').rotation-=add*.34;
   sk.findBone('F_Head').rotation+=add*.6;
   follow(sk,running?11:5,running?17:9);
   sk.findBone('F_Weapon_A').scaleX*=k.depthFar??1;
   sk.findBone('F_Weapon_B').scaleX*=k.depthNear??1;
   sk.updateWorldTransform();
   aimArms(sk,k);sk.updateWorldTransform();
   aimProps(sk,k,set.id==='boc');sk.updateWorldTransform();
 });
 action.info=running?'冲刺减速接跑':'攻击收势接跑';
 return action;
}
function movement(set,c,i){
 const n=c.name,f=c.frames[i],sprite=f.sprite||f.id;
 const index=Object.keys(c.sprites).indexOf(f.id),count=Object.keys(c.sprites).length;
 const t=index/Math.max(1,count-1),a=ease(t),p=t*Math.PI*2;
 const drawPose=(k,label)=>perform(set,k,label||c.label);
 const rest=()=>idle(set,Number(sprite.slice(-1))||0);
 if(/^idle\d+$/i.test(sprite)&&/To Idle|TurnToIdle/.test(n))return rest();
 if(['Slash To Run','Dash To Run','Slash Land Run','Slash Land Run Alt'].includes(n))return joinRun(set,c,i);
 if(n==='Dash'||n==='Air Dash'){
   const k=keyframe([drift,slide,dash,{...dash,lean:36,dip:25,wind:28,lag:34}],t);
   if(n==='Air Dash')return drawPose(air(k,{kneeL:19,kneeR:32,roll:8+7*t,wind:24+8*t,stepR:-19,stepL:10}));
   return drawPose(k);
 }
 if(n==='Run To Idle'||n==='Run To Idle C'||n==='Dash To Idle'||n==='Skid End 1'||n==='Skid End 2'){
   const v=c.frames.findIndex(z=>/^idle\d+$/i.test(z.sprite||z.id));
   const u=n==='Skid End 1'?t*.78:n==='Skid End 2'?1:v>0?i/Math.max(1,v-1):t;
   if(u>=1)return idle(set);
   return drawPose(keyframe(stop,u),'减速收步');
 }
 if(n==='Dash Down Land'||n==='Mantle Land')return drawPose(blend({...dip,dip:29,lean:31,far:[77,25,0]},plant,t),'下冲落地');
 if(n==='Mantle Land To Idle'||n==='Walk To Idle'||n==='Slide Brake End'||n==='Slide Fast End'){
   if(t>=1)return idle(set);
   if(n==='Walk To Idle')return drawPose(blend(hold,ready,t),'停步');
   return drawPose(keyframe([plant,stop[2],stop[3],settle,ready],t),'翻越收势');
 }
 if(n==='Run To Walk'||n==='Land To Walk'){
   const action=runPose(set,base.get('Walk'),2+i);
   action.info=n==='Run To Walk'?'跑步减速接步行':'落地接步行';
   return action;
 }
 if(n==='Land'||n==='Land Q'||n==='Hop Land'||n==='Downspike Recovery Land'||n==='Slash Land'){
   if(t===1)return idle(set);
   const power=n==='Hop Land'?.64:n==='Land Q'?.83:1;
   const a=n==='Slash Land'?keyframe([under,hold,settle,ready],t):keyframe([plant,dip,plant,stop[2],stop[3],settle,ready],t);
   return drawPose({...a,dip:a.dip*power,lean:a.lean*power},'着地缓冲');
 }
 if(/^HardLand|^Super Hard Land|^Bonked Land/.test(n)){
   const deep={...dip,far:[74,21,0],lean:35,dip:32,wind:23};
   return drawPose(keyframe([plant,deep,{...deep,lean:29,wind:9},plant,stop[3],settle],t),'重落地缓冲');
 }
 if(n==='Airborne'||n==='Hop'||n==='Fall'){
   const cycle=c.wrap===1&&i>=c.loop;
   const loop=cycle?Math.sin(Math.PI*2*(i-c.loop)/Math.max(1,c.frames.length-c.loop)):0;
   const u=n==='Fall'?1:clamp(i/(c.loop||Math.max(1,c.frames.length-1)));
   const k=keyframe([air(start,{kneeL:16,kneeR:21}),jump,{...jump,lean:4,look:9,kneeL:21,kneeR:32},endAir],u);
   return drawPose({...k,kneeL:k.kneeL+3*loop,kneeR:k.kneeR-3*loop,wind:k.wind+4*loop,lag:13+4*loop,look:k.look+loop*2});
 }
 if(/^Sprint Air/.test(n)){
   const k=air(blend(drift,brake,n.includes('Loop')?.4+.32*Math.sin(p):a),{kneeL:20+5*Math.sin(p),kneeR:30-6*Math.sin(p),
     look:4,stepL:15,stepR:-15,wind:24,lag:23+5*Math.cos(p),roll:1+3*Math.sin(p)});
   return drawPose(k);
 }
 if(n==='TurnToIdle'||n==='TurnWalk'||n==='Turn'||n==='Sprint Turn'||n==='Turn Quick'){
   const sprint=n==='Sprint Turn',u=n==='TurnToIdle'?clamp(i/2):t;
   if(u===1&&!sprint)return idle(set);
   const bend=Math.sin(Math.PI*u);
   const k=sprint?blend(drift,brake,bend):blend(ready,hold,bend);
   return drawPose({...k,face:u<.5?-1:1,dip:k.dip+7*bend,depthNear:1-bend*.49,depthFar:1-bend*.4,
     wind:k.wind+9*bend,lag:k.wind+11*Math.sin(Math.PI*u-.45),look:5*bend},'转身 · 随动');
 }
 if(n==='Recoil'||n==='Bonked Fast'||n==='Bonked'){
   const hit=air(F([143,152,171],[22,-16,-48],-18,0,0,0,-10,-11),{roll:-16,kneeR:14,kneeL:22});
   const k=keyframe([air(hold),hit,{...hit,roll:-6,wind:-17},endAir],t);
   return drawPose({...k,expression:t<.55?'focus':undefined});
 }
 return traverse(set,c,i);
}
module.exports={movement};
