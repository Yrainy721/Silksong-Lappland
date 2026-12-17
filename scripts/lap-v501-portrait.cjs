'use strict';
// Repose the actual head slots of each supplied combat rig. Keep the original
// three-quarter profile, eyelids, half smile, ear markings and hair clips.
const {createCanvas}=require('@napi-rs/canvas');
const {pose,drawList,bounds}=require('./lappland.cjs');
const {render}=require('./render.cjs');
const {path,shine,point}=require('./lap-v5-sigil.cjs');
const cache=new WeakMap();
const frames={base:[.055,.478,.505,.532,.549],boc:[.055,.195,.217,.24,.271]};
const slot=/^F_(?:Head|[RL]_Ear|(?:[CFRL]_)?Hair.*|Face_.*|Eye.*|Mouth)$/;
function head(set,j=0,tilt=0){
 const rig=set.front,id=set.id,boc=id==='boc';
 const sk=pose(rig,'Idle',frames[id][j],s=>{
    s.findBone('F_Head').rotation+=tilt;
    const twitch=[0,1.4,3,1.6,-.7][j];
    for(const [i,key]of ['F_L_Ear','F_R_Ear'].entries()){
       const b=s.findBone(key);
       if(b)b.rotation+=(i?-1:1)*twitch;
    }
 });
 const pieces=drawList(sk).filter(p=>slot.test(p.name)&&!/F_Hair_[gh]$/.test(p.name));
 const [l,t,r,b]=bounds(pieces.filter(p=>p.name==='F_Head'||p.name.endsWith('_Ear')||/Hair_e|C_Hair/.test(p.name)));
 const x=(l+r)*.5,y=(b+t)*.5;
 return {rig,pieces,x,y,scale:boc?.661:.664,bottom:b};
}
const clamp=v=>Math.max(0,Math.min(255,v));
function prepare(set,j,mode,variant=0){
 const q=head(set,j,variant),{rig,pieces,x,y,scale}=q;
 const d=3,w=100*d,h=100*d;
 const view={w,h,px:w/2-d*scale*x,py:h/2-d*scale*y,mirror:1,viewScale:d*scale,scale:1};
 const img=render(pieces,rig,rig.tex,view);
 // A narrow dark keyline follows both ears. Empty slots retain only the
 // recognisable silhouette. Blue and yellow tint the hair as well as its edge.
 const g=img.getContext('2d'),src=g.getImageData(0,0,w,h).data;
 const cv=createCanvas(w,h),ctx=cv.getContext('2d'),data=ctx.createImageData(w,h),out=data.data;
 const empty=mode==='empty',blue=mode==='blue',gold=mode==='honey';
 const headMask=blue||gold?render(pieces.filter(p=>/^F_(Head|Face|Eye|Mouth)/.test(p.name)),rig,rig.tex,view).getContext('2d').getImageData(0,0,w,h).data:null;
 const locks=blue||gold?render(pieces.filter(p=>/Hair|Ear/.test(p.name)),rig,rig.tex,view).getContext('2d').getImageData(0,0,w,h).data:null;
 const hi=blue?[89,224,255]:gold?[255,210,75]:[255,255,255];
 const low=blue?[20,97,209]:gold?[206,102,22]:[160,177,201];
 const halo=empty?[102,99,127]:blue?[60,211,255]:gold?[255,205,78]:[225,229,248];
 const ring=empty?[24,23,39]:[13,13,23];
 // Each alpha band is dilated separately at the oversampled game size.
 const radius=9,R=radius*radius;
 const mask=Buffer.alloc(w*h,255);
 for(let v=12;v<h-12;v++)for(let u=12;u<w-12;u++){
    const i=v*w+u;
    if(src[i*4+3]<79)continue;
    mask[i]=0;
    if(src[(i-1)*4+3]>=79&&src[(i+1)*4+3]>=79&&src[(i+w)*4+3]>=79&&src[(i-w)*4+3]>=79)continue;
    for(let k=-radius;k<=radius;k++)for(let m=-radius;m<=radius;m++){
       const r=k*k+m*m,p=i+k*w+m;
       if(r<=R&&r<mask[p])mask[p]=r;
    }
 }
 for(let p=0;p<w*h;p++){
   const i=p*4,dist=mask[p];
   if(dist>R)continue;
   const a=src[i+3]/255;
   const light=(src[i]*.26+src[i+1]*.62+src[i+2]*.12)/255;
   const brightness=Math.min(1,Math.max(0,(light-.19)/.81));
   const edge=dist<=10?halo:ring;
   for(let k=0;k<3;k++){
     let value=clamp(128+(src[i+k]-128)*1.12);
     if(blue||gold){
       const v=low[k]+(hi[k]-low[k])*brightness;
       const exposed=headMask[i+3]/255*(1-locks[i+3]/255);
       const preserve=.14+.72*exposed*Math.min(1,Math.max(0,(p/w/h-.37)*8));
       value=value*preserve+(1-preserve)*(v*Math.min(1,light*1.72));
     }
     if(empty)value=ring[k]+3;
     out[i+k]=clamp(value*a+edge[k]*(1-a));
   }
   out[i+3]=255;
 }
 ctx.putImageData(data,0,0);
 return cv;
}
function portrait(g,set,x,y,z=1,mode='white',blink=1,flash=0){
 let bank=cache.get(set);if(!bank)cache.set(set,bank=new Map());
 const j=mode==='empty'||blink>.89?0:blink<=.22?2:blink<=.44?3:blink<.75?1:4;
 const code=mode+'-'+j;
 if(!bank.has(code))bank.set(code,prepare(set,j,mode));
 g.save();g.translate(x,y);g.scale(z,z);
 const img=bank.get(code);
 g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 g.drawImage(img,-50,-50,100,100);
 if(flash>0&&mode!=='empty')shine(g,-28,9,5,'#fffefa',flash);
 g.restore();
}
module.exports={head,portrait,prepare};
