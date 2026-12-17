'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {unzipSync}=require('fflate');
const {openPack,styles,folder,keys}=require('./lap-v4-archive.cjs');
const {first}=require('./lap-v402.cjs');
const {safeName}=require('./pack.cjs');
const extraKeys=new Set([...first.keys()].filter(k=>!keys.has(k)));
const stem=key=>{
  const [c,i]=first.get(key),f=c.frames[i];
  return ['Sprites',safeName(f.coll),'Clips',safeName(c.name),safeName(f.sprite)].join('/');
};
const {keys:crossKeys,canvas}=require('./lap-v402-cross.cjs');
const version='0.4.2',out=folder(version);
const previous=id=>id==='base'?'0.4.0':'0.4.1';
const filename=id=>'拉普兰德_'+styles[id]+'_Stitchwork_'+version+'.zip';
const crossFolder='Sprites/T2D/';
const crossPath=(slug,key)=>'Packs/'+slug+'/Stitchwork/'+crossFolder+key+'.png';
const oldPack=(id,include)=>openPack(id,previous(id),include);
function readPack(id,include=()=>true){
 const identify=name=>{
   const match=name.match(/\/Sprites\/([^/]+)\/Clips\/([^/]+)\/([^/@]+)@p\d+_\d+\.png$/);
   return match&&match.slice(1,4).join('/').toLowerCase();
 };
 const fresh=name=>extraKeys.has(identify(name));
 const result=openPack(id,version,s=>!s.includes('/Sprites/T2D/')&&!fresh(s)&&include(s));
 const cross=new Map();
 const archive=fs.readFileSync(result.filepath);
 const entries=unzipSync(archive,{filter:({name})=>name.includes('/Sprites/T2D/')});
 const additions=unzipSync(archive,{filter:({name})=>fresh(name)&&include(name)});
 for(const [name,raw] of Object.entries(additions)){
   const key=identify(name),png=Buffer.from(raw),m=name.match(/@p(\d+)_(\d+)\.png$/);
   assert.equal(png.readUInt32BE(),0x89504e47);
   const w=png.readUInt32BE(16),h=png.readUInt32BE(20),x=+m[1],y=+m[2];
   assert(x>0&&x<w&&y>0&&y<h&&w<1024&&h<1024&&!result.sprites.has(key),name);
   assert.equal(name,'Packs/'+result.slug+'/Stitchwork/'+stem(key)+m[0]);
   result.sprites.set(key,{name,png,w,h,x,y});
 }
 assert.equal(Object.keys(entries).length,crossKeys.length);
 for(const key of crossKeys){
   const name=crossPath(result.slug,key),png=Buffer.from(entries[name]);
   assert.equal(png.readUInt32BE(),0x89504e47);
   const w=png.readUInt32BE(16),h=png.readUInt32BE(20);
   assert.equal(w,canvas.w);assert.equal(h,canvas.h);
   cross.set(key,{name,png,x:w/2,y:h/2,w,h,mirror:1});
 }
 return {...result,cross};
}
function verifySource(before,id){
 const dir=folder(previous(id));
 const report=JSON.parse(fs.readFileSync(path.join(dir,id==='base'?'版本比对.json':'修复清单.json'),'utf8'));
 assert.equal(before.sha256,id==='base'?report.packs.find(a=>a.id===id).sha256:report.sha256);
 assert.equal(before.sprites.size,keys.size);
}
module.exports={extraKeys,stem,readPack,verifySource,crossPath,filename,oldPack,previous,version,out,styles};
