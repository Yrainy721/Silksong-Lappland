'use strict';
const {pose,bounds}=require('./lappland.cjs');
const {frame:F,body,stage,blend,clamp,ease}=require('./lap-v4-pose.cjs');
const {move}=require('./lap-v402-layer.cjs');
const {flourish}=require('./lap-v403-flourish.cjs');
const {slots}=require('./lap-v403-motion.cjs');
const {crest,poseFor:previous}=require('./lap-v403.cjs');
const pi=Math.PI,tau=pi*2,rad=pi/180;
const mix=(a,b,t)=>a+(b-a)*t;
const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
// Ankles in the frame of the hip, toe angles in projected screen space.
// The near and far foot targets have different parent chains on the two rigs.
function target(b,x,y){
 const m=b.parent.matrix,dx=x-m.tx,dy=y-m.ty,det=m.a*m.d-m.b*m.c;
 b.x=(dx*m.d-dy*m.c)/det;b.y=(dy*m.a-dx*m.b)/det;b.updateWorldTransform();
}
function legs(sk,pair){
 const hip=sk.findBone('F_Hip'),goals=[];
 for(const [i,s]of ['L','R'].entries()){
  const ankle=sk.findBone('Ik_F_'+s+'_Leg'),toe=sk.findBone('Ik_F_'+s+'_Foot');
  const thigh=sk.findBone('F_'+s+'_Leg'),shin=sk.findBone('F_'+s+'_Calf');
  const dx=hip.worldX+pair[i*3]-thigh.worldX,dy=hip.worldY+pair[i*3+1]-thigh.worldY;
  const dist=Math.hypot(dx,dy),limit=thigh.data.length+shin.data.length-1.2;
  const reach=clamp(dist,14,limit)/Math.max(.01,dist),theta=pair[i*3+2]*rad;
  const x=thigh.worldX+dx*reach,y=thigh.worldY+dy*reach;
  target(toe,x+14*Math.cos(theta),y+14*Math.sin(theta));
  target(ankle,x,y);goals.push([x,y]);
 }
 sk.updateWorldTransform();
 return goals;
}
function project(set,k,info){
 const rig=set.front;
 const sk=pose(rig,'Idle',k.q??.055,z=>{
   body(z,k);
   const off=(n,v)=>{const b=z.findBone('F_'+n);if(b)b.rotation+=v};
   for(const s of ['L','R']){
      const b=z.findBone('F_'+s+'_Arm');
      b.x+=k['raise'+s]||0;b.y-=k['reach'+s]||0;
      off(s+'_Ear',(s==='L'?1:-1)*(k.ears||0));
   }
   off('Tail',k.tail||0);
   const w=k.stream||0;
   for(const [n,v]of Object.entries({B_Hair:-.84,Hair_h:-.68,Hair_h2:-.42,Hair_h3:-.28,Coat_f:-.58,Coat_g:-.57,
    Coat_b:-.35,Coat_b2:-.32,R_Coat:-.73,L_Coat:-.29,Streamer:-.66,Tail:-.61}))off(n,w*v);
 });
 const goals=legs(sk,k.legs);
 const a=stage(sk,set,k,info);
 const errors=goals.map(([x,y],i)=>{const b=sk.findBone(i?'F_R_Foot':'F_L_Foot');return Math.hypot(b.worldX-x,b.worldY-y)});
 if(k.center){
   const core=a.list.filter(p=>/^F_(Head|Hip|Waist|Chest|[LR]_(Leg|Calf|Foot))/.test(p.name));
   const [l,t,r,b]=bounds(core);
   move(a.list,k.center[0]-(l+r)/2,k.center[1]-(t+b)/2);
 }
 return flourish(set,{...a,hands:k,group:'flight',extra:k.extra,errors});
}
function lift(near,far,lean,look,roll,wind,legs,stream,rest={}){
 return F(near,far,lean,0,0,0,look,wind,{air:true,legs,roll,stream,lag:wind*.9,...rest});
}
function between(a,b,t){const k=blend(a,b,t);k.legs=lerp(a.legs,b.legs,t);return k}
function at(t,...keys){
 for(let j=1;j<keys.length;j++){
  const [u,a]=keys[j-1],[v,b]=keys[j];
  if(t<=v)return between(a,b,clamp((t-u)/(v-u)));
 }
 return keys.at(-1)[1];
}
const push=lift([119,122,28],[75,56,8],16,13,2,11,[21,41,92,-32,49,116],2,{lag:3,depthNear:.83});
const climb=lift([143,159,39],[28,-8,-52],13,23,-12,17,[35,7,106,-40,39,127],-3,{depthNear:.48,lag:10,ears:6});
const sail=lift([159,168,152],[27,-12,-36],8,12,-12,25,[40,1,89,-48,27,131],9,{depthNear:.89,lag:15,reachL:4});
const cresting=lift([157,183,184],[3,-23,-26],-2,4,-6,26,[34,7,100,-53,14,133],17,{lag:27,tail:-6,raiseL:3});
const open=lift([149,181,201],[5,-8,-8],-7,-11,2,25,[20,25,104,-53,9,141],27,{lag:32,tail:-11,ears:-4});
const catchWind=lift([138,158,218],[21,13,12],-9,-16,9,24,[14,45,97,-48,9,146],34,{lag:29,ears:-6});
const falling=lift([131,138,221],[42,19,24],-6,-12,8,19,[15,49,93,-39,19,136],40,{lag:24,ears:-6,depthNear:.86});
const streak=lift([159,189,187],[148,155,169],34,22,23,27,[2,25,125,-60,6,150],8,{lag:33,tail:-20,depthFar:.92});
const vault=lift([159,174,176],[15,-12,-38],17,15,5,31,[48,1,75,-57,19,139],19,{lag:29,tail:-9,reachL:4});
const coil=lift([73,28,-25],[58,17,-14],23,-14,0,14,[19,4,124,-24,12,133],-3,{lag:10,depthNear:.52,depthFar:.57});
function float(t){
 const s=Math.sin(t),v=Math.cos(t);
 return {...falling,legs:[14+2*s,49+2*v,94+4*s,-40+3*v,19+3*s,135+5*v],
  roll:8+1.4*s,wind:19+3*v,stream:39+3*s,tail:3*v-4,lag:24+4*s,look:-12+2*v,
  near:[132+3*s,139+3*v,220+4*s],far:[42+2*v,20+4*s,24+4*v]};
}
// HeroAnimationController enters Airborne at 0 on jump, 7 on a ledge drop
// and 9 after air recovery. Keep 7 and 9 as usable entry silhouettes.
function arc(j,loop){
 if(j>=loop)return float((j-loop)*tau/3);
 return at(j,[0,push],[1,between(push,climb,.68)],[2,climb],[4,sail],[6,cresting],[7,open],[9,catchWind],[loop,float(0)]);
}
function somersault(t,angle,depth=1){
 const q=clamp(depth);
 const k=between(t<.5?sail:open,coil,q);
 return {...k,roll:angle,center:[0,0],stream:7+12*Math.sin(t*tau),lag:14+5*Math.cos(t*tau),expression:q>.91?'focus':undefined};
}
function double(j){
 if(j>=10)return float((j-10)*tau/3);
 const angles=[2,-5,13,47,98,165,232,292,335,360];
 const k=at(j,[0,open],[1,climb],[3,coil],[6,coil],[8,cresting],[9,catchWind]);
 return {...k,roll:angles[j],center:[0,0],stream:k.stream+6*Math.sin(j*.8),expression:j>2&&j<7?'focus':undefined};
}
function travel(c,i){
 const {n:raw,j,count:m,u}=slots(c,i),n=raw.replace(/^Copy of /,''),p=tau*j/m;
 const loop=c.wrap===1?c.loop:0;
 switch(n){
 case 'Airborne':return arc(j,loop);
 case 'Fall':return arc(j+7,loop+7);
 case 'Hop':return at(u,[0,push],[.25,climb],[.55,sail],[.8,open],[1,falling]);
 case 'Double Jump':return double(j);
 case 'Air Dash':{
   const v=j===0?0:j===1?.86:j===2?1:.94;
   const k=between(vault,streak,v);
   return {...k,roll:k.roll+(j===3?2:0),lag:17+6*j,stream:k.stream+3*j,
    legs:j===0?[35,6,93,-47,15,141]:[-6+j*4,18+j*3,124,-57-2*j,10-j*3,160],expression:j===1?'focus':undefined};
 }
 case 'Sprint Air':return at(u,[0,{...push,lean:25,near:[137,148,170],depthNear:.84}],[.34,vault],[.67,{...vault,roll:10,stream:25}],[1,open]);
 case 'Sprint Air Short':
 case 'Sprint Air Loop':{
  const t=j===0&&n.endsWith('Short')?.25:.79+.13*Math.cos(tau*(j-1)/3);
  return between(streak,vault,t);
 }
 case 'Shuttlecock Antic':return between(push,climb,u*.58);
 case 'Shuttlecock':
 case 'Walljump':{
  const q=n==='Shuttlecock'?u:clamp((j-3)/Math.max(1,m-4));
  const off={...vault,roll:-16,lean:1,near:[142,169,156],stream:23,legs:[43,2,99,-53,28,146]};
  if(n==='Walljump'&&j<4)return {...off,roll:-16+2*Math.sin(j*pi/2),lag:24+3*Math.cos(j*pi/2),tail:-10+5*Math.sin(j*pi/2)};
  return at(q,[0,off],[.35,sail],[.7,open],[1,falling]);
 }
 case 'Walljump Somersault':
 case 'Mantle Cancel To Jump':
 case 'Mantle Cancel To Jump Backwards':{
  const start=raw.startsWith('Copy')?m-4:c.frames.findIndex((f,i)=>c.frames.slice(i+1).some(g=>g.id===f.id));
  const a=start<0?m-4:start;
  if(j<a)return between(vault,coil,j/a);
  if(n.startsWith('Mantle')&&j===m-1)return open;
  const count=n.startsWith('Mantle')?3:4;
  return somersault((j-a)/count,(n.endsWith('Backwards')?-1:1)*(j-a)*360/count);
 }
 case 'Dash Down':{
   const k=lift([155,177,174],[142,152,167],8,6,80,26,[5,29,123,-53,24,129],18,{lag:26});
   return j===0?{...sail,roll:22}:j===1?{...k,roll:57}:{...k,roll:80+2*Math.sin(p),stream:19+3*Math.sin(p),tail:-4*Math.cos(p)};
 }
 case 'Dash Down End':return somersault(u,122+238*u,1-u);
 case 'DownSpikeBounce 1':
 case 'Recoil Twirl':
 case 'DownSpikeBounce 2':{
   if(n==='DownSpikeBounce 1'||m===9){
     if(!j)return somersault(0,156,.8);
     if(j<5)return somersault((j-1)/4,180+(j-1)*90);
     return between(open,falling,(j-4)/(m-4));
   }
   return somersault(u,360-(n==='Recoil Twirl'?360:180)*(1-u),.1+.89*Math.sin(pi*u));
 }
 case 'Hop To Somersault':
 case 'Sprint Backflip':{
   const a=Object.keys(c.sprites).indexOf(c.frames[loop]?.id);
   if(a>0&&j<a)return somersault(j/a,-360*j/a,.14+.86*clamp(2*j/a));
   return somersault(p,-360*(j-a)/(m-a));
 }
 case 'Super Jump Loop':
 case 'Super Jump Fall':
 case 'Ring Eject':
 case 'Pod Bounce':
 case 'Scuttle Jump':
 case 'Scuttle Fall':{
  if(n.endsWith('Fall'))return float(p);
  if(n==='Super Jump Loop')return {...climb,lean:-9,roll:-11+3*Math.cos(p),wind:11,stream:-10+3*Math.sin(p),legs:[17,41,99,-22,51,116],near:[113,121,51],far:[75,89,89],depthNear:.92};
  return at(u,[0,push],[.4,vault],[1,cresting]);
 }
 }
}
module.exports={project,travel,between,at,lift,arc,float,climb,sail,vault,falling,open,cresting,coil,streak};
