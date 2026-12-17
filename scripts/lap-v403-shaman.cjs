'use strict';
const {F,P,leap,rest,gather,cross,arc,up,over,jump,tuck,dive,recoil}=require('./lap-v403-motion.cjs');
const low=F([94,55,16],[64,26,-11],8,12,-2,7,1,-5,{depthNear:.8,depthFar:.92,lag:-4});
const call=F([90,22,-16],[45,-5,-38],-7,8,-3,8,9,6,{depthNear:.74,depthFar:.88,raiseL:3,lag:-3});
const opened=F([68,12,-36],[24,-24,-69],-12,5,-2,8,14,13,{depthNear:.86,lag:6,reachL:4});
const fall=F([51,6,-12],[36,-3,-33],-4,9,6,10,7,20,{lag:23,reachR:4});
const spread=F([47,13,7],[24,-4,-13],11,14,9,10,3,21,{lag:17,reachL:5,reachR:4});
const ward=F([87,19,-33],[65,16,7],-4,8,0,6,6,7,{depthNear:.75,depthFar:.77,lag:14});
const gatherIn=F([96,44,-6],[78,24,6],1,9,-2,6,1,3,{depthNear:.73,depthFar:.73,lag:8});
const close=F([104,72,10],[84,49,-4],4,7,1,4,2,7,{lag:13});
function chime(phase,airborne=false){
 const w=Math.PI*2*phase,s=Math.sin(w),b=Math.cos(w);
 const a=P(ward,{near:[84+3*s,18-4*b,-26-4*b],far:[65+3*s,16-4*b,6+2*s],
  look:5+2*b,lean:-4+s,dip:9-b,wind:9+5*s,lag:10-4*b,raiseR:2*b,raiseL:2*b,
  tail:-4*b,ears:4+2*s,expression:'focus',extra:'prayer',phase:w,depthNear:.72+.03*s,depthFar:.77-.03*s});
 return airborne?leap(a,-3+s,22+3*b,29-3*b,{stepL:11,stepR:-13}):a;
}
// Ground Land reuses the focus 09-13 poses and both return via End.
// Phase is tied to the sprite suffix; Ground starts on 09,12,13,10,11.
function shaman({c,i,n,row}){
 switch(n){
 case 'BindCharge Ground':
 case 'BindCharge Ground Land':{
   const k=+c.frames[i].sprite.slice(-2);
   if(k>=10)return chime((k-10)/4);
   if(k===7)return P(gatherIn,{lean:6,dip:15,wind:17,lag:20});
   if(k===8)return P(gatherIn,{lean:9,dip:19,wind:13,lag:19,expression:'focus'});
   return P(gatherIn,{expression:'focus',lean:1,dip:11});
 }
 case 'BindCharge Air':return row(jump,leap(gatherIn,1,21,25),leap(ward,-2,24,28),
   chime(2/3,true),chime(0,true),chime(1/3,true),chime(2/3+.04,true));
 case 'BindCharge End':return row(gatherIn,rest);
 case 'BindCharge Heal Burst':return row(P(ward,{extra:'bloom',phase:0}),P(call,{lag:18,wind:19,extra:'bloom',phase:1}),
   P(over,{lag:21,extra:'bloom',phase:2}));
 case 'Slash_Charged':return row(gatherIn,call,opened,P(fall,{expression:'focus',wind:23}),spread,
   P(gather,{wind:11,lag:25}),P(arc,{look:10,wind:8}),P(up,{look:18,wind:19,lag:9}),P(fall,{lag:24}),close);
 case 'Dash Attack Antic':return row(low,P(cross,{lean:7,dip:16,wind:12,lag:16}));
 case 'Dash Attack Leap':return row(leap(call,-6,17,26),leap(opened,-13,14,33,{wind:21,lag:17}));
 case 'Dash Attack Slash':return row(leap(opened,-9,13,33,{wind:21,lag:20}),leap(fall,0,17,33,{look:1}),
   leap(spread,14,22,31,{look:-7}),leap(recoil,18,29,25,{lag:23}),leap(tuck,8,27,28),jump);
 case 'DownSlash':return row(leap(call,-12,26,23,{look:-5}),
   leap(cross,-6,32,28,{look:-9,lag:-7}),leap(spread,20,25,22,{near:[60,42,38],far:[44,26,25],look:-12}),
   leap(dive,17,23,21,{near:[60,60,73],far:[55,62,77],raiseL:4,wind:22,lag:22}),
   leap(recoil,14,24,31,{near:[63,62,58],far:[36,16,17]}),leap(tuck,5,26,31,{lag:20}),jump);
 case 'Downspike Recovery':return row(P(recoil,{near:[78,62,48]}),P(tuck,{roll:8,look:-8}),jump);
 }
}
module.exports={shaman};
