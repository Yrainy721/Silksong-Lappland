'use strict';
const old=require('./lap-v503.cjs');
const release=require('./lap-v501.cjs');
const {slots}=require('./lap-v403-motion.cjs');
const {project,between,cresting,open,coil,falling}=require('./lap-v5-flight.cjs');
const {fx}=require('./lap-v5-fx.cjs');
const {primary}=require('./lap-v5-aerial.cjs');
// Only wind-driven parts may cycle: three source cels at 22 or 16 fps
// would make a change to the body pulse ~7 or ~5 times each second.
function flutter(k,j,gain){
 return {...k,stream:k.stream+[0,.58,-.38][j]*gain,lag:k.lag+[.22,-.23,0][j]*gain,
   tail:(k.tail||0)+[-.17,.12,.05][j]*gain};
}
function unfurl(j,gain=1){
 // Spread the turn of the near wrist across the last part of the flip.
 // Ease out both the angle and the extension before the repeating slots.
 if(j===7)return {...between(coil,cresting,.55),roll:291,near:[129,124,-85],depthNear:.73,center:[0,0],stream:4};
 if(j===8)return {...between(coil,cresting,.90),roll:332,near:[147,160,-135],depthNear:.78,center:[0,0],stream:15};
 if(j===9)return {...between(cresting,open,.55),roll:-8,stream:22};
 // Slots 10 11 12 play twice. Slot 13 is the unique final sprite.
 if(j===13)return between(cresting,open,.93);
 return flutter(between(cresting,open,.86),j-10,gain);
}
const steady={...falling,depthFar:.97,near:[132,141,220],far:[43,20,26],legs:[14,50,94,-39,19,138],tail:-3,stream:39};
function descent(j,count,gain=1){
 if(j>=count)return flutter(steady,j-count,gain);
 // The controller can enter on Airborne 7 or Fall 0. Keep the common entry
 // and progressively relax the wrists as the legs extend into the wind.
 if(j===0)return open;
 const t=(count===5?[0,.21,.47,.73,.92]:[0,.26,.58,.87])[j];
 const k=between(open,steady,t);
 const sway=Math.sin(t*Math.PI);
 k.roll+=sway*1.3;k.look-=sway*2;
 k.near[2]+=sway*3;
 // Turn the far blade slightly into depth as the wrist drops. This also
 // keeps the full blade inside the existing sprint-release mesh.
 k.depthFar=count===5?[1,.975,.944,.957,.968][j]:[1,.974,.954,.964][j];
 if(count===5&&j===1)k.depthNear-=.02;
 return k;
}
function variants(set,c,i){
 if(!primary(c))return {};
 // Longer locks on the default rig amplify the same stream rotation.
 const gain=set.id==='base'?.35:1;
 let k,change;
 if(c.name==='Double Jump'&&i>=7){
   k=unfurl(slots(c,i).j,gain); change='doubleJump';
 }else if((c.name==='Airborne'&&i>7)||(c.name==='Fall'&&i>0)){
   const start=c.name==='Fall'?0:7;
   k=descent(i-start,c.loop-start,gain); change='descent';
 }else return {};
 const normal=old.neutral(fx(set,c,i,project(set,k,c.name)));
 const a={group:old.groupOf(c),normal,change};
 if(old.phases(c,i).length){
   const previous=release.variants(set,c,i);
   normal.geometry=previous.normal.geometry;
 }
 return a;
}
module.exports={...old,variants,unfurl,descent};
