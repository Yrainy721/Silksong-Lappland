'use strict';
const assert=require('node:assert/strict');
const prior=require('./lap-v506.cjs');
const lace=require('../data/Lappland/lace057.json');
const {pose,bounds}=require('./lappland.cjs');
const {frame:F,stage,body,blend}=require('./lap-v4-pose.cjs');
const {project,lift}=require('./lap-v5-flight.cjs');
const {move}=require('./lap-v402-layer.cjs');
const {render}=require('./render.cjs');
const {spriteKey}=prior;
const lifted=lace.clips.find(c=>c.name==='Hornet Lift Lace');
const data={...prior.data,clips:[...prior.data.clips,lifted]};
const first=new Map(prior.first);
for(const [i,f]of lifted.frames.entries()){
 const key=spriteKey(lifted,f);if(!first.has(key))first.set(key,[lifted,i]);
}
assert.equal(first.size-prior.first.size,19);
assert.equal(lace.gameVersion,data.gameVersion);
const grabKeys=[...new Set(lace.grab.keys.map(([,k])=>k).filter(Boolean))].sort();
const grabCanvas={w:lace.grab.width,h:lace.grab.height,px:lace.grab.width/2,py:lace.grab.height/2,mirror:1};
const turn=Math.PI*2;
const unarmed=a=>({...a,list:a.list.filter(p=>!/Weapon/i.test(p.name))});
function center(list,re){
 const [l,t,r,b]=bounds(list.filter(p=>re.test(p.name)));
 assert(Number.isFinite(l+r+t+b),re.toString());return [(l+r)/2,(t+b)/2];
}
// The game supplies the hit shakes, scale, rotation, material tint and release.
// Pose the restrained body around the chest so the two ends of the hold stay
// coherent with the crossing threads even when the knees snap inward.
function caught(set,j){
 const hit=j===9?1:j===10?.56:j===0?-.54:0;
 const phase=turn*((j>=5?j-5:j-2)/4),s=Math.sin(phase),v=Math.cos(phase);
 const k=lift([126+10*hit,160+12*hit,0],[58+19*hit,8-11*hit,0],
     2+14*hit,-10-8*hit,49-15*hit+1.1*s,18+6*hit+s,
     [24+7*hit,28-9*hit,95,-32-5*hit,39-9*hit,139],13+4*v,
     {lag:16+4*s,ears:-7-5*hit,tail:5*v,expression:'focus'});
 const a=unarmed(project(set,k,'黑线 · 束缚受击'));
 const [x,y]=center(a.list,/^F_Chest$/);
 move(a.list,6-x,5-y);
 return a;
}
function grab(set,key){
 const i=grabKeys.indexOf(key);assert(i>=0,key);
 const a=caught(set,i+5);
 // This part of the original attack is a monochrome cutout. The renderer
 // animates its opacity and tint. Change RGB only and retain antialiasing.
 return {...a,geometry:grabCanvas,silhouette:true,key};
}
function silhouette(a){
 const cv=render(a.list,a.rig,a.rig.tex,a.geometry);
 const ctx=cv.getContext('2d');ctx.globalCompositeOperation='source-in';ctx.fillStyle='#fff';
 ctx.fillRect(0,0,cv.width,cv.height);
 ctx.globalCompositeOperation='source-over';return cv;
}
// In this cut the foreground lies to screen right. Work in presentation
// coordinates here; the normal tk2d exporter mirrors the mesh at the end.
const key=(near,far,lean,dip,shift,spread,look,wind,more={})=>
 F([...near,0],[...far,0],lean,dip,shift,spread,look,wind,{lag:wind*.82,q:.055,...more});
