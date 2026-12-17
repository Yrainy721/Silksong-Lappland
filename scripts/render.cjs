'use strict';
const {createCanvas,loadImage} = require('@napi-rs/canvas');
const {bounds}=require('./rig.cjs');
const fs=require('node:fs');

function polygon(ctx, array, k, z, w) {
  ctx.moveTo(array[k],array[k+1]);ctx.lineTo(array[z],array[z+1]);ctx.lineTo(array[w],array[w+1]);ctx.closePath();
}
function debugMesh(ctx,draws,alt) {
  for(const {xy,tri,rgba,clip,name} of draws) {
    const skin=/Head$|Skin|Face|Hand|Neck/.test(name);
    const hair=/Hair|Tail|Bangs|Ear/.test(name);
    const dark=/Leg|Coat|Chest|Skirt|Waist|Arm|Foot|Calf/.test(name);
    const eye=/Eye|Brow|White|Mouth/.test(name);
    ctx.save();
    if(clip) {
      ctx.beginPath();ctx.moveTo(clip[0],clip[1]);
      for(let i=2;i<clip.length;i+=2)ctx.lineTo(clip[i],clip[i+1]);
      ctx.closePath();ctx.clip();
    }
    ctx.globalAlpha=rgba[3]*.96;
    ctx.lineJoin='round';
    ctx.fillStyle=eye?'#10172a':skin?'#cfe1df':hair?(alt?'#48588b':'#255869'):dark?'#16253a':(alt?'#6b5886':'#2a6470');
    ctx.strokeStyle=eye?'#577d8d':skin?'#80b7c4':alt?'#c3a7ff':'#87f4e0';
    ctx.lineWidth=eye?.28:.42;
    ctx.beginPath();
    for (let i=0;i<tri.length;i+=3) polygon(ctx,xy,2*tri[i],2*tri[i+1],2*tri[i+2]);
    ctx.fill();ctx.globalAlpha=rgba[3]*.66;ctx.stroke();
    ctx.restore();
  }
}

