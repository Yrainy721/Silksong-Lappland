'use strict';
const {createCanvas}=require('@napi-rs/canvas');
// Draw in the same coordinates as Spine's projected mesh. Keep a tight
// box, since Stitchwork derives the registration tag from the mesh bounds.
function layer(name,rect,draw,scale=2) {
 const [l,t,r,b]=rect.map(Math.round),w=(r-l)*scale,h=(b-t)*scale;
 const cv=createCanvas(w,h),ctx=cv.getContext('2d');
 ctx.scale(scale,scale);ctx.translate(-l,-t);
 ctx.lineJoin='round';ctx.lineCap='round';
 draw(ctx);
 const full=ctx.getImageData(0,0,w,h).data;
 let u=w,v=h,x1=0,y1=0;
 for(let j=3;j<full.length;j+=4)if(full[j]>1){
   const p=j>>2,x=p%w,y=(p/w)|0;
   u=Math.min(u,x);x1=Math.max(x1,x);v=Math.min(v,y);y1=Math.max(y1,y);
 }
 if(u>=w)return;
 if(!u||!v||x1+1>=w||y1+1>=h)throw Error(name+' exceeded '+rect+' at '+[u,v,x1,y1]);
 const width=x1-u+3,height=y1-v+3,X=l+(u-1)/scale,Y=t+(v-1)/scale;
 const R=X+width/scale,B=Y+height/scale;
 const texture={pixels:ctx.getImageData(u-1,v-1,width,height).data,w:width,h:height};
 return {name,texture,tri:[0,1,2,2,3,0],xy:[X,Y,X,B,R,B,R,Y],
   uv:[0,0,0,height,width,height,width,0],rgba:[1,1,1,1],
   region:{x:0,y:0,width,height,rotate:false}};
}
function move(list,dx,dy,sign=1){
 const pts=new Set(list.flatMap(p=>p.clip?[p.xy,p.clip]:[p.xy]));
 for(const v of pts)for(let j=0;j<v.length;j+=2){
   v[j]=dx+v[j]*sign;v[j+1]+=dy;
 }
 return list;
}
module.exports={layer,move};
