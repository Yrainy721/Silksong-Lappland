'use strict';
const {F,P,leap,rest,gather,cross,arc,jump,tuck}=require('./lap-v403-motion.cjs');
const prowl=F([101,76,7],[77,29,-11],23,24,1,13,4,12,
 {stepL:2,stepR:-3,depthNear:.76,depthFar:.85,lag:13,ears:3});
const low=F([89,46,-9],[79,54,0],28,30,-1,14,-6,6,
 {stepL:3,stepR:-4,depthNear:.78,depthFar:.72,lag:16,ears:6});
const bite=F([45,14,8],[17,-13,-33],25,21,14,14,4,25,
 {reachL:5,reachR:7,kneeR:4,footR:-9,lag:13,expression:'smile'});
const bite2=F([48,3,-23],[28,10,7],21,17,13,13,4,24,
 {reachL:6,reachR:7,kneeR:3,footR:-7,lag:14,expression:'smile'});
const through=F([49,23,8],[62,7,-4],29,29,9,15,3,19,{lag:28,ears:5});
const reverse=F([91,63,13],[24,-14,-33],12,16,9,12,7,16,{reachL:7,depthNear:.72,lag:24});
const ready=F([105,81,13],[88,58,-3],11,12,2,8,2,8,{lag:18});
const howl=F([87,12,-37],[48,-29,-71],-9,10,2,11,16,17,{raiseR:3,raiseL:5,lag:22,ears:4,expression:'smile'});
const furious=F([88,40,-17],[59,22,9],23,24,3,14,2,16,
 {depthNear:.88,depthFar:.86,stepL:3,stepR:-3,ears:6,expression:'smile'});
