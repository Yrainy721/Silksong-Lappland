'use strict';
// Build one self-contained outfit from an unpacked, verified 0.5.11 default
// release, v0.6.7.2 bank and runtime. No live game folder is modified.
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const root=p.resolve(process.argv[2]),source=p.join(root,'baseline'),isPlain=process.argv.includes('--plain'),dest=p.join(root,isPlain?'candidate':'paged');
assert.equal(p.basename(root),'spine6072');
const read=j=>JSON.parse(fs.readFileSync(p.join(root,j),'utf8').replace(/^\uFEFF/,''));
const stats=read('export.json'),single=read('single.json'),leave=new Set(single.leave),omit=new Set(single.omit);
const sha=d=>createHash('sha256').update(d).digest('hex');
const pack='Packs/Lappland_Default/Stitchwork/',plugin='BepInEx/plugins/';
const pages=isPlain?{targets:[],count:0}:read('pages.json');
for(const k of pages.targets){assert(leave.delete(k),k);omit.add(k);}
const hashes={},seen=new Set();
let total=0;
function valid(part){
  assert(part&&!p.isAbsolute(part)&&!part.includes('..')&&!part.includes(':'));
}
function folder(dir){
 if(!fs.existsSync(dir))fs.mkdirSync(dir);
 assert(!fs.lstatSync(dir).isSymbolicLink()&&fs.statSync(dir).isDirectory(),'Bad folder '+dir);
}
function put(rel,data,mutable=false){
 valid(rel);assert(!seen.has(rel.toLowerCase()),'Duplicate '+rel);seen.add(rel.toLowerCase());
 let dir=dest;for(const seg of rel.split('/').slice(0,-1)){dir=p.join(dir,seg);folder(dir)}
 const f=p.join(dest,rel);
 assert(f.startsWith(dest+p.sep));
 const hash=sha(data);
 if(fs.existsSync(f)){
   assert(fs.lstatSync(f).isFile()&&!fs.lstatSync(f).isSymbolicLink());
   if(sha(fs.readFileSync(f))!==hash){
     assert(mutable&&process.argv.includes('--refresh'),'Changed '+rel);
     fs.writeFileSync(f,data);
   }
 }else fs.writeFileSync(f,data,{flag:'wx'});
 assert.equal(sha(fs.readFileSync(f)),hash,rel);
 hashes[rel]=hash;total+=data.length;
}
function copy(from,rel,mutable=false){put(rel,fs.readFileSync(p.join(source,from)),mutable)}
folder(root);folder(dest);
const payload=p.join(root,'payload');
if(!isPlain){
const tex=fs.readFileSync(p.join(payload,'LapplandPages.lpa'));
assert.equal(sha(tex),pages.sha256);put(plugin+'LapplandMotionLive/LapplandPages.lpa',tex,true);
}
const data=fs.readFileSync(p.join(payload,'LapplandDefault.lsr'));
assert.equal(sha(data),stats.sha256);
put(plugin+'LapplandMotionLive/LapplandDefault.lsr',data,true);
put(plugin+'LapplandMotionLive/LapplandMotionLive.dll',fs.readFileSync(p.join(payload,'LapplandMotionLive.dll')),true);
for(const file of ['LapplandLace/LapplandLace.dll','LapplandTitle/LapplandTitle.dll','LapplandTitle/base.png','LapplandTitle/Wordmark.png'])
 copy('plugins/'+file,plugin+file);
for(const name of ['cover.png','LapplandLace-057.bin'])copy(pack+name,pack+name);
const info=JSON.parse(fs.readFileSync(p.join(source,pack,'pack.json'),'utf8').replace(/^\uFEFF/,''));
assert.equal(info.version,'0.5.11');info.version='0.6.7.2';
info.description='拉普兰德原皮 · 实时骨骼与八纹章。修正转阶段待机持剑和落地尾巴抖动，F8 切换动作增强，右上角显示状态。需要同版 LapplandMotionLive。';
put(pack+'pack.json',Buffer.from(JSON.stringify(info,null,2)+'\n'),true);
const where=p.join(source,pack,'Sprites');
let loose=0;
for(const f of fs.readdirSync(where,{recursive:true,withFileTypes:true})){
 assert(!f.isSymbolicLink());if(!f.isFile())continue;
 const rel=p.relative(where,p.join(f.parentPath||f.path,f.name)).split(p.sep).join('/');
 if(rel.startsWith('T2D/'))loose++;
 else{
   const address=rel.replace('/Clips/','/').replace(/@p.*\.png$/,'').toLowerCase();
   if(omit.delete(address))continue;
   assert(leave.delete(address),'Unindexed or duplicate: '+rel);
 }
 const file=pack+'Sprites/'+rel; copy(file,file);
}
assert(!leave.size&&!omit.size&&loose===50);
for(const f of fs.readdirSync(dest,{recursive:true,withFileTypes:true})){
 assert(!f.isSymbolicLink());
 const k=p.relative(dest,p.join(f.parentPath||f.path,f.name)).split(p.sep).join('/');
 assert(!/ElegantOmen|boc\.png|LapplandAir|Probe\.dll|\.enabled/i.test(k),k);
 if(f.isFile())assert(Object.hasOwn(hashes,k),'Unexpected output '+k);
}
fs.writeFileSync(p.join(root,isPlain?'stage.json':'paged.json'),JSON.stringify({version:info.version,total,count:seen.size,hashes},null,2));
console.log({total,count:seen.size,removed:single.omit.length,retained:single.leave.length-pages.count,packed:pages.count,loose});
