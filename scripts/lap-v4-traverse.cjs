'use strict';
const {frame:F,perform,blend,keyframe,clamp,ease}=require('./lap-v4-pose.cjs');
const {jump,endAir,air}=require('./lap-v4-strikes.cjs');
const TAU=2*Math.PI;
const folded=air(F([148,167,-163],[43,6,-14],21,0,0,0,-12,17),{
 kneeL:32,kneeR:34,stepL:2,stepR:-3,depthNear:.66,depthFar:.63,lag:21
});
const leaving=air(F([148,152,175],[71,31,-3],7,0,0,0,8,18),{
 kneeL:18,kneeR:14,stepL:11,stepR:-24,roll:-18,lag:10
});
const down=air(F([147,163,164],[142,150,-169],18,0,0,0,12,29),{
 kneeL:23,kneeR:29,stepL:12,stepR:-6,roll:74,depthNear:.83,depthFar:.85,lag:20
});
function wall(set,c,i){
 const n=c.name, f=c.frames[i],sprite=f.sprite||f.id;
 const start=c.wrap===1?c.loop:0;
 const phase=(i-start)/Math.max(1,c.frames.length-start),p=TAU*phase;
 const scramble=n.startsWith('Wall Scramble'),up=n==='Wallrun'||scramble;
 const brace=/Antic/.test(n),vault=n.endsWith('Mantle');
 const first=Math.min(1,i/Math.max(1,c.frames.length-1));
 const settle=start&&i<start?1-i/start:0;
 const index=scramble?(Number(sprite.slice(-2))||0):0;
 // The fast, short and repeated scramble clips use the same seven poses.
 const t=scramble?index/7:phase;
 const swing=up?Math.sin(TAU*t):Math.sin(p)*.16;
 const pull=up?Math.cos(TAU*t):Math.cos(p)*.15;
 const tuck=brace?first:n==='Wall Slide'?settle*.6:.05;
 const lift=up?13*pull:3*Math.sin(p);
 const lean=5+2*swing-4*tuck;
 const near=[132+13*swing,150+14*pull,163+18*swing];
 const far=[11-14*pull-13*tuck,-21+21*swing-14*tuck,176];
 const k=F(near,far,lean,0,0,0,up?10:4,up?13+7*swing:-4+3*pull,{
   wall:true,air:true,freeLeft:true,kneeL:22+lift+6*tuck,kneeR:15-lift+8*tuck,
   stepL:(set.id==='boc'?18:14)-3*pull,stepR:17+9*swing,footL:-9+9*pull,footR:-16,
   y:up?2*Math.sin(TAU*t+.45):2*Math.sin(p),lag:up?15+6*pull:-5+3*swing
 });
 if(vault){k.look+=4;k.stepL+=6*first;k.kneeL+=9*first;k.lean+=7*first;k.wind=18}
 return perform(set,k,up?'攀墙 · 换步':'贴墙 · 支撑');
}
function traverse(set,c,i){
 const n=c.name.replace(/^Copy of /,''),f=c.frames[i];
 if(/^(Wall Cling|Wall Slide|Wall Scramble.*|Wallrun(?: Antic)?|Walljump Antic)$/.test(n))return wall(set,c,i);
 const seq=Object.keys(c.sprites),j=seq.indexOf(f.id),count=seq.length;
 const t=j/Math.max(1,count-1),loop=c.wrap===1?c.loop:0;
 const draw=(k,label)=>perform(set,k,label);
 const spin=(angle,fold=1,base=jump)=>draw({...blend(base,folded,fold),roll:angle,
    lag:19+4*Math.sin(angle*Math.PI/180),wind:16+6*Math.cos(angle*Math.PI/180)},'翻身 · 收腿');
 if(n==='Walljump'){
   const u=clamp((j-3)/(count-4));
   const k=keyframe([leaving,jump,endAir],ease(u));
   return draw({...k,wind:k.wind+3*Math.sin(j*Math.PI/2),kneeL:k.kneeL+4*Math.sin(j*Math.PI/2)},'蹬墙离开');
 }
 if(n==='Double Jump'){
   const u=clamp(j/9);
   if(j<=9)return spin(360*(.68*u+.32*ease(u)),.18+.82*Math.sin(Math.PI*u)**.6);
   return draw({...endAir,kneeL:16+3*Math.sin(j*TAU/3),kneeR:19-3*Math.sin(j*TAU/3),
      wind:15+3*Math.cos(j*TAU/3),lag:18},'二段跳 · 展开');
 }
 if(n==='Dash Down')return draw(j<2?blend(jump,down,.49+.34*j):
    {...down,roll:74+2*Math.sin((j-2)*TAU/3),wind:27+4*Math.cos((j-2)*TAU/3)},'向下冲刺');
 if(n==='Dash Down End')return spin(175+185*t,1-.86*t,endAir);
 if(n==='DownSpikeBounce 1'||(n==='Recoil Twirl'&&count===9)){
   if(!j)return spin(161,.66);
   if(j<5)return spin(180+(j-1)*90);
   if(count>6&&j<count-1)return spin(180+(j-5)*90,clamp((count-1-j)/2),endAir);
   return draw(endAir,'反弹回正');
 }
 if(n==='DownSpikeBounce 2'||n==='Recoil Twirl'){
   const angle=n==='Recoil Twirl'?360:180;
   return spin(360-angle*(1-t),.26+.7*Math.sin(Math.PI*t),endAir);
 }
 if(n==='Walljump Somersault'){
   if(j<count-4)return draw(blend(leaving,jump,clamp(j/(count-4))),'蹬墙离开');
   return spin(-90*(1+j-count+4));
 }
 if(n==='Sprint Backflip'||n==='Hop To Somersault'){
   if(i>=loop)return spin(-360*(i-loop)/Math.max(1,c.frames.length-loop));
   const u=i/loop;
   return spin(-360*u,.18+.82*clamp(u*2));
 }
 if(n==='Sprint Recoil')return spin(-360*j/count);
 if(n==='Sprint Bonk')return draw({...leaving,roll:-32+23*t,look:-8+10*t,kneeL:13+11*t,wind:-6+14*t},'碰壁回弹');
}
module.exports={traverse};
