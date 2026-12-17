'use strict';
const {F,P,leap,rest,gather,cross,thrust,counter,arc,up,over,jump,tuck,dive,recoil}=require('./lap-v403-motion.cjs');
// Wanderer. The off hand is already ready for the next cut. The
// returning hand stays short, including through 2-3-4-5-6-2 repeats.
const light=F([102,76,11],[95,61,2],4,5,2,4,0,5,{lag:7});
const jab=F([38,2,-8],[98,64,12],10,7,10,7,1,16,{depthFar:.73,reachR:6,lag:6});
const flick=F([99,66,13],[22,-6,-14],8,8,10,7,3,13,{depthNear:.7,reachL:5,lag:7});
const check=F([75,45,9],[90,53,1],9,9,6,8,1,9,{depthNear:.95,lag:15});
const tuckIn=F([93,65,12],[63,24,-8],7,8,4,7,2,8,{depthNear:.84,lag:16});
const coil=F([94,43,-5],[80,50,13],-5,10,-5,8,0,-8,{depthNear:.82,depthFar:.85,lag:6});
const burst=F([49,9,0],[29,2,-9],17,15,13,10,4,23,{reachR:5,reachL:4,footR:-9,kneeR:3,lag:13});
const dash=F([100,75,14],[33,-6,-12],19,19,9,11,5,22,{depthNear:.57,reachL:5,lag:23});
const crouch=F([87,49,5],[79,28,-8],15,17,1,9,1,17,{depthNear:.72,depthFar:.8,lag:21,expression:'focus'});
const stored=P(cross,{lean:-12,shift:-7,dip:15,look:-4,wind:-16,lag:-5,kneeL:5,footL:10});
const onWall=(k,arm,up)=>leap(k,-6,22,up,{wall:true,face:-1,freeLeft:true,far:[166,192,177],
 stepR:-42,footR:-34,near:arm,wind:9,lag:16});
// Alternate the leading hand and leading knee, not just the prop angle.
function down(alt,row){
 const draw=alt?[68,42,5]:[79,46,16],brace=alt?[95,64,19]:[92,55,10];
 const pair=(front,back)=>alt?{near:back,far:front}:{near:front,far:back};
 const go=(k,a,l,r,hand,free,opt={})=>leap(k,a,alt?r:l,alt?l:r,
   {...pair(hand,free),depthNear:alt?.73:1,depthFar:alt?1:.73,stepL:alt?3:15,stepR:alt?-16:-5,...opt});
 return row(P(jump,{look:-9}),go(tuck,-7,25,18,draw,brace),
   go(dive,6,17,27,[52,42,38],[87,50,17],{wind:15}),
   go(dive,alt?14:9,14,30,[60,65,alt?78:75],[87,57,34],{wind:21,lag:15}),
   go(recoil,alt?13:8,21,31,[66,69,66],[78,51,23],{lag:20}),
   go(tuck,5,26,30,[78,62,42],[81,56,15],{lag:18}),jump);
}
function wanderer({n,row}){
 switch(n){
 case 'Slash':return row(light,jab,check,P(light,{lag:14,lean:6}),rest);
 case 'SlashAlt':return row(P(light,{near:[91,64,18]}),flick,tuckIn,rest);
 case 'UpSlash':return row(P(light,{look:4}),P(arc,{lean:4,shift:7,reachL:4}),P(up,{lean:-6,dip:3,lag:8}),P(arc,{look:12}),over);
 case 'Wall Slash':return row(onWall(cross,[92,38,-10],25),onWall(jab,[51,20,4],30),
   onWall(check,[62,38,13],28),onWall(light,[94,73,16],25));
 case 'Slash_Charged':return row(coil,P(light,{shift:1,lean:6}),jab,check,flick,tuckIn,P(coil,{lean:0,shift:0}),rest);
 case 'Copy of Slash_Charged':return row(jab,check,flick,tuckIn,P(coil,{lean:0,shift:0}),rest);
 case 'Dash Attack Antic':return row(crouch);
 case 'Wanderer Dash Attack':return row(P(crouch,{wind:23,expression:null}),P(thrust,{dip:13,lean:16}),burst,P(check,{lag:23,lean:13,dip:12}),gather);
 case 'Wanderer Dash Attack Alt':return row(crouch,dash,P(counter,{lean:16,dip:14,far:[19,-12,-27],lag:23}),gather);
 case 'Dash Attack Recover':return row(gather,rest);
 case 'Wanderer DashRecoil':return row(leap(gather,-2,15,23),leap(coil,-12,24,21,{wind:-7}),
   leap(stored,-24,28,17,{stepL:17,stepR:-9}),leap(stored,-30,32,22,{wind:-17,lag:-9}),
   leap(coil,-23,29,26,{wind:-12,lag:-15}),leap(cross,-15,25,30,{wind:-3,lag:-14}),
   leap(light,-7,21,28,{lag:-6}),jump);
 case 'Wanderer RecoilStab':return row(stored,P(coil,{dip:13,lag:-12,expression:'focus'}),P(jab,{dip:11,lag:-2}),
   P(burst,{reachR:7,expression:'smile'}),P(check,{lag:22,lean:13,dip:12}),gather);
 case 'DownSlashAlt':return down(true,row);
 case 'DownSlash':return down(false,row);
 }
}
module.exports={wanderer};
