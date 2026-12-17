'use strict';
const {F,P,leap,rest,gather,cross,sweep,thrust,counter,arc,over,jump,tuck,dive,recoil}=require('./lap-v403-motion.cjs');
// These are also entry and exit poses used by other crests. Slash and
// SlashAlt retain their short, forward recoveries from 0.4.2.
const wind=F([107,88,15],[64,30,-17],13,14,0,8,0,12,{lag:16,depthNear:.86});
const low=F([96,59,11],[76,21,-8],21,21,4,10,3,20,{lag:23,depthNear:.74,depthFar:.94});
const lunge=F([44,11,3],[25,0,-10],19,16,13,12,4,23,{reachL:5,reachR:5,kneeR:3,footR:-7,lag:15});
const plunge=leap(dive,16,19,26,{near:[51,42,46],far:[35,22,31],stepR:-15,stepL:12,wind:19,reachR:5});
const stable=leap(dive,19,17,28,{near:[60,55,53],far:[39,34,49],stepR:-15,stepL:12,wind:22,reachR:6,reachL:4});
const wall=(a,near,r,z)=>leap(a,r,22,z,{wall:true,face:-1,freeLeft:true,far:[166,192,177],
 stepR:-42,footR:-34,near,wind:10,lag:16});
const supported=new Set(['Dash Attack Antic','Dash Attack Antic Long','Dash Attack Antic Short','Dash Attack','Dash Attack Recover',
 'DownSpike Antic','DownSpike','Downspike Recovery','Wall Slash','Slash_Charged']);
function shared({n,row}){
 switch(n){
 case 'Dash Attack Antic':return row(wind,P(wind,{lean:17,dip:17}),P(low,{lag:16}),P(low,{lean:20,dip:19,lag:20}));
 case 'Dash Attack Antic Long':return row(wind,P(wind,{lean:17,dip:17}),low);
 case 'Dash Attack Antic Short':return row(low);
 case 'Dash Attack':return row(P(counter,{lean:17,dip:17,lag:17}),lunge,P(sweep,{reachR:5,lag:25}));
 case 'Dash Attack Recover':return row(gather,rest);
 case 'DownSpike Antic':return row(P(jump,{look:-10}),leap(cross,-7,26,27,{look:-12}),leap(wind,5,24,23,{look:-9}));
 case 'DownSpike':return row(leap(lunge,19,22,20,{near:[46,20,22],far:[28,18,18],look:-11}),plunge,
    stable,P(stable,{roll:18,lag:25,wind:20,tail:-6,kneeL:19,kneeR:26}));
 case 'Downspike Recovery':return row(P(plunge,{roll:17}),P(recoil,{roll:11,wind:20,lag:24}),P(tuck,{roll:6}),jump);
 case 'Wall Slash':return row(wall(cross,[96,48,0],-7,24),wall(wind,[74,28,-6],-6,27),
   wall(thrust,[42,11,-4],-4,30),wall(sweep,[51,26,11],-5,28),wall(gather,[78,49,12],-7,27),
   wall(rest,[96,72,17],-8,25),wall(rest,[104,82,20],-8,24));
 case 'Slash_Charged':return row(P(cross,{expression:'focus'}),P(arc,{far:[38,-18,-50],wind:15}),
   P(thrust,{reachR:6}),sweep,counter,P(arc,{look:11,lag:19}),over,gather,rest);
 }
}
module.exports={shared,supported};
