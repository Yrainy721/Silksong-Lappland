'use strict';
const {act,timing,clamp}=require('./lap-stage.cjs');
const {bounds}=require('./lappland.cjs');
const {musicPose,isMusic,lyre}=require('./lap-music.cjs');
const radians=Math.PI/180;
function center(part){
 const [l,b,r,t]=bounds([part]);
 return [(l+r)*.5,(b+t)*.5];
}
// In the Elegant Omen rig the L attachment names belong to the R arm,
// and both embroidered cuff layers are bound to the elbow bone. Use
// the actual active slots so the entire visible arm stays on one side.
function handLayers(sk,list,prop){
 const bones=new Map();
 for(const slot of sk.drawOrder)if(slot.attachment)bones.set(slot.attachment.name,slot.bone.data.name);
 const rear=[],front=[];
 for(const a of list){
   const k=bones.get(a.name);
   if(k==='F_L_Hand'||k==='F_R_Hand'||k==='F_R_Shoulder'||k==='F_R_Arm')front.push(a);
   else rear.push(a);
 }
 list.splice(0,list.length,...rear,prop,...front);
}
function elegantMusic(set,c,i,grip){
 if(set.id!=='boc')return musicPose(set,c,i);
 const {t,p,w,phase,box}=timing(c,i),n=c.name;
 const pitch=n.includes('High')?1:n.includes('Low')?-1:0;
 const chair=n.includes('Sit'),wind=/Wind/.test(n+c.library),scene=c.library==='Silk Boss Anim';
 // The long ending holds a single sprite ten times, and the prompted
 // transition already starts with the lyre in hand. Work from distinct
 // frames so neither motion leaves an instrument on the wrong side of a cut.
 const deep=n==='Needolin Deep End',prompt=n==='Needolin Prompted Play Start';
 const entering=/ Start$/.test(n)&&c.frames.length>1;
 const ending=/End$/.test(n)&&c.frames.length>1;
 const j=Object.keys(c.sprites).indexOf(c.frames[i].id);
 const bow=deep?[0,.10,.18,.25,.28,.33,.44,.60,.83,1][j]:0;
 const a=deep?clamp(1.15-1.8*bow):prompt?.93+.07*t:n==='Needolin End'?.49:
   entering?clamp(t*1.32):ending?clamp(1.17-t*1.23):n.includes('Fail')?1-.48*t:1;
 const stroke=Math.cos(p*2),sweep=Math.sin(p*2);
 const resting=n==='Needolin Prompted Idle';
 const strum=clamp((a-.3)*1.5)*(resting?.12:prompt?.12+.88*t:1);
 const angle=(14+2*sweep-4*pitch+26*(1-a))*radians;
 const lift=4*strum;
 const option={
   anim:chair?'Sit':'Relax',kind:scene?'scene':chair?'chair':'ground',q:phase,
   center:scene?box:null,face:n.includes('Turn')&&t<.5?-1:1,
   lean:lift+bow*57,head:a*(-8+pitch*10)+3*w-20*bow,wind:wind?22:5+bow*9,
   drop:bow*34,kneeR:4*bow,footR:-33*bow,stepL:bow*12,stepR:-17*bow,
   left:15*a+1.6*w,foreL:30*a+pitch*5,
   right:43*a+10*sweep*strum,foreR:52*a+(8*stroke+2*pitch-17*sweep)*strum,
   info:(chair?'坐姿':'站姿')+'演奏 · 前臂与手套前置',
   decorate(sk,list){
     if(a<.12)return;
     const support=list.find(o=>o.name==='F_R_Hand_a');
     const [x,y]=center(support),co=Math.cos(angle),si=Math.sin(angle),xy=[];
     const scale=.74;
     // Hold the curved right rail in the far palm and pluck with the
     // other hand. Do not attach the lyre to the moving plucking wrist.
     for(const [u,v]of [[0,0],[0,96],[88,96],[88,0]]){
       const dx=(u-70)*scale,dy=(v-46)*scale;
       xy.push(x+dx*co-dy*si,y+dx*si+dy*co);
     }
     const note=strum<.4?-1:Math.round(2+1.8*Math.sin(p*2+.35));
     const prop={name:'Lyre',tri:[0,1,2,2,3,0],xy,uv:[0,0,0,192,176,192,176,0],rgba:[1,1,1,1],
       region:{x:0,y:0,width:176,height:192,rotate:false},texture:lyre(set.id,note)};
     if(grip)grip(sk,list,prop);
     else handLayers(sk,list,prop);
   }
 };
 return act(set,c,i,option);
}
module.exports={elegantMusic,isMusic,handLayers};
