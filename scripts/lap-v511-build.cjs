'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {zipSync}=require('fflate');
const {draw}=require('./lap-v402-build.cjs');
const {canvas}=require('./lap-grip-build.cjs');
const {outfit}=require('./lap-motion.cjs');
const {data,first,variants,entries,spriteKey,crest,target}=require('./lap-v511.cjs');
const {oldPack,verifySource,oldOut,previous,out,version,filename,styles,readPack,airFile,encode,laceFile,plugin,sha256}=require('./lap-v511-archive.cjs');
const {summarize}=require('./lap-v509-contact.cjs');
const save=(name,x)=>fs.writeFileSync(path.join(out,name),JSON.stringify(x,null,2));
async function buildOne(id){
 const before=oldPack(id);verifySource(before,id);
 const set=await outfit(id),style=styles[id],files=Object.create(null);
 const stats=[],checks=[],changed=new Set(),main=new Set(),aerial=new Set();
 const root='Packs/'+before.slug+'/Stitchwork/';
 const meta={...before.manifest,version,description:style+' · 收割者上劈反握与两段普攻弧线 | '+data.gameVersion+' | 仅启用一套皮肤。'};
 const air=new Map(before.air);
 files[root+'pack.json']=Buffer.from(JSON.stringify(meta,null,2));
 files[root+'cover.png']=before.cover;files[root+laceFile]=before.bank;files[plugin]=before.dll;
 const rows=[['片段库','动作','首次出现帧','旧路径','新路径','变动','空中','收势','握剑检查数']];
 let resized=0;
 for(const [key,[c,i]]of first){
   const old=before.sprites.get(key),v=target(c,i)?variants(set,c,i,stats,checks):{};
   let {name,png}=old;
   if(v.active){
     const all=entries(v),g=canvas(old,all);
     if(g.px!==old.x||g.py!==old.h-old.y||g.w!==old.w||g.h!==old.h)resized++;
     assert.equal(!!v.air,before.air.has(key));
     for(const [q,a]of all){
       const img=draw(a,key),now={png:img.png,w:g.w,h:g.h,x:g.px,y:g.h-g.py};
       if(q==='main'){
         png=img.png;name=name.replace(/@p\d+_\d+\.png$/,g.tag+'.png');
         if(!png.equals(old.png)||name!==old.name)main.add(key);
       }else{
         assert.equal(q,'air');
         const orig=before.air.get(key);
         if(!img.png.equals(orig.png)||orig.x!==now.x||orig.y!==now.y)aerial.add(key);
         air.set(key,now);
       }
     }
   }
   if(main.has(key)||aerial.has(key))changed.add(key);
   assert(!Object.hasOwn(files,name));files[name]=png;
   rows.push([c.library||'Knight',c.name,i+1,old.name,name,changed.has(key)?'更新':'沿用',air.has(key)?1:0,v.exit?.size||0,v.hands||0]);
 }
 files[root+airFile]=encode(new Map([...air,...before.exit]));
 for(const group of ['dive','grab','cross'])for(const [k,v]of before[group]){
   files[v.name]=v.png;rows.push(['SpriteRenderer',group,k,v.name,v.name,'沿用']);
 }
 assert.equal(air.size,260);assert.equal(before.exit.size,27);
 assert.equal(Object.keys(files).length,first.size+55);
 const filepath=path.join(out,filename(id));
 fs.writeFileSync(filepath,zipSync(files,{level:0,mtime:new Date(2026,11,17)}));
 const after=readPack(id);
 assert.equal(after.sprites.size,first.size);
 for(const [key,v]of after.sprites){
   assert(v.png.equals(files[v.name]),key);const orig=before.sprites.get(key);
   if(!main.has(key))assert(v.name===orig.name&&v.png.equals(orig.png),key);
 }
 for(const group of ['dive','grab','cross','exit'])for(const [k,v]of after[group])assert(before[group].get(k).png.equals(v.png));
 for(const [k,v]of after.air)assert(v.png.equals(air.get(k).png),k);
 assert(after.bank.equals(before.bank)&&after.dll.equals(before.dll)&&after.cover.equals(before.cover));
 const clips=data.clips.filter(c=>c.frames.some(f=>changed.has(spriteKey(c,f))));
 for(const n of ['SlashAlt','Slash','UpSlash']){
   const c=clips.find(c=>c.name===n&&crest(c)==='Scythe');assert(c,n);
   assert(c.frames.some(f=>aerial.has(spriteKey(c,f))),n);
 }
 assert.equal(clips.length,3);assert.equal(changed.size,17);assert.equal(main.size,17);assert.equal(aerial.size,17);
 assert.equal(stats.length,68);assert.equal(checks.length,34);
 for(const k of changed){const [c,i]=first.get(k);assert(target(c,i),k);}
 const report={id,name:style,version,previous,slug:before.slug,file:filename(id),checked:checks.length,
   replaced:changed.size,added:0,unchanged:first.size-changed.size,clips:clips.length,crestClips:clips.filter(crest).length,
   groups:{main:main.size,air:aerial.size,sprint:0,cross:0},resized,grip:summarize(stats),armLayers:checks.filter(row=>row.lift).length,air:air.size,returnFrames:after.exit.size,
   airBytes:after.bin.length,airHash:sha256(after.bin),oldSHA256:before.sha256,sha256:after.sha256,bytes:fs.statSync(filepath).size};
 fs.writeFileSync(path.join(out,style+'_贴图映射.tsv'),'\uFEFF'+rows.map(r=>r.join('\t')).join('\r\n')+'\r\n');
 save(id+'-contact.json',stats);save(id+'-report.json',report);
 save(id+'-attacks.json',{sha256:report.sha256,checks,main:[...main],air:[...aerial],changed:[...changed]});
 console.log(id,report.groups,{resized,changes:changed.size,clips:clips.length,checked:checks.length,sha256:after.sha256});
}
function finish(){
 const report=JSON.parse(fs.readFileSync(path.join(oldOut,'版本比对.json')));
 const packs=['base','boc'].map(id=>JSON.parse(fs.readFileSync(path.join(out,id+'-report.json'))));
 for(const p of packs){
   assert.equal(p.version,version);assert.equal(p.sha256,sha256(fs.readFileSync(path.join(out,p.file))));
   assert.equal(p.oldSHA256,report.packs.find(q=>q.id===p.id).sha256);
 }
 for(const [name,hash]of [['LapplandLace.dll',report.lacePluginSHA256],['LapplandAir.dll',report.pluginSHA256]]){
   const dll=fs.readFileSync(path.join(oldOut,name));assert.equal(sha256(dll),hash);fs.writeFileSync(path.join(out,name),dll);
 }
 save('版本比对.json',{...report,version,packs});
}
async function build(){
 fs.mkdirSync(out,{recursive:true});
 if(process.argv[2]==='--pack'){
    assert(['base','boc'].includes(process.argv[3]));return buildOne(process.argv[3]);
 }
 if(process.argv[2]!=='--finish'){
    for(const id of ['base','boc'])require('node:child_process').execFileSync(process.execPath,[__filename,'--pack',id],{stdio:'inherit'});
 }
 finish();
}
if(require.main===module)build().catch(e=>{console.error(e);process.exitCode=1});
module.exports={build,finish};
