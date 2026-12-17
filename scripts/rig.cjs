'use strict';
const spine = require('@pixi-spine/runtime-3.8');
const { MixBlend, MixDirection, AttachmentType } = require('@pixi-spine/base');

function parseAtlas(text) {
  const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const page = lines.shift().trim();
  if (!/^[\w.-]+\.png$/i.test(page)) throw Error('只接受同目录的单页 PNG 图集');
  const parts = new Map();
  let part = null, size;
  for (const raw of lines) {
    const s = raw.trim();
    if (!s) continue;
    if (!s.includes(':')) {
      if (parts.has(s)) throw Error('图集存在重名部件 ' + s);
      part = { name:s, rotate:false, offsetX:0, offsetY:0 };
      parts.set(s,part);
      continue;
    }
    const [key, value] = s.split(/:\s*/);
    const [x,y] = value.split(',').map(Number);
    if (!part) {
      if (key==='size') size = [x,y];
    } else if (key==='xy') Object.assign(part,{x,y});
    else if (key==='size') Object.assign(part,{width:x,height:y});
    else if (key==='orig') Object.assign(part,{originalWidth:x,originalHeight:y});
    else if (key==='offset') Object.assign(part,{offsetX:x,offsetY:y});
    else if (key==='rotate') part.rotate = /^(true|90)$/i.test(value);
  }
  if (!size || size.some(n => !(n > 0 && n <= 8192))) throw Error('图集尺寸无效');
  for (const p of parts.values()) {
    const ax=p.x+(p.rotate?p.height:p.width), ay=p.y+(p.rotate?p.width:p.height);
    if (!(ax<=size[0] && ay<=size[1] && p.x>=0 && p.y>=0 && p.width>0 && p.height>0
      && p.originalWidth>0 && p.originalHeight>0)) throw Error('图集区域越界 ' + p.name);
  }
  return {page, size, parts, findRegion: n => parts.get(n)};
}

function fromBytes(text,bytes) {
  const atlas = parseAtlas(text);
  const id=atlas.page.replace(/^build_char_1028_texas2_/,'').replace(/\.png$/i,'');
  if (!['epoque_36','iteration_1'].includes(id)) throw Error('请选择匹配的 epoque_36 或 iteration_1 图集');
  const loader = new spine.AtlasAttachmentLoader(atlas);
  const decoder=new TextDecoder();
  const isJSON = decoder.decode(bytes.subarray(0,48)).trimStart().startsWith('{');
  const data = isJSON ? new spine.SkeletonJson(loader).readSkeletonData(JSON.parse(decoder.decode(bytes).trimStart()))
    : new spine.SkeletonBinary(loader).readSkeletonData(bytes);
  if (!/^3\.8\./.test(data.version)) throw Error('此适配器只支持 Spine 3.8');
  const anim = Object.fromEntries(data.animations.map(a=>[a.name,a.duration]));
  return {data,atlas,id,info:{ id, format: isJSON?'JSON':'Binary', version:data.version,
    bones:data.bones.length, slots:data.slots.length, parts:atlas.parts.size, anim,
    page:atlas.page, size:atlas.size }};
}
function pose(rig,anim,phase,modify) {
  const s=new spine.Skeleton(rig.data);
  const a=rig.data.findAnimation(anim);
  if (!a) throw Error('缺动作 '+anim);
  a.apply(s, -1, phase*a.duration, false, [], 1, MixBlend.setup, MixDirection.mixIn);
  if (modify) modify(s);
  s.updateWorldTransform();
  return s;
}

function drawList(s) {
  const result=[];
  let clip;
  for (const slot of s.drawOrder) {
    const a = slot.attachment;
    if(a && slot.bone.active && slot.color.a>0.0001) {
      let xy=[], tri, uv;
      if (a.type===AttachmentType.Clipping) {
        a.computeWorldVertices(slot,0,a.worldVerticesLength,xy,0,2);
        clip={xy,end:a.endSlot};
      } else if (a.type===AttachmentType.Mesh) {
        a.computeWorldVertices(slot,0,a.worldVerticesLength,xy,0,2);
        tri=a.triangles;
        const r=a.region;
        uv=Array.from(a.regionUVs,(v,i)=>i%2 ? v*r.originalHeight-(r.originalHeight-r.height-r.offsetY) : v*r.originalWidth-r.offsetX);
      } else if (a.type===AttachmentType.Region) {
        a.updateOffset();
        a.computeWorldVertices(slot,xy,0,2);
        const {width:w,height:h}=a.region;
        uv=[0,h,0,0,w,0,w,h];
        tri=[0,1,2,2,3,0];
      }
      if (tri) {
        if (!xy.length || xy.some(x=>!Number.isFinite(x)) || uv.length!==xy.length) throw Error('顶点无效 '+a.name);
        result.push({name:a.name, xy,tri,uv,region:a.region,clip:clip?.xy,
          rgba:['r','g','b','a'].map(k=>slot.color[k]*a.color[k])});
      }
    }
    if (clip && clip.end===slot.data) clip=null;
  }
  return result;
}
function bounds(list) {
  let x0=Infinity, y0=Infinity, x1=-Infinity,y1=-Infinity;
  for(const a of list) for(let i=0; i<a.xy.length;i+=2) {
    x0=Math.min(x0,a.xy[i]); x1=Math.max(x1,a.xy[i]);
    y0=Math.min(y0,a.xy[i+1]); y1=Math.max(y1,a.xy[i+1]);
  }
  return [x0,y0,x1,y1];
}
module.exports={parseAtlas,fromBytes,pose,drawList,bounds};