const standing=key([109,95],[96,80],2,0,0,0,-5,2);
const reach=key([75,55],[49,39],18,26,0,6,-10,6,{lag:2});
const scoop=key([62,34],[48,23],34,42,-4,12,-9,9,{lag:6,stepL:5,stepR:-5});
const touch=key([55,32],[43,23],41,48,-6,15,-6,6,{lag:10,stepL:6,stepR:-6});
const fold=key([64,22],[48,12],39,46,-6,14,-6,8,{lag:6,stepL:5,stepR:-5});
const rise=key([67,13],[39,6],23,28,-1,10,-8,9,{lag:4});
const carry=key([73,1],[44,15],5,4,2,5,-5,5,{lag:8});
const brace=key([66,-4],[32,8],9,11,2,6,-9,7,{lag:4});
const compress=key([63,-1],[29,3],18,28,2,9,-7,11,{lag:6});
const coil=key([43,24],[24,-13],26,40,7,11,2,15,{lag:11});
const ready=key([42,28],[28,-27],28,40,9,11,7,21,{lag:21,expression:'focus'});
const release=key([20,-11],[-72,-94],-5,3,6,5,25,18,{lag:22,expression:'focus'});
const extend=key([26,-16],[-64,-82],2,9,4,6,23,19,{lag:16,expression:'focus'});
const sweep=key([33,-11],[-42,-68],12,18,1,8,16,20,{lag:17});
const recover=key([49,2],[2,-33],25,37,-3,11,6,21,{lag:23});
const prelaunch=key([54,1],[32,6],24,36,-3,11,8,23,{lag:23});
const pushed=key([55,1],[35,7],31,44,-4,13,4,23,{lag:21});
const deep=key([50,7],[36,9],42,51,-6,15,-2,20,{lag:14,expression:'focus'});
function ripple(k,phase,w=1){
 const s=Math.sin(phase),v=Math.cos(phase);
 return {...k,wind:k.wind+w*2.5*s,lag:k.lag+w*3*v,ears:w*(s-1)*2,tail:3*v*w};
}
const mix=(a,b,v)=>blend(a,b,v);
function hold(n,back=false){
 const t=n*turn/6;
 return {...ripple(carry,t),look:back?15:carry.look,turn:back?-1:1};
}
function getKey(n,i){
 switch(n){
 case 'Hornet Lift Lace':
   if(i>=15)return hold(i-15);
   return [standing,mix(standing,reach,.46),reach,mix(reach,scoop,.55),scoop,
    mix(scoop,touch,.67),touch,touch,touch,fold,{...fold,lag:8,look:-5},mix(fold,rise,.17),
    mix(fold,rise,.47),rise,mix(rise,carry,.67)][i];
 case 'Hornet Look Back':
 case 'Hornet Look Return':{
   const back=n.endsWith('Back');
   if(i>=2)return hold(i-2,back);
   const f=back?i:1-i;
   return {...ripple(carry,(f+1)*turn/6),look:f?9:-2,turn:f?-.87:.9,expression:'focus'};
 }
 case 'Hornet Superjump Charge':
   if(i<3)return [brace,compress,coil][i];
   return ripple(ready,(i-3)*turn/3,1.2);
 case 'Hornet Superjump Cancel':
   if(i<2)return [compress,brace][i];
   return hold(i-2);
 case 'Hornet Superjump Throw':
   if(i<5)return [release,extend,sweep,recover,mix(recover,prelaunch,.68)][i];
   return ripple(prelaunch,(i-5)*turn/4,1.5);
 case 'Hornet Superjump':
   if(i<3)return [mix(prelaunch,pushed,.53),pushed,deep][i];
   break;
 default:throw Error(n);
 }
}
function soar(set,j){
 const p=j*turn/3,s=Math.sin(p),c=Math.cos(p);
 const k=lift([40,-17,0],[17,-32,0],-2,22,-3,-9+2*s,
    [12+2*c,53,91,-14,55-2*c,105+5*s],-21+3*c,
    {wind:-10+2*s,lag:-17-2*c,ears:-6,tail:-4*c,expression:'focus'});
 const a=unarmed(project(set,k,'携行 · 破空'));
 const [x,y]=center(a.list,/^F_Chest$/);move(a.list,-12-x,13-y);
 return a;
}
function scene(set,n,i){
 const k=getKey(n,i);
 let a;
 if(k){
   const sk=pose(set.front,'Idle',k.q,z=>{
     body(z,k);
     if(set.id==='boc'&&k.dip>18){
       // Fold the long front panel away from the knee on the way down.
       const t=Math.min(1,(k.dip-18)/29);
       z.findBone('F_Coat_d').rotation+=33*t;
       z.findBone('F_Coat_d2').rotation+=18*t;
       z.findBone('F_Coat_g').rotation-=26*t;
       z.findBone('F_Coat_g3').rotation+=23*t;
     }
     z.findBone('F_Head').scaleY*=k.turn??1;
     z.findBone('F_Tail').rotation+=k.tail||0;
     for(const side of ['L','R'])z.findBone('F_'+side+'_Ear').rotation+=(side==='L'?1:-1)*(k.ears||0);
   });
   a=unarmed(stage(sk,set,k,'携行 · '+n));
   // Only the head changes side. The ends of the long locks lag behind the
   // turn and continue to fall on the back, instead of flipping in one tick.
   if(k.turn<0){
     const other=scene(set,'Hornet Lift Lace',15+Math.max(0,i-2)%6);
     const hair=/^F_(?:B_Hair|Hair_h|Hair_g)$/;
     for(const part of a.list.filter(p=>hair.test(p.name))){
        const ref=other.list.find(p=>p.name===part.name);
        part.xy=ref.xy.map((v,j)=>v+(j%2?0:18));
     }
   }
   move(a.list,-18,0);
 }else a=soar(set,i-3);
 return a;
}
function front(set,list){
 const names=set.id==='base'?/^F_R_(Arm|Shoulder|Hand)$/:/^F_L_(Arm|Forearm_a|Forearm_b|Hand)$/;
 return list.filter(p=>names.test(p.name));
}
function overlay(set,a){
 const g={w:256,h:320,px:128,py:160,mirror:-1};
 const list=front(set,a.list);
 assert(list.length>=3);
 return render(list,a.rig,a.rig.tex,g);
}
function variants(set,c,i){
 if(c.library==='Knight'&&/^(TurnToChallengeStrong|Challenge Strong|ChallengeStrongToIdle)$/.test(c.name)&&
    (c.name==='ChallengeStrongToIdle'?i<3:i>0)){
    const normal=require('./lap-v507-grip.cjs').correct(set,c,i,prior.challenge(set,c,i));
    return {normal,change:'grip',group:'lace'};
 }
 if(c.library!=='Lost Lace Anim'||c.name==='Hornet Entry Fall')return {};
 const catchOnly=c.name==='Hornet Catch';
 const a=catchOnly?caught(set,i):scene(set,c.name,i);
 // Geometry and the camera use the game's local, unmirrored screen axes.
 move(a.list,0,0,-1);
 const over=!catchOnly&&(c.name!=='Hornet Lift Lace'||i>=9);
 const name=c.frames[i].sprite;
 return {normal:a,change:catchOnly?'catch':c.name==='Hornet Lift Lace'?'lift':c.name.includes('Look')?'look':'superjump',
  over:over?name:null,group:'lace'};
}
function poseFor(set,c,i){return variants(set,c,i).normal||prior.poseFor(set,c,i)}
module.exports={...prior,lace,data,first,grabKeys,grabCanvas,grab,silhouette,poseFor,variants,scene,front,overlay,center,getKey};
