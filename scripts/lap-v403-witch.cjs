'use strict';
const {F,P,leap,rest,gather,cross,sweep,thrust,counter,arc,over,jump,tuck,dive,recoil}=require('./lap-v403-motion.cjs');
// Let the elbow, wrist and tips arrive on different beats. A short
// coiling anticipation joins the shared Hunter frames half-way through.
const lead=F([91,37,-11],[101,68,12],-6,9,-5,8,5,-8,{lag:3,depthNear:.75,depthFar:.84});
const spiral=F([81,13,-45],[86,39,5],-12,12,-7,9,11,-13,{lag:-5,depthNear:.84,depthFar:.76,reachR:4});
const rise=F([64,-4,-61],[75,25,-8],-7,8,0,10,10,5,{lag:-9,reachR:6,depthFar:.69,raiseR:4});
const crack=F([49,3,-28],[88,51,7],6,9,9,11,5,17,{lag:-2,reachR:5,depthFar:.81});
const coil=F([95,64,15],[68,14,-24],-6,10,-6,8,6,-7,{lag:8,depthNear:.8,depthFar:.78});
const curl=F([90,44,5],[45,-20,-57],-13,11,-8,9,13,-12,{lag:-7,depthNear:.69,reachL:3});
const unfurl=F([91,55,18],[21,-18,-48],-3,7,1,11,8,7,{lag:-13,depthNear:.74,raiseL:4});
const whip=F([103,69,15],[25,-6,-24],9,12,9,11,5,18,{lag:3,depthNear:.76,reachL:6});
const snap=F([39,2,6],[64,24,-13],15,14,13,10,2,23,{lag:14,reachR:6,reachL:2});
const pull=F([80,42,9],[69,11,-19],10,12,4,9,0,10,{lag:24,reachL:4,depthNear:.83});
const folded=F([90,39,-13],[75,30,9],12,16,-3,8,-5,8,{depthNear:.72,depthFar:.67,lag:14});
const tangle=F([90,42,-3],[70,14,7],19,20,2,8,-9,13,{depthNear:.63,depthFar:.7,lag:13,expression:'focus'});
function bind({c,n,i}){
 const f=c.frames[i],id=f.sprite;
 if(id.startsWith('Hornet_death')){
  const k=+id.slice(-2);
  if(k<4)return [P(folded,{dip:13,lean:8}),P(tangle,{lean:14,dip:16}),
    P(tangle,{wind:16,lag:10}),P(tangle,{lean:16,dip:17,wind:12,lag:20})][k];
  if(k===4)return P(tangle,{lean:11,dip:15,wind:18,look:-1,lag:16,extra:'thread',phase:-1});
  const w=(k-5)*Math.PI/2,s=Math.sin(w),z=Math.cos(w);
  return P(tangle,{lean:11+1.6*s,look:-4+2*z,dip:15+2*s,wind:15+4*s,lag:16-4*z,tail:-5*z,
    near:[81+4*s,22-5*z,-13+6*s],far:[60-3*s,8-3*z,9-3*s],raiseL:4*z,raiseR:4*z,depthNear:.66+.04*z,
    extra:'thread',phase:w});
 }
 if(n==='BindCharge Witch Long'){
  if(id.includes('extra'))return [P(folded,{lean:14,dip:17,expression:'focus'}),P(tangle,{dip:19,wind:11,lag:18}),
    P(tangle,{lean:21,dip:22,wind:16,lag:15})][+id.slice(-2)];
  return i===0?P(folded,{dip:12,lean:6}):P(folded,{expression:'focus'});
 }
}
function witch(s){
 const {n,row}=s;
 if(n.startsWith('BindCharge Witch'))return bind(s);
 switch(n){
 case 'Slash':return row(lead,spiral,rise,crack,thrust,sweep,gather,rest);
 case 'SlashAlt':return row(coil,curl,unfurl,whip,counter,arc,over,rest);
 case 'Slash_Charged':return row(folded,P(spiral,{expression:'focus'}),rise,crack,snap,pull,whip,gather);
 case 'Slash_Charged_Loop':return row(coil,unfurl,whip,snap,pull,gather);
 case 'Dash Attack Antic 1':return row(P(folded,{wind:20,lag:22}));
 case 'Dash Attack 1':return row(P(crack,{lean:13,dip:16}),P(snap,{lean:19,dip:18,lag:17}),pull);
 case 'Dash Attack Antic 2':return row(P(coil,{dip:14,lag:19}));
 case 'Dash Attack 2':return row(P(whip,{lean:12,dip:13,wind:22}),P(counter,{lean:16,dip:15,lag:21}));
 case 'Dash Attack Recover':return row(gather);
 case 'DownSpike Antic':return row(P(jump,{look:-9}),leap(spiral,-9,26,23,{look:-6}),leap(rise,-8,29,23,{look:-6}));
 case 'DownSpike':return row(leap(crack,8,23,19,{look:-12}),leap(snap,20,21,19,{look:-11}),
   leap(dive,19,16,27,{near:[49,55,51],far:[65,29,14],reachR:5}),
   leap(dive,23,18,29,{near:[54,58,74],far:[48,40,34],lag:24}),
   leap(recoil,18,23,32,{near:[76,64,63],far:[64,39,7]}),leap(tuck,9,28,29,{lag:23}));
 case 'DownSpike Recovery':return row(recoil,tuck,jump,jump);
 case 'Downspike Followup':return row(leap(tuck,8,26,30),leap(dive,19,19,32,{reachR:6}),
   leap(dive,28,27,21,{near:[62,65,73],far:[49,42,36],extra:'lashDown',phase:0}),
   leap(recoil,15,23,32,{extra:'lashDown',phase:1}));
 case 'Revenge Slash':return row(P(crack,{lean:16,dip:18,lag:19}),P(snap,{lean:17,dip:15,lag:23}));
 case 'Sprint Followup':return row(P(snap,{lean:17,dip:15,lag:23}),
   P(whip,{lean:14,dip:16,lag:23,extra:'lash',phase:0}),P(pull,{extra:'lash',phase:1}));
 }
}
module.exports={witch};
