'use strict';
const {frame:F,perform,keyframe,blend,ready}=require('./lap-v4-pose.cjs');
const {air}=require('./lap-v4-strikes.cjs');
const {afloat,guard,plumb,low,cut,close,diagonal,pass}=require('./lap-v402-return.cjs');
const {act}=require('./lap-stage.cjs');
const seafarer=require('../data/Lappland/seafarer.json');
const isSea=c=>c.library==='Hornet CrestWeapon Seafarer Anim';
const lean=F([72,38,-2],[46,5,-13],18,18,8,10,5,18);
const taut=F([45,9,-8],[87,53,9],22,16,11,12,5,23,{lag:21});
const other=F([91,62,15],[28,1,-11],18,16,11,12,3,21,{depthNear:.78});
const catchHigh=F([96,51,12],[37,-24,-61],-5,8,5,8,15,9);
const up=F([100,76,16],[12,-19,-85],-9,6,2,7,20,16);
const highRest=F([108,90,21],[73,23,-23],-2,5,3,4,7,4);
const windup=F([89,19,-19],[76,21,9],15,19,-3,8,-7,9,{depthNear:.84,depthFar:.79});
const anchor=F([105,73,18],[99,67,6],-13,9,-6,10,1,-8,{lag:14,depthNear:.8,depthFar:.95});
const curl=air(F([84,38,13],[73,21,-7],18,0,0,0,-4,21),{kneeL:32,kneeR:38,depthNear:.76,depthFar:.8,lag:20});
const thrust=air(F([46,14,3],[28,-3,-12],21,0,0,0,7,25),{kneeR:10,kneeL:39,stepR:-20,stepL:17,roll:12});
const sweep=air(F([48,18,-9],[45,14,-14],22,0,0,0,-6,21),{kneeL:25,kneeR:17,lag:25});
const drag=air(F([75,46,47],[65,31,29],12,0,0,0,-12,19),{kneeL:26,kneeR:30,roll:16});
function spin(a,roll,extra={}){return {...a,roll,...extra}}
function bind(set,c,i){
 const n=c.name,airborne=n.includes('Air'),twirl=n.includes('Twirl'),burst=n.includes('Burst');
 const t=burst?1-i/(c.frames.length-1):Math.min(1,(i+1)/Math.max(2,c.loop));
 const u=twirl?Math.min(1,i/Math.max(1,c.loop-1)):1;
 const wave=Math.sin((i-c.loop)*2*Math.PI/3);
 return act(set,c,i,{q:.25+.06*wave,lean:12*t,head:-14*t+2*wave,
   left:29*t,right:42*t,foreR:52*t,foreL:53*t,drop:15*t,
   kneeL:airborne?15+5*wave:0,kneeR:airborne?21-3*wave:0,stepL:6*t,stepR:-9*t,
   wind:11*t+5*wave+12*Math.sin(u*Math.PI),kind:airborne?'air':'ground',
   angle:twirl&&airborne?360*u:0,face:twirl&&u<.48?1:-1,info:'Seafarer · 缚丝'});
}
function seaPose(set,c,i){
 if(!isSea(c))return;
 const n=c.name,ids=Object.keys(c.sprites),j=ids.indexOf(c.frames[i].id);
 const u=j/Math.max(1,ids.length-1),q=(...poses)=>keyframe(poses,u);
 const alt=n.startsWith('SlashAlt');
 let k;
 if(n.startsWith('Bind'))return bind(set,c,i);
 if(n==='Slash'||n==='SlashAlt')k=alt?q(low,guard,other,diagonal,highRest,close):q(low,windup,cut,taut,pass,close);
 if(n==='Slash Hook'||n==='SlashAlt Hook')k=alt?q(air(other),air(diagonal,{roll:10}),air(guard))
      :q(air(taut),thrust,air(pass),air(guard));
 if(n==='Hook Cancel')k=q(air(guard),spin(curl,-12),spin(curl,-24),spin(curl,-15),air(lean),air(close),afloat);
 if(n==='Slash Tear Antic'||n==='SlashAlt Tear Antic')k=q(air(guard),alt?air(other):air(taut));
 if(n==='Slash Tear'||n==='SlashAlt Tear'){
   // Pull against the line with the whole trunk. Stop the recoil through
   // the elbow before easing the hand back to the outward guard.
   k=alt?q(air(other),spin(curl,-22),air(diagonal),air(highRest),air(close),afloat)
        :q(air(taut),spin(curl,-27),spin(air(anchor),-26),air(guard),air(low),afloat);
 }
 if(n==='UpSlash Hook')k=q(air(up),air(catchHigh),spin(air(catchHigh),-16),spin(air(guard),-28));
 if(n==='UpSlash Tear')k=q(spin(sweep,-99),spin(sweep,-119),spin(curl,-135),spin(curl,-81),spin(air(highRest),-28),afloat);
 if(n==='Downstab Antic')k=q(afloat,air(diagonal),spin(curl,32));
 if(n==='Downstab')k=q(spin(sweep,77),spin(sweep,89),spin(sweep,96));
 if(n==='Downstab Hook')k=q(spin(sweep,85),spin(sweep,65),spin(drag,32));
 if(n==='Downstab Tear')k=q(plumb,drag,spin(curl,-28),air(guard),air(close),afloat);
 if(n==='Dash Attack Antic')k=q(low,windup);
 if(n==='Dash Attack Leap')k=q(air(guard),air(catchHigh),air(diagonal),air(other),thrust);
 if(n==='Dash Attack Slash')k=q(thrust,air(taut),air(pass));
 if(n==='Dash Attack Hook')k=q(air(taut),thrust,air(pass),air(lean),air(guard));
 if(n==='Dash Attack Tear Antic')k=q(air(guard),air(taut),thrust);
 if(n==='Dash Attack Tear')k=q(spin(sweep,-118),spin(sweep,-135),spin(curl,-104),
    spin(curl,-62),spin(air(anchor),-24),air(close),afloat);
 if(n==='Needle Art Antic')k=q(low,guard,windup);
 if(n==='Needle Art Attack')k=q(air(guard),thrust,spin(thrust,14),spin(thrust,18),spin(thrust,11),afloat);
 // UpSlash and Wall Slash use the existing Dagger and Knight slots.
 if(!k)throw Error('Unhandled Seafarer sprite '+n+' '+j);
 const pose=perform(set,{...k,q:.065+u*.075,expression:/Tear$/.test(n)&&u<.5?'focus':undefined},'Seafarer · '+n);
 return {...pose,hands:k};
}
module.exports={isSea,seafarer,seaPose};
