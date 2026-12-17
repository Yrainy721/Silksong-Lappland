'use strict';
const old=require('./lap-v501.cjs');
const {slots}=require('./lap-v403-motion.cjs');
const {primary}=require('./lap-v5-aerial.cjs');
const {lift,project,between}=require('./lap-v5-flight.cjs');
const {coast,drift}=require('./lap-v501-motion.cjs');
const {first,spriteKey,groupOf}=old;
// The sprint FSM cancels Shuttlecock as soon as the ascent ends. The player
// can release jump early, so every cel must meet BOTH downward entries.
// Keep a bent lead knee, the free leg stretching out behind, and both blades
// trailing. The head, tips of the coat and the feet move on offset cycles.
function rise(t){
 const phase=t*2*Math.PI,s=Math.sin(phase),c=Math.cos(phase),lag=Math.sin(phase-.65);
 return lift([140+2*s,151+3*s,166+2*lag],[144-1.8*c,165+1.8*s,175+2*c],
   28+2*c,17+3*s,11-1.5*s,23+2.5*lag,
   [30+4*c,10+5*c,111-5*s,-53-3*s,18+5*lag,149-5*c],6+3*lag,
   {lag:20+4*lag,tail:-10-3*s,ears:3+3*lag,depthNear:.85,depthFar:.97,y:3+1.6*c});
}
const takeoff=lift([133,145,162],[143,146,164],25,8,6,19,
 [24,46,99,-39,32,130],12,{lag:16,tail:-7,ears:1,depthNear:.84,depthFar:.96,y:7});
function leap(c,i){
 if(!primary(c))return;
 const {j,n,count}=slots(c,i);
 if(n==='Shuttlecock Antic')return between(takeoff,rise(0),j?.61:.12);
 if(n==='Shuttlecock')return rise(j/count);
 if(n==='Sprint Air'){
   // Air Dash can enter here too. The shortened path already blends
   // into the same three-cel loop.
   return between(coast(c,i),drift(-.48),[.32,.18,.08,0,0][j]);
 }
}
function variants(set,clip,index){
 const [c,i]=first.get(spriteKey(clip,clip.frames[index]));
 if(!/^(?:Shuttlecock(?: Antic)?|Sprint Air)$/.test(c.name)||!primary(c))return {};
 const k=leap(c,i);
 return {normal:project(set,k,c.name),group:groupOf(c),change:c.name==='Sprint Air'?'apex':'rise'};
}
module.exports={...old,leap,rise,variants};
