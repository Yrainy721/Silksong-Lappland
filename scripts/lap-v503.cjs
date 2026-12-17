'use strict';
const old=require('./lap-v502.cjs');
const {project,between,cresting,open}=require('./lap-v5-flight.cjs');
const {slots}=require('./lap-v403-motion.cjs');
const {fx}=require('./lap-v5-fx.cjs');
// Double Jump 10..12 and 13..15 reuse the same three sprites.
// Keep the arms high through that loop. Airborne 7 then opens into freefall.
function recover(j){
 if(j===8)return {...cresting,roll:-21,center:[0,0],stream:16};
 if(j===9)return {...between(cresting,open,.38),roll:-8,stream:21};
 if(j===13)return between(cresting,open,.94);
 const k=between(cresting,open,[.74,.85,.81][j-10]);
 return {...k,stream:[24,26,25][j-10],ears:[-2,-4,-3][j-10],tail:[-8,-11,-12][j-10]};
}
function variants(set,c,i){
 if(c.name!=='Double Jump'||i<8)return {};
 const {j}=slots(c,i);
 return {group:old.groupOf(c),change:'doubleJump',normal:old.neutral(fx(set,c,i,project(set,recover(j),c.name)))};
}
module.exports={...old,variants};
