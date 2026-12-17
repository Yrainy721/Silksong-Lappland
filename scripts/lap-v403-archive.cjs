'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {unzipSync}=require('fflate'),{createHash}=require('node:crypto');
const {readPack:oldPack,version:previous,styles,out:oldOut}=require('./lap-v402-archive.cjs');
const {folder}=require('./lap-v4-archive.cjs');
const {keys:crossKeys,canvas}=require('./lap-v402-cross.cjs');
const {first,data}=require('./lap-v403.cjs');
const {safeName}=require('./pack.cjs');
const version='0.4.3',out=folder(version);
const filename=id=>'拉普兰德_'+styles[id]+'_Stitchwork_'+version+'.zip';
const slugFor=id=>id==='boc'?'Lappland_ElegantOmen':'Lappland_Default';
const sha256=b=>createHash('sha256').update(b).digest('hex').toUpperCase();
function stem(key){
 const [c,i]=first.get(key),f=c.frames[i];
 return ['Sprites',safeName(f.coll||data.collection),'Clips',safeName(c.name),safeName(f.sprite||f.id)].join('/');
}
function verifySource(before,id){
 const report=JSON.parse(fs.readFileSync(path.join(oldOut,'版本比对.json'),'utf8'));
 assert.equal(before.sha256,report.packs.find(a=>a.id===id).sha256);
 assert.equal(before.sprites.size,report.sprites);assert.equal(before.cross.size,2);
 assert.equal(report.game,data.gameVersion);
}
function readPack(id,include=()=>true){
 const slug=slugFor(id),root='Packs/'+slug+'/Stitchwork/',filepath=path.join(out,filename(id));
 const buf=fs.readFileSync(filepath),files=unzipSync(buf,{filter:({name})=>name===root+'pack.json'||name.includes('/Sprites/T2D/')||include(name)});
 const manifest=JSON.parse(Buffer.from(files[root+'pack.json']));
 assert.equal(manifest.version,version);assert.equal(manifest.name,'拉普兰德 · '+styles[id]);assert.equal(manifest.author,'Local');
 const sprites=new Map(),cross=new Map();
 for(const [name,raw] of Object.entries(files)){
   if(name===root+'pack.json')continue;
   assert(name.startsWith(root));
   const tail=name.slice(root.length);
   const png=Buffer.from(raw.buffer,raw.byteOffset,raw.byteLength);
   assert.equal(png.readUInt32BE(),0x89504e47);
   const w=png.readUInt32BE(16),h=png.readUInt32BE(20);
   if(tail.startsWith('Sprites/T2D/')){
     const k=tail.slice('Sprites/T2D/'.length,-4);
     assert(crossKeys.includes(k)&&!cross.has(k)&&w===canvas.w&&h===canvas.h&&name.endsWith('.png'),name);
     cross.set(k,{name,png,x:w/2,y:h/2,w,h,mirror:1});continue;
   }
   const m=tail.match(/^Sprites\/([^/]+)\/Clips\/([^/]+)\/([^/@]+)@p(\d+)_(\d+)\.png$/);
   assert(m,name);
   const k=m.slice(1,4).join('/').toLowerCase(),x=+m[4],y=+m[5];
   assert(first.has(k)&&!sprites.has(k),name);
   assert(x>0&&x<w&&y>0&&y<h&&w<1024&&h<1024,name);
   assert.equal(stem(k).toLowerCase(),tail.split('@p')[0].toLowerCase());
   sprites.set(k,{name,png,x,y,w,h});
 }
 assert.equal(cross.size,crossKeys.length);
 return {slug,filepath,sha256:sha256(buf),manifest,sprites,cross};
}
module.exports={oldPack,readPack,filename,verifySource,oldOut,styles,previous,out,version,stem,sha256,slugFor};
