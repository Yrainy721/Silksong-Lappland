'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {unzipSync}=require('fflate'),{createHash}=require('node:crypto');
const {readPack:oldPack,version:previous,styles,out:oldOut}=require('./lap-v502-archive.cjs');
const {folder}=require('./lap-v4-archive.cjs');
const {keys:crossKeys,canvas}=require('./lap-v402-cross.cjs');
const {first,data,runtimeKey,groupOf,allReturns,runtimeCell}=require('./lap-v503.cjs');
const {safeName}=require('./pack.cjs');
const version='0.5.3',out=folder(version);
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
const airFile='LapplandAir-052.bin';
function encode(air){
 const header=Buffer.alloc(8);header.writeUInt32LE(0x3541504c);header.writeUInt32LE(air.size,4);
 const chunks=[header];
 for(const [k,{png,w,h,x,y}]of air){
   const name=Buffer.from(runtimeCell(k),'utf8');
   assert(name.length>0&&name.length<256&&w<=768&&h<=768&&x<w&&y<h&&png.length<=1048576);
   const bytes=Buffer.alloc(14+name.length);
   bytes.writeUInt16LE(name.length);name.copy(bytes,2);
   [w,h,x,y].forEach((n,i)=>bytes.writeUInt16LE(n,2+name.length+i*2));
   bytes.writeUInt32LE(png.length,10+name.length);chunks.push(bytes,png);
 }
 return Buffer.concat(chunks);
}
function decode(buf){
 const names=new Map(),air=new Map();
 for(const [k,[c,i]]of first)if(groupOf(c)==='switch'){
    const n=runtimeKey(c,i).toLowerCase();assert(!names.has(n),n);names.set(n,k);
 }
 for(const k of allReturns.keys()){
   const n=runtimeCell(k).toLowerCase();assert(!names.has(n),n);names.set(n,k);
 }
 assert(buf.length<48*1024*1024);assert.equal(buf.readUInt32LE(),0x3541504c);assert.equal(buf.readUInt32LE(4),names.size);
 let p=8;
 while(p<buf.length){
   const len=buf.readUInt16LE(p);p+=2;
   const name=buf.toString('utf8',p,p+len);p+=len;
   const [w,h,x,y]=[0,2,4,6].map(i=>buf.readUInt16LE(p+i));
   const size=buf.readUInt32LE(p+8);p+=12;
   const png=buf.subarray(p,p+size);p+=size;const k=names.get(name.toLowerCase());
   assert(k&&!air.has(k)&&png.length===size,name);
   assert(png.readUInt32BE()===0x89504e47&&png.readUInt32BE(16)===w&&png.readUInt32BE(20)===h);
   air.set(k,{png,w,h,x,y,name});
 }
 assert.equal(p,buf.length);assert.equal(air.size,names.size);
 return air;
}
function readPack(id,include=()=>true){
 const slug=slugFor(id),root='Packs/'+slug+'/Stitchwork/',filepath=path.join(out,filename(id));
 const buf=fs.readFileSync(filepath),files=unzipSync(buf,{filter:({name})=>!name.includes('/Clips/')||include(name)});
 const manifest=JSON.parse(Buffer.from(files[root+'pack.json']));
 assert.equal(manifest.version,version);assert.equal(manifest.name,'拉普兰德 · '+styles[id]);assert.equal(manifest.author,'Local');
 assert.equal(manifest.cover,'cover.png');
 const cover=Buffer.from(files[root+manifest.cover]),bin=Buffer.from(files[root+airFile]),air=decode(bin);
 assert(cover.readUInt32BE(16)===512&&cover.readUInt32BE(20)===512);
 const exit=new Map();
 for(const k of allReturns.keys()){exit.set(k,air.get(k));air.delete(k)}
 const sprites=new Map(),cross=new Map();
 for(const [name,raw] of Object.entries(files)){
   if(['pack.json',manifest.cover,airFile].some(v=>root+v===name))continue;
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
   if(air.has(k)){
     const b=air.get(k);assert(x===b.x&&y===b.y&&w===b.w&&h===b.h&&!png.equals(b.png),name);
   }
   sprites.set(k,{name,png,x,y,w,h});
 }
 assert.equal(cross.size,crossKeys.length);
 for(const [k,[key]]of allReturns){
   if(!sprites.has(key))continue;
   const a=sprites.get(key),b=exit.get(k);assert(a.x===b.x&&a.y===b.y&&a.w===b.w&&a.h===b.h&&!a.png.equals(b.png),k);
 }
 return {exit,slug,filepath,sha256:sha256(buf),manifest,sprites,cross,bin,air,cover};
}
module.exports={encode,decode,airFile,oldPack,readPack,filename,verifySource,oldOut,styles,previous,out,version,stem,sha256,slugFor};
