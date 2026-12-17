'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {unzipSync}=require('fflate');
const {createHash}=require('node:crypto');
const {data,skipped,crest,spriteKey}=require('./lap-v4.cjs');
const {isMusic}=require('./lap-v4-music.cjs');
const version='0.4.0',previous='0.3.0';
const folder=v=>path.resolve(__dirname,'..','output','Lappland-'+v);
const styles={boc:'典雅厄兆',base:'默认'};
const keys=new Set(data.clips.flatMap(c=>c.frames.map(f=>spriteKey(c,f))));
const musicKeys=new Set(data.clips.filter(c=>isMusic(c.name)).flatMap(c=>c.frames.map(f=>spriteKey(c,f))));
function openPack(id,v=version,include=()=>true){
 const slug=id==='boc'?'Lappland_ElegantOmen':'Lappland_Default';
 const filepath=path.join(folder(v),'拉普兰德_'+styles[id]+'_Stitchwork_'+v+'.zip');
 const prefix='Packs/'+slug+'/Stitchwork/';
 const archive=fs.readFileSync(filepath);
 const files=unzipSync(archive,{filter:({name})=>name===prefix+'pack.json'||include(name)});
 const manifest=JSON.parse(Buffer.from(files[prefix+'pack.json']));
 assert.equal(manifest.name,'拉普兰德 · '+styles[id]);
 assert.equal(manifest.version,v);assert.equal(manifest.author,'Local');
 const sprites=new Map();
 for(const [name,raw]of Object.entries(files)){
   if(name===prefix+'pack.json')continue;
   assert(name.startsWith(prefix),name);
   const m=name.slice(prefix.length).match(/^Sprites\/([^/]+)\/Clips\/([^/]+)\/([^/@]+)@p(\d+)_(\d+)\.png$/);
   assert(m,name);
   const k=m.slice(1,4).join('/').toLowerCase();
   assert(keys.has(k)&&!sprites.has(k),k);
   const png=Buffer.from(raw.buffer,raw.byteOffset,raw.byteLength);
   assert.equal(png.readUInt32BE(),0x89504e47);
   const w=png.readUInt32BE(16),h=png.readUInt32BE(20),x=+m[4],y=+m[5];
   assert(x>=0&&y>=0&&x<w&&y<h&&w<1024&&h<1024,name);
   sprites.set(k,{png,x,y,w,h,name});
 }
 return {sprites,manifest,slug,filepath,sha256:createHash('sha256').update(archive).digest('hex').toUpperCase()};
}
function compare(id){
 const before=openPack(id,previous),after=openPack(id);
 assert.equal(before.sprites.size,keys.size);assert.equal(after.sprites.size,keys.size);
 const changed=new Set(),unchanged=new Set();
 for(const [key,item]of after.sprites){
   const old=before.sprites.get(key);
   (old.name===item.name&&old.png.equals(item.png)?unchanged:changed).add(key);
 }
 const musicChanged=[...musicKeys].filter(k=>changed.has(k)).length;
 if(id==='base')assert.equal(musicChanged,0);
 else assert.equal(musicChanged,musicKeys.size);
 const clips=data.clips.filter(c=>c.frames.some(f=>changed.has(spriteKey(c,f))));
 const crests=clips.filter(crest);
 assert.equal(crests.length,103);
 return {changed,stats:{id,name:styles[id],keys:after.sprites.size,clips:clips.length,changed:changed.size,unchanged:unchanged.size,
    crestClips:crests.length,changedMusicSprites:musicChanged,uniqueMusicSprites:musicKeys.size,sha256:after.sha256}};
}
const safe=value=>'"'+String(value).replaceAll('"','""')+'"';
function audit(){
 const results=Object.keys(styles).map(compare);
 const csv=[['动作库','原片段名','说明','播放帧数','片段内贴图数','原始帧率','典雅厄兆新图数','默认新图数','状态']];
 for(const c of data.clips){
   const ids=[...new Set(c.frames.map(f=>spriteKey(c,f)))];
   const n=results.map(a=>ids.filter(k=>a.changed.has(k)).length);
   csv.push([c.library||'Knight',c.name,c.label,c.frames.length,ids.length,c.fps,...n,n.some(Boolean)?'v0.4 更新':'沿用 v0.3']);
 }
 for(const c of skipped)csv.push(['Knight',c.name,'独立效果或物件',c.frames.length,0,c.fps,0,0,'保留原版']);
 const out=folder(version);
 fs.writeFileSync(path.join(out,'覆盖清单.csv'),'\uFEFF'+csv.map(row=>row.map(safe).join(',')).join('\r\n'));
 const report={version,previous,sprites:keys.size,musicClips:data.clips.filter(c=>isMusic(c.name)).length,
   musicFramePositions:data.clips.filter(c=>isMusic(c.name)).reduce((n,c)=>n+c.frames.length,0),packs:results.map(s=>s.stats)};
 fs.writeFileSync(path.join(out,'版本比对.json'),JSON.stringify(report,null,2));
 console.log(report);
}
if(require.main===module)audit();
module.exports={openPack,compare,styles,folder,keys,musicKeys,version,previous};