function pulse(t,amp=1){
 const s=Math.sin(t)*amp,c=Math.cos(t)*amp;
 return P(furious,{lean:22+2*s,dip:24+2*s,look:3-3*c,wind:17+4*c,lag:15+5*s,tail:6*s,
  near:[89+3*s,42+5*c,-17+7*c],far:[65-4*s,23-4*c,8-3*c],ears:5+3*c});
}
function mantra({c,i,n}){
 const f=c.frames[i].sprite,ground=n.includes('Grounded'),quick=n.includes('Quick');
 const burst=n.includes('Burst'),id=Number(f.slice(-2));
 if(burst){
   if(f.endsWith('extra'))return P(ready,{wind:17,lag:26,ears:6});
   return [P(furious,{extra:'fury',phase:0}),P(howl,{lean:-3,dip:12,extra:'fury',phase:1}),
    P(howl,{lean:-7,dip:8,wind:24,extra:'fury',phase:2}),
    P(howl,{lean:-10,dip:7,tail:6,extra:'fury',phase:3})][id-3];
 }
 let k;
 if(f.startsWith('warrior_rage_bind')&&id>=3){
   const p=(id-4)*2*Math.PI/3;
   k=P(pulse(p,.82),{extra:'furyHold',phase:p});
 }else{
   // Repeated anticipation cells play forwards, backwards, and in
   // irregular subloops. Keep A01/A02 close to the release, not idle.
   k=[P(ready,{lean:13,dip:14}),P(prowl,{lean:19,dip:21,expression:'focus'}),
     P(prowl,{near:[95,60,-3],lean:21,dip:22,expression:'focus'}),
     P(low,{dip:25,lean:23,expression:'focus',lag:12}),P(low,{dip:28,lean:25,expression:'focus',lag:8}),
     P(low,{wind:8,lag:10,expression:'focus'})][id];
   if(k&&quick)k=P(k,{lag:k.lag+4});
 }
 if(!k)throw Error(n+' '+f);
 if(ground)return k;
 const p=k.phase??0;
 return leap(k,-3+Math.sin(p)*2,30+Math.cos(p)*3,32-Math.cos(p)*3,
    {stepL:3,stepR:-6,tail:5*Math.sin(p),footR:-20,footL:8});
}
// The shoulders, hips, legs and projected blade lengths contract as the
// curl closes. Center the body, excluding the long coat, ears and blades.
function spin(turn,rage=false,compression=1){
 const t=turn*Math.PI/180,s=Math.sin(t),z=Math.cos(t),p=compression;
 const k=F([100+16*p+8*s,136+8*p-6*z,rage?-163+9*z:-174+6*z],[67-13*p-4*s,38-18*p+6*z,-14-7*z],
  19+21*p+3*z,0,0,0,-9-13*p+4*s,17+9*p+4*z);
 return leap(k,turn,18+25*p+4*s,23+19*p-4*s,{
   stepL:10-14*p+6*z,stepR:-13+14*p-6*z,footR:-17-14*p+8*z,footL:-9+14*s,lag:24+7*s,
   depthNear:(rage?.82:.71)-.2*p+.07*s,depthFar:(rage?.81:.72)-.19*p-.07*s,
   tail:9*s,gust:4*z,ears:5+4*s,raiseL:3*s,raiseR:-3*s,center:[0,1],
   expression:rage?'smile':'focus',extra:rage?'spin':undefined,phase:t});
}
function whirl({n,j,row}){
 const rage=n.endsWith(' Rage');
 switch(n){
 case 'SpinBall Antic':return row(P(jump,{look:-10}),leap(low,-13,33,35,{look:-17,depthNear:.69,depthFar:.7,wind:18}));
 case 'SpinBall':return spin([0,66,141,217,289][j],false,[.55,.86,1,1,.88][j]);
 case 'SpinBall Rage':return spin([0,59,120,180,240,300][j],true,[.55,.82,1,1,1,.9][j]);
 case 'Dash SpinBall':return spin([0,62,137,257,377,246][j],false,[.54,.88,1,1,1,.8][j]);
 case 'SpinBall Grind':case 'SpinBall Grind Rage':return spin([50,170,290][j]+(rage?10:0),rage,1);
 case 'SpinBall Rebound':return spin([66,141,217,289][j],false,[1,1,.9,.72][j]);
 case 'SpinBall Rebound Rage':return spin([240,300,360][j],true,[1,.88,.67][j]);
 case 'SpinBall Launch':return row(leap(prowl,-10,35,38,{look:-13,depthNear:.66,depthFar:.7}),leap(bite,-6,17,36,{stepL:16,stepR:-20}));
 case 'SpinBall Bounce':return row(leap(tuck,-11,32,38,{look:-13,lean:17,wind:26,tail:-8}));
 }
}
function beast(s){
 const {n,j,row}=s;
 if(n.includes('SpinBall'))return whirl(s);
 if(n.startsWith('Rage Bind'))return mantra(s);
 switch(n){
 case 'Slash':return row(prowl,bite,through,P(prowl,{wind:18,lag:23}),ready);
 case 'SlashAlt':return row(P(low,{lean:22,dip:25}),bite2,reverse,P(arc,{lag:21,lean:6,dip:12}),ready);
 case 'Slash_Charged':return row(P(low,{expression:'focus'}),bite,through,bite2,reverse,P(bite,{lag:24,wind:27}),P(prowl,{lag:26}),ready);
 case 'Dash Attack Antic':return row(prowl,P(low,{wind:20,expression:'focus'}));
 case 'Dash Attack Leap':return row(leap(prowl,-8,20,32,{stepL:11,stepR:-18}),leap(reverse,-11,16,35,{wind:25,lag:21}));
 case 'Dash Attack Slash':return row(leap(bite2,0,15,34,{wind:26,lag:20}),leap(bite,11,25,32,{wind:28,lag:22}),
  leap(through,19,31,23,{wind:21,lag:28}),leap(tuck,9,28,28,{lag:25}));
 case 'NeedleArt Dash':return row(low,bite,through,P(prowl,{wind:18,lag:23}),bite2,reverse,P(bite,{lag:23}),ready);
 case 'Rage Idle':return j===0?P(prowl,{lean:18,dip:21}):pulse((j-1)*Math.PI/2);
 case 'Rage Idle End':return row(P(ready,{lean:9,lag:18}));
 case 'Taunt':return row(rest,gather,P(prowl,{dip:18,lean:16}),low,P(furious,{lean:10,dip:16}),howl,
   P(howl,{look:18,wind:23,lag:20,ears:8,raiseL:8}),P(howl,{look:14,dip:12,wind:16,lag:22,tail:8}),
   P(howl,{lean:-3,dip:14,lag:21,look:11}));
 }
}
module.exports={beast};
