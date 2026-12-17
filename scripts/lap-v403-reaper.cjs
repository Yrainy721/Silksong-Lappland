'use strict';
const {F,P,leap,rest,gather,cross,sweep,thrust,counter,arc,up,over,jump,tuck,dive,recoil}=require('./lap-v403-motion.cjs');
// Reaper. Long diagonal paths; momentum passes from the leading arm
// through the hips and out the trailing sleeve before the grip returns.
const draw=F([113,92,16],[65,19,-37],-9,11,-6,9,9,-9,{depthNear:.87,lag:2,expression:'focus',ears:3});
const arch=F([96,54,-16],[31,-25,-68],-11,7,-4,10,13,-5,{depthNear:.8,reachL:4,lag:-9});
const split=F([58,18,6],[16,-14,-34],10,11,10,12,6,21,{depthNear:.86,reachL:6,lag:4});
const drive=F([41,7,1],[40,2,-14],20,19,13,13,4,26,{reachR:5,kneeR:4,footR:-11,lag:12,expression:'smile'});
const low=F([60,41,12],[59,13,-6],22,22,7,13,4,16,{reachR:3,depthNear:.93,lag:27});
const scoop=F([105,88,13],[78,48,7],14,17,-4,9,-4,3,{depthNear:.73,depthFar:.8,lag:13});
const release=F([104,83,13],[93,66,5],6,8,2,5,2,7,{lag:16});
const swing=F([104,62,17],[25,-10,-27],9,12,10,11,4,18,{depthNear:.79,lag:12,reachL:6});
const deep=F([104,85,15],[92,53,5],24,26,5,12,2,21,{depthNear:.76,lag:26,stepL:3});
const vault=leap(P(up,{reachL:6,wind:24,lag:25}),-11,12,37,{stepL:14,stepR:-21});
const fold=leap(arch,-14,31,22,{look:-7,depthFar:.78,wind:12,lag:18});
const drop=leap(split,25,33,21,{near:[58,40,26],far:[31,6,9],look:-10,wind:19});
const bottom=leap(dive,21,29,22,{near:[56,58,63],far:[39,44,53],reachR:5,look:-9,lag:20});
const lift=leap(recoil,15,34,28,{near:[92,63,43],far:[61,22,11],lag:23,gust:-4});
function reaper({n,row}){
 switch(n){
 case 'Slash':return row(draw,arch,split,P(sweep,{lag:23,lean:17,reachR:4}),low,release);
 case 'SlashAlt':return row(scoop,P(low,{wind:5,lag:5}),drive,swing,arc,over,rest);
 // The last three slots are also the base crest's uppercut ending.
 case 'UpSlash':return row(scoop,P(sweep,{far:[58,15,2]}),swing,P(arc,{far:[31,-15,-58]}),up,arc,over);
 case 'Slash_Charged':return row(draw,P(arch,{raiseL:5,ears:5}),split,drive,low,
   P(swing,{lean:15,look:6,lag:27}),P(arc,{far:[36,-4,-34],lag:19}),release);
 case 'Dash Attack Antic':return row(P(deep,{wind:24,expression:'focus'}));
 case 'Dash Attack':return row(P(swing,{lean:21,dip:21}),drive,P(low,{reachR:6,lag:28}),P(sweep,{lag:23}));
 case 'Dash Attack Recover':return row(gather);
 case 'Dash Upper Antic':return row(P(deep,{lean:20,dip:21}),P(deep,{far:[69,45,7],look:6,lag:21}));
 case 'Dash Upper':return row(leap(low,4,19,12),leap(drive,-1,26,16),leap(swing,-7,24,27),
   leap(arc,-9,17,33,{far:[21,-19,-58],wind:23}),vault,leap(arc,-8,19,33,{wind:19,lag:25}));
 case 'Dash Upper Recovery':return row(leap(arc,-7,20,32),leap(over,-5,25,29),leap(gather,-3,22,26),P(jump,{wind:17,tail:-5}),jump);
 case 'v3 Down Slash Antic':return row(P(jump,{look:-10}),leap(draw,-9,24,23,{look:-8}),fold);
 case 'v3 Down Slash':return row(leap(split,-7,28,24,{look:-9}),drop,
   leap(dive,27,28,19,{near:[55,48,39],far:[41,23,33],reachR:4}),bottom,
   P(bottom,{roll:29,near:[64,68,72],far:[62,52,55],kneeR:27,wind:24,lag:26}),
   lift,leap(tuck,9,29,33,{wind:16,tail:-6}),jump);
 case 'DownSpike Antic Old':return row(jump,leap(draw,-7,22,27),fold,drop);
 case 'DownSpike Old':return row(P(drop,{roll:31}),bottom,P(dive,{roll:20,lean:15}),P(dive,{roll:17,lag:22}));
 case 'DownSpike Antic':return row(P(jump,{look:-10}),leap(cross,-10,27,24),P(fold,{roll:-5}));
 case 'DownSpike':return row(leap(swing,6,28,18),drop,bottom,P(dive,{roll:23,depthFar:.83}),lift,tuck,jump);
 case 'Downspike Recovery':return row(P(recoil,{lag:25}),P(tuck,{roll:6}),jump);
 }
}
module.exports={reaper};
