'use strict';
const {F,P,leap,rest,gather,cross,jump,tuck,dive}=require('./lap-v403-motion.cjs');
// Architect. Two hands converge on one axis. Keep the axis steady,
// swapping the two projected lengths instead of rocking the full body.
const lock=F([80,34,5],[74,20,-5],6,11,-4,8,-2,-4,{depthNear:.87,depthFar:.83,lag:7});
const sight=F([72,22,2],[55,11,-5],14,14,4,10,2,11,{lag:3,depthFar:.84});
const point=F([42,5,0],[22,4,-3],19,18,14,12,4,24,{reachR:5,reachL:4,kneeR:3,footR:-8,lag:12});
const pass=F([58,13,2],[47,8,-3],16,16,8,11,3,14,{reachL:3,lag:22});
const brace=F([72,21,1],[63,16,-2],18,20,0,10,4,16,{depthNear:.81,depthFar:.86,lag:19,expression:'focus'});
const glance=F([100,63,11],[55,12,-9],3,8,2,6,0,4,{depthNear:.77,lag:13});
const setHigh=leap(lock,-4,24,25,{look:-10,far:[76,20,5],near:[91,39,18],lag:6});
const chamber=leap(brace,17,30,32,{look:-9,near:[84,49,29],far:[65,35,20],lag:14});
const aim=leap(sight,33,27,26,{look:-8,near:[62,37,42],far:[51,30,40],wind:20,lag:18});
// The same stride connects charge, launch, contact, and grinding.
// Forearms exchange the lead; hair flares in the opposite direction.
function bore(index,hours=3,charged=false){
 const angle=2*Math.PI*index/hours,c=Math.cos(angle),s=Math.sin(angle);
 const e=charged?1:.72;
 return leap(dive,45+1.5*s,16+e*4*c,17-e*4*c,{
  lean:13,dip:0,look:-6,near:[46+4*c,41+6*s,44+e*8*s],far:[33-4*c,33-6*s,46-e*8*s],
  depthNear:.9+.1*c,depthFar:.9-.1*c,raiseR:3*s,raiseL:-3*s,reachR:5+4*c,reachL:5-4*c,
  stepL:2+5*s,stepR:-4-5*s,wind:charged?29:22,lag:23+5*c,tail:6*s,gust:-3*c,
  footR:-12-6*s,footL:5+4*s,ears:4+3*c,expression:charged?'smile':undefined,
  extra:charged?'bore':undefined,phase:angle});
}
function push(i){
 const u=i*2*Math.PI/3,c=Math.cos(u),s=Math.sin(u);
 return P(point,{lean:22+.7*c,dip:21,shift:14,wind:28,lag:26+5*c,gust:3*s,tail:7*s,ears:5,
   near:[47+5*c,7+6*s,5*s],far:[28-4*c,3-5*s,-2-5*s],reachR:5+4*c,reachL:4-4*c,
   depthNear:.9+.1*c,depthFar:.9-.1*c,raiseL:3*s,raiseR:-3*s,kneeR:4,footR:-10});
}
function architect({n,j,row}){
 switch(n){
 case 'Slash':return row(lock,sight,point,P(point,{reachR:7,lag:23,near:[40,4,2],depthFar:.89}),pass,rest);
 case 'SlashAlt':return row(glance,P(sight,{far:[39,5,-5]}),P(point,{depthNear:.89,reachL:7,lean:17}),
    P(point,{shift:12,reachL:8,far:[17,0,-6],wind:21,lag:24}),glance,rest);
 case 'Slash Old':return row(cross,lock,P(point,{depthFar:.68,near:[34,0,-6]}),pass,gather,rest);
 case 'SlashAlt Old':return row(lock,glance,P(point,{depthNear:.72,far:[20,-3,-9]}),P(pass,{lag:24}),glance,rest);
 case 'Dash Attack Charge':return row(gather,lock,P(brace,{lean:12,wind:7}),brace,P(brace,{lean:21,dip:23,lag:22,ears:5}),
   P(sight,{lean:20,dip:20,wind:24,lag:26}));
 case 'Dash Attack Antic':return row(P(sight,{lean:21,dip:21,shift:5,wind:23,lag:16}));
 case 'Dash Attack':return push(j);
 case 'Slash_Charged':return row(glance,lock,P(brace,{lean:12,dip:16,wind:5}),brace,
   P(point,{reachR:7,depthFar:.75}),P(pass,{reachR:7,depthNear:.95,depthFar:.78}),
   P(point,{reachL:7,depthNear:.75,lag:24,far:[16,2,-3]}),P(pass,{depthNear:.78,lag:23}),rest);
 case 'DownSpike Charge':return row(P(jump,{look:-8}),setHigh,leap(aim,12,23,28,{depthNear:.8}),chamber,
   P(chamber,{roll:19,tail:-5,kneeR:35,wind:21}),P(chamber,{roll:21,tail:2,kneeR:36,wind:24}),
   P(chamber,{roll:18,tail:6,kneeR:34,wind:19}));
 case 'DownSpike Antic':return row(setHigh,aim);
 case 'DownSpike':return bore(j);
 case 'DownSpike Charged':return bore(j,4,true);
 case 'Drill Grind':return P(bore(j,2),{kneeL:26,kneeR:30,wind:25,lag:26});
 case 'Drill Grind Charged':return P(bore(j,4,true),{kneeL:25,kneeR:32,wind:30,lag:29});
 // UpSlash, Wall Slash and DownSpike Recovery resolve to their true
 // common resources before dispatch. They are intentionally not copied.
 }
}
module.exports={architect};