async function texture(rig) {
  if (!fs.existsSync(rig.file)) return null;
  const image=await loadImage(rig.file);
  const [w,h]=rig.atlas.size;
  if (w!==image.width||h!==image.height) throw Error(rig.atlas.page+' 与 atlas 标注的尺寸不符');
  const cv=createCanvas(w,h), g=cv.getContext('2d');g.drawImage(image,0,0);
  return {pixels:g.getImageData(0,0,w,h).data,w,h};
}
function inPolygon(x,y,poly) {
  let hit=false;
  for(let i=0,j=poly.length-2;i<poly.length;j=i,i+=2) {
    const ax=poly[i], ay=poly[i+1], bx=poly[j], by=poly[j+1];
    if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)hit=!hit;
  }
  return hit;
}
// Draw the actual weighted triangles in Spine draw order. Atlas coordinates are
// local to unrotated regions. Sample in premultiplied colour to avoid dark seams.
function paint(ctx,list,atlas,pivotX,pivotY,scale,mirror) {
  const width=ctx.canvas.width, height=ctx.canvas.height;
  const image=ctx.createImageData(width,height), pixels=image.data;
  const prev=new Int32Array(width*height);
  let ordinal=0;
  for(const part of list) {
    ++ordinal;
    const tex=part.texture||atlas;
    const {uv,region:r,tri,rgba,clip}=part;
    const xy=part.xy.map((v,j)=>j%2?pivotY+v*scale:pivotX+v*scale*mirror);
    const mask=clip?.map((v,j)=>j%2?pivotY+v*scale:pivotX+v*scale*mirror);
    for(let j=0;j<tri.length;j+=3){
      const a=tri[j]*2,b=tri[j+1]*2,c=tri[j+2]*2;
      const ax=xy[a],ay=xy[a+1],bx=xy[b],by=xy[b+1],cx=xy[c],cy=xy[c+1];
      const d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
      if(Math.abs(d)<1e-8)continue;
      const lx=Math.max(0,Math.floor(Math.min(ax,bx,cx))),hx=Math.min(width,Math.ceil(Math.max(ax,bx,cx)));
      const ly=Math.max(0,Math.floor(Math.min(ay,by,cy))),hy=Math.min(height,Math.ceil(Math.max(ay,by,cy)));
      for(let y=ly;y<hy;y++)for(let x=lx;x<hx;x++){
        const i=x+y*width;
        if(prev[i]===ordinal)continue;
        const dx=x+.5-cx,dy=y+.5-cy;
        const u=((by-cy)*dx+(cx-bx)*dy)/d,v=((cy-ay)*dx+(ax-cx)*dy)/d,k=1-u-v;
        if(u < -1e-6 || v < -1e-6 || k < -1e-6 || (mask&&!inPolygon(x+.5,y+.5,mask)))continue;
        const sx=uv[a]*u+uv[b]*v+uv[c]*k,sy=uv[a+1]*u+uv[b+1]*v+uv[c+1]*k;
        if(sx<0||sx>=r.width||sy<0||sy>=r.height) continue;
        prev[i]=ordinal;
        const X=Math.min(r.x+(r.rotate?r.height:r.width)-1, r.x+Math.max(0,(r.rotate?sy:sx)-.5));
        const Y=Math.min(r.y+(r.rotate?r.width:r.height)-1, r.y+Math.max(0,(r.rotate?r.width-sx:sy)-.5));
        const xi=Math.floor(X),yi=Math.floor(Y),fx=X-xi,fy=Y-yi;
        let alpha=0,R=0,G=0,B=0;
        for(let m=0;m<4;m++) {
          const p=(Math.min(tex.h-1,yi+(m>>1))*tex.w+Math.min(tex.w-1,xi+(m&1)))*4;
          const wt=(m&1?fx:1-fx)*(m&2?fy:1-fy)*tex.pixels[p+3]/255*rgba[3];
          alpha+=wt;R+=tex.pixels[p]*wt;G+=tex.pixels[p+1]*wt;B+=tex.pixels[p+2]*wt;
        }
        if(alpha<1/1024)continue;
        const p=i*4,under=pixels[p+3]/255*(1-alpha), A=alpha+under;
        pixels[p]=(R*rgba[0]+pixels[p]*under)/A;
        pixels[p+1]=(G*rgba[1]+pixels[p+1]*under)/A;
        pixels[p+2]=(B*rgba[2]+pixels[p+2]*under)/A;
        pixels[p+3]=255*A;
      }
    }
  }
  ctx.putImageData(image,0,0);
}

function render(list,rig,tex,{w,h,px,py,mirror=1,scale=2,viewScale=1}) {
  const layer=createCanvas(w*scale,h*scale),ctx=layer.getContext('2d');
  if (tex) paint(ctx,list,tex,px*scale,py*scale,scale*viewScale,mirror);
  else {
    ctx.translate(px*scale,py*scale);ctx.scale(mirror*scale*viewScale,scale*viewScale);
    debugMesh(ctx,list,rig.id==='iteration_1');
  }
  if (scale===1)return layer;
  const out=createCanvas(w,h), c=out.getContext('2d');
  c.imageSmoothingQuality='high';c.drawImage(layer,0,0,w,h);
  return out;
}
function geometry(list,slot,mirror) {
  const [l,b,r,t]=slot.box, [a,y0,d,y1]=bounds(list);
  const x0=Math.min(a*mirror,d*mirror),x1=Math.max(a*mirror,d*mirror);
  const left=Math.min(l,Math.floor(x0)-2),right=Math.max(r,Math.ceil(x1)+2);
  const bottom=Math.min(b,-Math.ceil(y1)-2),top=Math.max(t,-Math.floor(y0)+2);
  const tag=left===l && right===r && bottom===b && top===t ? '' : '@p'+(-left)+'_'+(-bottom);
  return {w:right-left,h:top-bottom,px:-left,py:top,mirror,tag};
}
module.exports={render,geometry,texture, source:[bounds,polygon,debugMesh,inPolygon,paint,render,geometry].map(f=>f.toString()).join('\n')};
