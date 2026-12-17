'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {zipSync}=require('fflate');
const {draw}=require('./lap-v402-build.cjs');
const {outfit}=require('./lap-motion.cjs');
const {render}=require('./render.cjs');
// Preserve the installed pivot and canvas unless newly visible pixels need
// padding. All runtime variants must still share exactly one native mesh.
function canvas(item,all){
 const fresh=all[0][1].geometry;
 const x=item.x,y=item.h-item.y;
 let l=0,t=0,r=item.w,b=item.h;
 if(fresh.px>x||fresh.py>y||fresh.w-fresh.px>r-x||fresh.h-fresh.py>b-y){
   for(const [,a]of all){
     const {w,h,px,py}=fresh;
     const cv=render(a.list,a.rig,a.rig.tex,fresh);
     const rgba=cv.getContext('2d').getImageData(0,0,w,h).data;
     for(let p=3;p<rgba.length;p+=4){
       if(rgba[p]===0)continue;
       const i=(p-3)>>2,u=i%w+x-px,v=Math.floor(i/w)+y-py;
       l=Math.min(l,u-1);r=Math.max(r,u+2);
       t=Math.min(t,v-1);b=Math.max(b,v+2);
     }
   }
 }
 const g={px:x-l,py:y-t,w:r-l,h:b-t,mirror:-1,tag:'@p'+(x-l)+'_'+(b-y)};
 for(const [,a]of all)a.geometry=g;
 return g;
}
function pipeline({poses,archive,contact,description,entry,validate}){
const {data,first,variants,entries,crossSlash,spriteKey,extraKey,crest}=poses;
const {oldPack,verifySource,oldOut,previous,out,version,filename,styles,readPack,airFile,encode,laceFile,plugin,sha256}=archive;
const {summarize}=contact;
async function buildOne(id){
 const before=oldPack(id);verifySource(before,id);
 const set=await outfit(id),style=styles[id],files=Object.create(null),stats=[],changed=new Set();
 const root='Packs/'+before.slug+'/Stitchwork/';
 const meta={...before.manifest,version,description:style+' · '+description+' | '+data.gameVersion+' | 仅启用一套皮肤。'};
 const air=new Map(before.air),exit=new Map(before.exit);
 files[root+'pack.json']=Buffer.from(JSON.stringify(meta,null,2));
 files[root+'cover.png']=before.cover;files[root+laceFile]=before.bank;files[plugin]=before.dll;
 const rows=[['片段库','动作','首次出现帧','旧路径','新路径','变动','空中','收势','握剑检查数']];
 let resized=0,aa=0,ex=0,main=0;
 for(const [key,[c,i]]of first){
   const old=before.sprites.get(key),v=variants(set,c,i,stats);
   let {name,png}=old;
   if(v.hands){
     main++;
     const all=entries(v),g=canvas(old,all);
     if(g.px!==old.x||g.py!==old.h-old.y||g.w!==old.w||g.h!==old.h)resized++;
     assert.equal(!!v.air,before.air.has(key));
     for(const [q,a]of all){
       const img=draw(a,key),now={png:img.png,w:g.w,h:g.h,x:g.px,y:g.h-g.py};
       if(q==='main'){
         png=img.png;name=name.replace(/@p\d+_\d+\.png$/,g.tag+'.png');
         if(!png.equals(old.png)||name!==old.name)changed.add(key);
       }else if(q==='air'){
         assert(!img.png.equals(before.air.get(key).png));air.set(key,now);aa++;
       }else{
         const k=extraKey(key,+q.slice(-1));assert(!img.png.equals(before.exit.get(k).png));exit.set(k,now);ex++;
       }
     }
   }
   assert(!Object.hasOwn(files,name));files[name]=png;
   rows.push([c.library||'Knight',c.name,i+1,old.name,name,changed.has(key)?'更新':'沿用',v.air?1:0,v.exit?.size||0,v.hands||0]);
   if(main&&v.hands&&main%700===0)console.log(id,main,stats.length);
 }
 files[root+airFile]=encode(new Map([...air,...exit]));
 for(const group of ['dive','grab'])for(const [k,v]of before[group]){
   files[v.name]=v.png;rows.push(['SpriteRenderer',group,k,v.name,v.name,'沿用']);
 }
 for(const [k,v]of before.cross){
   const a=crossSlash(set,k,stats);const png=draw(a,k).png;
   assert(!png.equals(v.png));files[v.name]=png;rows.push(['SpriteRenderer','Cross Slash',k,v.name,v.name,'更新',0,0,2]);
 }
 assert.equal(main,2814);assert.equal(stats.length,6113);
 assert.equal(aa,air.size);assert.equal(ex,exit.size);
 assert.equal(Object.keys(files).length,first.size+55);
 const filepath=path.join(out,filename(id));
 fs.writeFileSync(filepath,zipSync(files,{level:0,mtime:new Date(2026,11,17)}));
 const after=readPack(id);
 assert.equal(after.sprites.size,first.size);
 for(const [key,v]of after.sprites){
   assert(v.png.equals(files[v.name]),key);const orig=before.sprites.get(key);
   if(!changed.has(key))assert(v.name===orig.name&&v.png.equals(orig.png),key);
 }
 for(const group of ['dive','grab'])for(const [k,v]of after[group])assert(before[group].get(k).png.equals(v.png));
 for(const [k,v]of after.cross)assert(v.png.equals(files[v.name]));
 for(const [k,v]of after.air)assert(v.png.equals(air.get(k).png),k);
 for(const [k,v]of after.exit)assert(v.png.equals(exit.get(k).png),k);
 assert(after.bank.equals(before.bank)&&after.dll.equals(before.dll)&&after.cover.equals(before.cover));
 const clips=data.clips.filter(c=>c.frames.some(f=>changed.has(spriteKey(c,f))));
 const names=['Slash','SlashAlt','Slash_Charged','UpSlash','Dash Attack','Roar Lock','TurnToChallengeStrong','Challenge Strong','ChallengeStrongToIdle','Idle'];
 for(const n of names)assert(clips.some(c=>c.name===n&&(!c.library||c.library==='Knight')),n);
 assert(changed.has('knight/upslash/hornet_slash_up0003'));
 if(validate)validate({id,stats,changed,before,after});
 const report={id,name:style,version,previous,slug:before.slug,file:filename(id),checked:main+aa+ex+before.cross.size,
   replaced:changed.size,added:0,unchanged:first.size-changed.size,clips:clips.length,crestClips:clips.filter(crest).length,
   groups:{main,air:aa,sprint:ex,cross:before.cross.size},resized,grip:summarize(stats),armLayers:41,air:aa,returnFrames:ex,
   airBytes:after.bin.length,airHash:sha256(after.bin),oldSHA256:before.sha256,sha256:after.sha256,bytes:fs.statSync(filepath).size};
 fs.writeFileSync(path.join(out,style+'_贴图映射.tsv'),'\uFEFF'+rows.map(r=>r.join('\t')).join('\r\n')+'\r\n');
 fs.writeFileSync(path.join(out,id+'-contact.json'),JSON.stringify(stats));
 fs.writeFileSync(path.join(out,id+'-report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report));return report;
}
function finish(){
 const report=JSON.parse(fs.readFileSync(path.join(oldOut,'版本比对.json')));
 const packs=['base','boc'].map(id=>JSON.parse(fs.readFileSync(path.join(out,id+'-report.json'))));
 for(const p of packs){
   assert.equal(p.version,version);assert.equal(p.sha256,sha256(fs.readFileSync(path.join(out,p.file))));
   assert.equal(p.oldSHA256,report.packs.find(q=>q.id===p.id).sha256);
 }
 for(const [name,folder,hash]of [['LapplandLace.dll',oldOut,report.lacePluginSHA256],['LapplandAir.dll',(fs.existsSync(path.join(oldOut,'LapplandAir.dll'))?oldOut:path.resolve(oldOut,'../Lappland-0.5.6')),report.pluginSHA256]]){
   const dll=fs.readFileSync(path.join(folder,name));assert.equal(sha256(dll),hash);fs.writeFileSync(path.join(out,name),dll);
 }
 fs.writeFileSync(path.join(out,'版本比对.json'),JSON.stringify({...report,version,packs},null,2));
}
async function build(){
 fs.mkdirSync(out,{recursive:true});
 if(process.argv[2]==='--pack'){
    assert(['base','boc'].includes(process.argv[3]));return buildOne(process.argv[3]);
 }
 if(process.argv[2]!=='--finish'){
    for(const id of ['base','boc'])require('node:child_process').execFileSync(process.execPath,[entry,'--pack',id],{stdio:'inherit'});
 }
 finish();
}
return {buildOne,build,finish,canvas};
}
module.exports={pipeline,canvas};
