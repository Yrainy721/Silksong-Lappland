'use strict';
const fs=require('node:fs'),path=require('node:path');
const spine=require('@pixi-spine/runtime-3.8');
const {parseAtlas,pose,drawList,bounds}=require('./rig.cjs');
const {texture}=require('./render.cjs');
const dir=path.resolve(__dirname,'../inputs/Lappland');
function fixCurves(obj) {
  if(!obj||typeof obj!=='object')return;
  if(Array.isArray(obj.curve)) [obj.curve,obj.c2,obj.c3,obj.c4]=obj.curve;
  for(const child of Object.values(obj))fixCurves(child);
}
async function load(key) {
  const folder=path.join(dir,key);
  const file=fs.readdirSync(folder).find(n=>n.endsWith('.json'));
  const json=JSON.parse(fs.readFileSync(path.join(folder,file),'utf8'));
  const atlas=parseAtlas(fs.readFileSync(path.join(folder,file.replace('.json','.atlas')),'utf8'));
  if(json.skeleton.spine!=='3.5.51')throw Error('未知的角色骨骼版本');
  json.skins=Object.entries(json.skins).map(([name,attachments])=>({name,attachments}));
  fixCurves(json.animations);
  // This set uses region and mesh attachments, old keyed skins and array Béziers.
  // Only the in-memory, converted form goes to the newer JSON reader.
  const sourceVersion=json.skeleton.spine;
  json.skeleton={...json.skeleton,spine:'3.8.99'};
  const data=new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas)).readSkeletonData(json);
  const rig={data,id:key,atlas,file:path.join(folder,atlas.page),sourceVersion};
  rig.tex=await texture(rig);
  if(!rig.tex)throw Error('缺少对应的贴图 '+atlas.page);
  return rig;
}
module.exports={load,pose,drawList,bounds};
