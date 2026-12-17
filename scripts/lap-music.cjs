'use strict';
const {createCanvas}=require('@napi-rs/canvas');
const {act,timing,clamp}=require('./lap-stage.cjs');
const art=new Map();
const rightRail=[[68,14],[80,38,87,58,49,75],[44,84]];
function isMusic(n){return /Needolin|^Fast Travel (Call|Fail)$|^Beastling Call Fail/.test(n)&&n!=='Needolin Thread'}
// A small original lyre. Render the strings and the two curved arms into
// their own atlas, then bind this attachment to the left hand.
function lyre(id,note){
 const key=id+note;
 if(art.has(key))return art.get(key);
 const w=176,h=192,canvas=createCanvas(w,h),ctx=canvas.getContext('2d');
 ctx.scale(2,2);ctx.lineCap='round';ctx.lineJoin='round';
 function bow(path,col,width){
  ctx.beginPath();ctx.moveTo(...path[0]);
  for(const a of path.slice(1))if(a.length===2)ctx.lineTo(...a);else ctx.bezierCurveTo(...a);
  ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke();
 }
 const trim=id==='boc'?'#d6ba93':'#dae0ee',gem=id==='boc'?'#ca394d':'#96d3d8';
 const frame=[[[20,14],[8,38,2,58,39,75],[45,84]],rightRail,[[17,22],[32,18,56,19,71,22]]];
 for(let j=0;j<5;j++){
   const x=23+10*j;
   bow([[x,20],[(x+44)/2+(note===j?1.9:0),42],[37+j*3,72]],note===j?'#fff3ce':'#ccc4b4',note===j?2.2:1);
 }
 for(const p of frame){bow(p,'#141522',8.5);bow(p,trim,5.3);bow(p,'#444250',2.4)}
 bow([[30,68],[43,74],[58,68]],'#1b1a26',11);bow([[30,68],[43,74],[58,68]],trim,3);
 ctx.beginPath();ctx.moveTo(44,60);ctx.lineTo(51,71);ctx.lineTo(44,81);ctx.lineTo(37,71);ctx.closePath();
 ctx.fillStyle=gem;ctx.fill();ctx.lineWidth=1.8;ctx.strokeStyle=trim;ctx.stroke();
 const tex={pixels:ctx.getImageData(0,0,w,h).data,w,h};art.set(key,tex);return tex;
}
function musicPose(set,c,i){
 const {t,p,w,phase,box}=timing(c,i),n=c.name,chair=n.includes('Sit'),wind=/Wind/.test(n+c.library);
 const pitch=n.includes('High')?1:n.includes('Low')?-1:0;
 let intensity=n.includes('Start')?clamp((t+.2)*1.3):n.includes('End')?1-t*.92:1;
 if(n.includes('Fail'))intensity=1-.7*t;
 if(n.includes('Prompted'))intensity*=.6;
 const roll=5*Math.sin(p*2),pluck=14*Math.cos(p*2);
 const animated={anim:chair?'Sit':'Relax',kind:chair?'chair':'ground',q:phase,
  lean:4*intensity,head:-8*intensity+pitch*10+w*3,wind:wind?21:5,
  left:15*intensity+2*w,foreL:30*intensity+pitch*6,
  right:(51+roll)*intensity,foreR:(37+pluck+5*pitch)*intensity,
  face:n.includes('Turn')&&t<.5?-1:1,info:chair?'坐姿演奏':'演奏 · '+(pitch>0?'高音':pitch<0?'低音':'拨弦')};
 if(c.library==='Silk Boss Anim'){animated.kind='scene';animated.center=box}
 animated.decorate=(z,list)=>{
   if(intensity<.15)return;
   const hand=z.findBone('F_L_Hand'),tex=lyre(set.id,Math.floor(phase*10)%5);
   const r=(17+roll*.5+32*(1-intensity)-5*pitch)*Math.PI/180;
   const xy=[];
   for(const [x,y]of [[-38,-34],[-38,33],[23,33],[23,-34]]){
     xy.push(hand.worldX+x*Math.cos(r)-y*Math.sin(r),hand.worldY+x*Math.sin(r)+y*Math.cos(r));
   }
   const at=list.findIndex(a=>/F_L_Hand/.test(a.name));
   const part={name:'Lyre',tri:[0,1,2,2,3,0],xy,uv:[0,0,0,192,176,192,176,0],rgba:[1,1,1,1],
               region:{x:0,y:0,width:176,height:192,rotate:false},texture:tex};
   // Place the instrument above the torso but behind both hands.
   const visible=list.filter(a=>/F_[LR]_(?:Hand|Shoulder)/.test(a.name));
   if(at>=0)for(const a of visible)list.splice(list.indexOf(a),1);
   list.push(part);
   if(at>=0)list.push(...visible);
 };
 return act(set,c,i,animated);
}
module.exports={musicPose,isMusic,lyre,rightRail};
