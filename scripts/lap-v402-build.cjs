'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {zipSync}=require('fflate');
const {data,first,update,spriteKey}=require('./lap-v402.cjs');
const {keys:crossKeys,crossSlash}=require('./lap-v402-cross.cjs');
const {isBench}=require('./lap-v402-seat.cjs');
const {extraKeys,stem,readPack,verifySource,oldPack,previous,version,out,styles,filename,crossPath}=require('./lap-v402-archive.cjs');
const {geometry,render}=require('./render.cjs');
const {outfit,feet}=require('./lap-motion.cjs');
const {bounds}=require('./lappland.cjs');
function draw(a,key){
 const g=a.geometry||geometry(a.list,{box:[-1,-1,1,1]},-1);
 assert(a.geometry||g.tag,key);
 assert(g.px>=0&&g.px<g.w&&g.py>0&&g.py<g.h,key);
 const cv=render(a.list,a.rig,a.rig.tex,g),buf=cv.getContext('2d').getImageData(0,0,g.w,g.h).data;
 let count=0;
 for(let j=3;j<buf.length;j+=4)if(buf[j]>12){
   const x=(j>>2)%g.w,y=Math.floor((j>>2)/g.w);
   if(x===0||y===0||x===g.w-1||y===g.h-1)throw Error('Clipped '+key);
   count++;
 }
 assert(count>=1800&&count<g.w*g.h*.95,key);
 if(a.kind==='ground')assert(Math.abs(bounds(feet(a.list))[3]-99)<.001,key);
 return {tag:g.tag,png:cv.toBuffer('image/png')};
}
async function buildOne(id){
 const before=oldPack(id);verifySource(before,id);
 const style=styles[id],set=await outfit(id),files=Object.create(null);
 const tally={bench:0,glide:0,recovery:0,cross:0},replaced=new Set(),checked=new Set();
 const manifest={...before.manifest,version,
    description:style+' · 双尾翼滑翔、方向收刀、长椅坐姿与十字绣交叉斩 | '+data.gameVersion+' | 仅启用一套服装。'};
 files['Packs/'+before.slug+'/Stitchwork/pack.json']=Buffer.from(JSON.stringify(manifest,null,2));
 const rows=[['片段库','片段','首次出现帧','旧路径','新路径','动作']];
 for(const [key,item] of before.sprites){
   const [c,i]=first.get(key),a=update(set,c,i);
   let {name,png}=item,group='unchanged';
   if(a){
     const rendered=draw(a,key);
     name=name.replace(/@p\d+_\d+\.png$/,rendered.tag+'.png');
     png=rendered.png;
     if(!item.png.equals(png)||item.name!==name){
       group=a.flight?'glide':isBench(c,i)?'bench':'recovery';
       replaced.add(key);tally[group]++;
     }
     checked.add(key);
   }
   rows.push([c.library||'Knight',c.name,i+1,item.name,name,group]);
   assert(!Object.hasOwn(files,name),name);files[name]=png;
 }
 for(const key of extraKeys){
   const [c,i]=first.get(key),a=update(set,c,i);
   const {tag,png}=draw(a,key);
   const name='Packs/'+before.slug+'/Stitchwork/'+stem(key)+tag+'.png';
   assert(!files[name]);files[name]=png;
   rows.push([c.library,c.name,i+1,'',name,'seafarer']);
 }
 for(const key of crossKeys){
    const a=crossSlash(set,key),name=crossPath(before.slug,key);
    files[name]=draw(a,key).png;tally.cross++;
    rows.push(['SpriteRenderer','Cross Slash',key.slice(-4),'',name,'cross']);
 }
 assert.equal(Object.keys(files).length,first.size+1+crossKeys.length);
 const filepath=path.join(out,filename(id));
 fs.writeFileSync(filepath,zipSync(files,{level:0,mtime:new Date(2026,11,16,0,0,0)}));
 const after=readPack(id);
 assert.equal(after.sprites.size,first.size);
 for(const [key,entry]of after.sprites){
   const a=before.sprites.get(key);
   assert(entry.png.equals(files[entry.name]),key);
   if(!extraKeys.has(key)&&!replaced.has(key)){
     assert(entry.name===a.name&&entry.png.equals(a.png),key);
   }
 }
 for(const entry of after.cross.values())assert(entry.png.equals(files[entry.name]));
 const clips=data.clips.filter(c=>c.frames.some(f=>replaced.has(spriteKey(c,f))));
 const report={id,name:style,version,previous:previous(id),slug:before.slug,file:filename(id),
   checked:checked.size,replaced:replaced.size,added:extraKeys.size,unchanged:before.sprites.size-replaced.size,clips:clips.length,
   ...tally,oldSHA256:before.sha256,sha256:after.sha256,bytes:fs.statSync(filepath).size};
 assert.equal(tally.glide,clips.filter(c=>/^Umbrella |^Updraft /.test(c.name)).reduce((n,c)=>n+c.frames.length,0));
 fs.writeFileSync(path.join(out,style+'_贴图映射.tsv'),'\uFEFF'+rows.map(r=>r.join('\t')).join('\r\n')+'\r\n');
 console.log(JSON.stringify(report));
 return report;
}
async function build(){
 fs.mkdirSync(out,{recursive:true});
 const packs=[];
 for(const id of ['base','boc'])packs.push(await buildOne(id));
 const report={version,game:data.gameVersion,clipCount:data.clips.length,
   frameCount:data.clips.reduce((n,c)=>n+c.frames.length,0),sprites:first.size,cross:crossKeys.length,packs};
 fs.writeFileSync(path.join(out,'版本比对.json'),JSON.stringify(report,null,2));
}
if(require.main===module)build().catch(e=>{console.error(e);process.exitCode=1});
module.exports={draw,buildOne};
