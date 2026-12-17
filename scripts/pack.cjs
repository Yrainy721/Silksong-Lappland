'use strict';
// Shared by the browser tool and Node tests. No IO, only prepares a ZIP in memory.
function unpackPose(model,number) {
  return model.poses[number].map(([id,xy,clip])=>({...model.parts[id],xy,clip}));
}
function safeName(s) {
  if(typeof s!=='string'||!s||s==='.'||s==='..'||/[\\/:*?"<>|\x00-\x1f]/.test(s)||/[ .]$/.test(s))
    throw Error('非法帧路径 '+s);
  return s;
}
async function pack(data, m, tex, mirror, encode, progress) {
  const model=data.models[m], info=model.info;
  if(!tex || tex.w!==info.size[0] || tex.h!==info.size[1] || tex.pixels.length!==tex.w*tex.h*4)
    throw Error('请先载入正确尺寸的 PNG');
  const files=Object.create(null), seen=new Set();
  const root='Packs/TexasMotion_'+safeName(info.id)+'/Stitchwork/';
  files[root+'pack.json']=new Uint8Array(new TextEncoder().encode(JSON.stringify({
    name:'缄默德克萨斯 · '+info.id+' （动作测试）', version:'0.1.0', author:'Local',
    description:'仅覆盖 '+data.clips.length+' 段动作。未覆盖动作沿用原版。仅供本机测试。'
  },null,2)));
  let count=0;
  for(const [ci,c] of data.clips.entries()){
    const idSet=new Set();
    for(const [index,f] of c.frames.entries()){
      if (idSet.has(f.id))continue;
      idSet.add(f.id);
      const list=unpackPose(model,f.pose);
      const g=geometry(list,c.sprites[f.id],mirror);
      const key=root+'Sprites/'+safeName(data.collection)+'/Clips/'+safeName(c.name)+'/'+safeName(f.id)+g.tag+'.png';
      if(seen.has(key.toLowerCase()))throw Error('重复输出 '+key);
      seen.add(key.toLowerCase());
      const cv=render(list,info,tex,g);
      const rgba=cv.getContext('2d').getImageData(0,0,g.w,g.h).data;
      let visible=0;
      for(let i=3;i<rgba.length;i+=4) if (rgba[i]>20)visible++;
      if (visible<60) throw Error(c.label+' 第 '+(index+1)+' 帧几乎透明，请核对贴图');
      files[key]=await encode(cv);
      count++;
    }
    if(progress)await progress(ci+1,data.clips.length);
  }
  if(count!==model.poses.length)throw Error('输出帧数不一致');
  return files;
}
if (typeof module!=='undefined')module.exports={unpackPose,safeName,pack};
