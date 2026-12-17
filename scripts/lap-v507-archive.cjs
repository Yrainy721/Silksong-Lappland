'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {unzipSync}=require('fflate');
const {readPack:oldPack,version:previous,styles,out:oldOut,sha256,slugFor,encode,decode,airFile}=require('./lap-v506-archive.cjs');
const {safeName}=require('./pack.cjs');
const laceFile='LapplandLace-057.bin',plugin='BepInEx/plugins/LapplandLace/LapplandLace.dll';
function stem(key){
 const [c,i]=first.get(key),f=c.frames[i];
 return ['Sprites',safeName(f.coll||data.collection),'Clips',safeName(c.name),safeName(f.sprite||f.id)].join('/');
}
const {folder}=require('./lap-v4-archive.cjs');
const {keys:crossKeys,canvas}=require('./lap-v402-cross.cjs');
const {first,data,allReturns,diveKeys,canvas:surface,grabKeys,grabCanvas}=require('./lap-v507.cjs');
const version='0.5.7',out=folder(version);
const filename=(id,v=version)=>'拉普兰德_'+styles[id]+'_Stitchwork_'+v+'.zip';
function verifySource(before,id){
 const report=JSON.parse(fs.readFileSync(path.join(oldOut,'版本比对.json'),'utf8'));
 assert.equal(report.version,previous);
 assert.equal(before.sha256,report.packs.find(a=>a.id===id).sha256);
 assert.equal(before.sprites.size,report.sprites);assert.equal(before.cross.size,2);
 assert.equal(report.game,data.gameVersion);assert.equal(before.dive.size,42);assert.equal(report.sprites+19,first.size);
}
function readPack(id,include=()=>true,v=version){
 const slug=slugFor(id),root='Packs/'+slug+'/Stitchwork/',filepath=path.join(folder(v),filename(id,v));
 const buf=fs.readFileSync(filepath),files=unzipSync(buf,{filter:({name})=>!name.includes('/Clips/')||include(name)});
 const manifest=JSON.parse(Buffer.from(files[root+'pack.json']));
 assert.equal(manifest.version,v);assert.equal(manifest.name,'拉普兰德 · '+styles[id]);assert.equal(manifest.author,'Local');
 assert.equal(manifest.cover,'cover.png');
 const cover=Buffer.from(files[root+manifest.cover]),bin=Buffer.from(files[root+airFile]),air=decode(bin);
 assert(cover.readUInt32BE(16)===512&&cover.readUInt32BE(20)===512);
 const exit=new Map();
 for(const k of allReturns.keys()){exit.set(k,air.get(k));air.delete(k)}
 const sprites=new Map(),cross=new Map(),dive=new Map(),grab=new Map();
 const bank=Buffer.from(files[root+laceFile]),dll=Buffer.from(files[plugin]);
 assert.equal(bank.readUInt32LE(),0x37354c4c);assert.equal(bank.readUInt32LE(4),41);
 assert.equal(dll.readUInt16LE(),0x5a4d);
 for(const [name,raw] of Object.entries(files)){
   if(name===plugin||['pack.json',manifest.cover,airFile,laceFile].some(v=>root+v===name))continue;
   assert(name.startsWith(root));
   const tail=name.slice(root.length);
   const png=Buffer.from(raw.buffer,raw.byteOffset,raw.byteLength);
   assert.equal(png.readUInt32BE(),0x89504e47);
   const w=png.readUInt32BE(16),h=png.readUInt32BE(20);
   if(tail.startsWith('Sprites/T2D/')){
     const k=tail.slice('Sprites/T2D/'.length,-4);
     if(grabKeys.includes(k)){
       assert(!grab.has(k)&&w===grabCanvas.w&&h===grabCanvas.h&&name.endsWith('.png'),name);
       grab.set(k,{name,png,x:w/2,y:h/2,w,h,mirror:1});continue;
     }
     if(diveKeys.includes(k)){
     assert(!dive.has(k)&&w===surface.w&&h===surface.h&&name.endsWith('.png'),name);
     dive.set(k,{name,png,x:w/2,y:h/2,w,h,mirror:surface.mirror});continue;
   }
   assert(crossKeys.includes(k)&&!cross.has(k)&&w===canvas.w&&h===canvas.h&&name.endsWith('.png'),name);
     cross.set(k,{name,png,x:w/2,y:h/2,w,h,mirror:1});continue;
   }
   const m=tail.match(/^Sprites\/([^/]+)\/Clips\/([^/]+)\/([^/@]+)@p(\d+)_(\d+)\.png$/);
   assert(m,name);
   const k=m.slice(1,4).join('/').toLowerCase(),x=+m[4],y=+m[5];
   assert(first.has(k)&&!sprites.has(k),name);
   assert(x>0&&x<w&&y>0&&y<h&&w<1024&&h<1024,name);
   assert.equal(stem(k).toLowerCase(),tail.split('@p')[0].toLowerCase());
   if(air.has(k)){
     const b=air.get(k);assert(x===b.x&&y===b.y&&w===b.w&&h===b.h&&!png.equals(b.png),name);
   }
   sprites.set(k,{name,png,x,y,w,h});
 }
 assert.equal(cross.size,crossKeys.length);assert.equal(grab.size,grabKeys.length);assert.equal(dive.size,diveKeys.length);
 for(const [k,[key]]of allReturns){
   if(!sprites.has(key))continue;
   const a=sprites.get(key),b=exit.get(k);assert(a.x===b.x&&a.y===b.y&&a.w===b.w&&a.h===b.h&&!a.png.equals(b.png),k);
 }
 return {exit,dive,bank,dll,grab,slug,filepath,sha256:sha256(buf),manifest,sprites,cross,bin,air,cover};
}
module.exports={laceFile,plugin,encode,decode,airFile,oldPack,readPack,filename,verifySource,oldOut,styles,previous,out,version,stem,sha256,slugFor};
