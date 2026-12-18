'use strict';
// No project code is executed. Read local manifests, animation metadata and the release TSVs.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createHash}=require('node:crypto');
const join=path.join, exists=fs.existsSync;
const read=p=>fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'');
const json=p=>JSON.parse(read(p));
const check=(ok,message)=>{if(!ok)throw new Error(message)};
const pair={base:['默认','Lappland_Default'],boc:['典雅厄兆','Lappland_ElegantOmen']};
const languages={Knight:'猎人',Scythe:'收割者',Dagger:'漫游者','Drill Lance':'建筑师',Whip:'女巫',Shaman:'萨满',Warrior:'野兽',Seafarer:'Seafarer'};
const help=[
 'node inspect.cjs [--project 工程根目录] [--game 游戏目录] [--version 0.6.11] [--hash]',
 '  --find "Needolin"  按名称片段列出匹配项。--clip "Dash To Idle" 查看轨道或旧版原帧位。',
 '  --library Dagger   按完整库名、纹章英文代号或中文名筛选。单独使用会列出库内条目。',
 '  --runtime 目录      从 export.json 与 single.json 查询实时版动作。默认使用相应的 tmp/spine… 目录。',
 '  --hash             核验发布 ZIP。指定 --game 时另查实时三件套。不会启动游戏或写入文件。',
 '无参数时按最高可识别的输出版本报告。已安装的版本和启用状态单列。输出为 JSON。'
].join('\n');
function options(argv){
 const opt={};
 for(let i=0;i<argv.length;i++){
   const arg=argv[i];check(/^--(help|hash|project|game|runtime|version|library|find|clip)$/.test(arg),'未知参数 '+arg);
   const k=arg.slice(2);check(!(k in opt),'参数重复 '+arg);
   if(k==='help'||k==='hash')opt[k]=true;
   else {const value=argv[++i];check(value?.trim()&&!value.startsWith('--'),'缺少参数值 '+arg);opt[k]=value.trim()}
 }
 check(!(opt.find&&opt.clip),'--find 和 --clip 选一个');
 if(opt.version)check(/^\d+\.\d+\.\d+(?:\.\d+)?$/.test(opt.version),'版本号应为数字三或四段，例如 0.6.11');
 return opt;
}
function locate(opt){
 const candidates=opt.project?[opt.project]:[
   process.cwd(),join(process.cwd(),'SilksongMotion'),process.env.SILKSONG_MOTION_ROOT];
 const project=candidates.find(p=>p&&exists(join(p,'data/Lappland/motion.json'))&&exists(join(p,'scripts/lappland.cjs')));
 check(project,'未找到 SilksongMotion。请用 --project 指定工程根目录');
 return fs.realpathSync.native(path.resolve(project));
}
function install(game,version,warn,live=false){
 const file=join(game,'BepInEx/config/Stitchwork/packs.txt');
 const enabled=exists(file)?read(file).split(/\r?\n/).filter(l=>l.startsWith('+|')).map(l=>l.split('|')):null;
 const details={game,configFound:enabled!==null,enabledCount:enabled?.length??null,skins:{}};
 let on=0;
 for(const [id,[name,slug]]of Object.entries(pair)){
   const folder=join(game,'Packs',slug,'Stitchwork'),manifest=join(folder,'pack.json');
   const meta=exists(manifest)?json(manifest):null;
   const active=enabled===null?null:enabled.some(([,label,p])=>
       label==='Local/拉普兰德 · '+name&&p&&path.resolve(p).toLowerCase()===path.resolve(folder).toLowerCase());
   if(active)on++;
   details.skins[id]={version:meta?.version??null,enabled:active};
   if(meta&&(meta.name!=='拉普兰德 · '+name||meta.author!=='Local'))warn.push(name+' 的清单身份与项目不一致');
   if(live&&id==='boc'){
     if(meta||active)warn.push('检测到典雅厄兆，实时原皮版请勿混装旧皮肤');
   }else if(meta?.version!==version)warn.push(name+'的本机版本与所选输出不同或未安装');
 }
 if(!enabled)warn.push('未读取到游戏的 packs.txt。可用 --game 指定游戏根目录');
 else if(on!==1)warn.push('启用的拉普兰德服装数量异常，核实玩家选择及配置路径');
 return details;
}
async function digest(file){
 const hash=createHash('sha256');
 for await(const chunk of fs.createReadStream(file))hash.update(chunk);
 return hash.digest('hex').toUpperCase();
}
function mapping(folder,id){
 const [name,slug]=pair[id],f=join(folder,name+'_贴图映射.tsv');
 check(exists(f),'此版本没有所需的双皮肤映射表 '+f);
 const [header,...rows]=read(f).trimEnd().split(/\r?\n/);
 const cols=header.split('\t'),next=cols.indexOf('新路径'),action=cols.findIndex(n=>n==='动作'||n==='片段');
 check(next!==-1&&action!==-1&&cols[0]==='片段库','未知 TSV 格式 '+name);
 const prefix='Packs/'+slug+'/Stitchwork/Sprites/';
 const map=new Map();
 for(const row of rows){
   const cells=row.split('\t'),p=cells[next];
   check(p?.startsWith(prefix)&&!p.includes('..')&&!p.includes('\\'),'无效的映射路径 '+p);
   const tail=p.slice(prefix.length),m=tail.match(/^([^/]+)\/Clips\/([^/]+)\/([^/]+)@p(\d+)_(\d+)\.png$/);
   check(m||/^T2D\/[^/]+\.png$/.test(tail),'未知图层 '+tail);
   const key=m?m.slice(1,4).join('/').toLowerCase():tail.toLowerCase();
   check(!map.has(key),'重复贴图地址 '+key);
   map.set(key,{file:p,owner:cells[0],clip:cells[action],group:cells[cols.indexOf('分组')]||'',change:cells[cols.indexOf('变动')]||''});
 }
 return map;
}
function sourceClips(root,meta,maps,warn){
 const all=new Map(),used=new Set(),live=[];
 const data=join(root,'data/Lappland');
 const src=['extra','motion','scenes','seafarer','crest-guards'];
 if(meta.version.localeCompare('0.5.0','en',{numeric:true})>=0)src.push('hud-v5');
 if(meta.version.localeCompare('0.5.7','en',{numeric:true})>=0)src.push('lace057');
 const collection=json(join(data,'motion.json')).collection;
 for(const stem of src){
   const file=join(data,stem+'.json');
   if(!exists(file)){warn.push('索引缺失 '+stem);continue}
   const doc=json(file);
   if(doc.gameVersion!==meta.game)warn.push(stem+' 的游戏版本与发布清单不同');
   for(const c of doc.clips){
     if(stem==='lace057'&&c.name!=='Hornet Lift Lace')continue;
     const lib=c.library||'Knight',id=lib+'\t'+c.name;
     if(all.has(id))continue; // extra also includes the original Knight clips, with native indices.
     const slots=c.frames.map((f,i)=>({
       index:f.index??i,key:[f.coll||collection,c.name,f.sprite||f.id].join('/').toLowerCase(),
       event:!!f.event,step:!!f.step
     }));
     const info={library:lib,clip:c.name,kind:c.guard?'effect-body':'tk2d',
       fps:c.fps,wrap:c.wrap,loop:c.loop,positions:c.totalFrames??slots.length,slots};
     all.set(id,info);
     if(!slots.some(f=>maps.base.has(f.key)))continue;
     for(const f of slots)used.add(f.key);
     live.push(info);
   }
 }
 const count=live.reduce((n,c)=>n+c.slots.length,0);
 const missing=[...used].filter(k=>!maps.base.has(k));
 const unlinked=[...maps.base.keys()].filter(k=>!k.startsWith('t2d/')&&!used.has(k));
 const totals={clipRecords:live.length,namedSlots:count,addresses:used.size,missing:missing.length,unlinked:unlinked.length};
 if(missing.length||unlinked.length||meta.clipCount!==live.length||meta.frameCount!==count||meta.sprites!==used.size)
   warn.push('映射和原始索引未完全对应。以对应版本的 first、spriteKey 和新增数据源为准');
 const t2d=[...maps.base.keys()].filter(k=>k.startsWith('t2d/'));
 totals.t2d=t2d.length;
 const groups={cross:'Cross Slash',dive:'Dive',grab:'Grab'};
 let linked=0;
 for(const [field,clip] of Object.entries(groups)){
   const keys=t2d.filter(k=>maps.base.get(k).clip.toLowerCase()===field||
     (field==='cross'&&(!meta.dive||k.includes('cross_slash'))));
   if(meta[field]!=null&&meta[field]!==keys.length)warn.push('T2D '+field+' 数量与清单不同');
   linked+=keys.length;
   if(keys.length)live.push({library:'SpriteRenderer',clip,kind:'T2D',slots:keys.map(key=>({key}))});
 }
 if(linked!==t2d.length)warn.push('存在未识别的独立渲染图层，检查映射表');
 return {live,totals};
}
function lookup(live,opt,maps){
 const out=[],lower=s=>s.toLowerCase();
 for(const c of live){
   const alias=c.library.match(/^Hornet CrestWeapon (.+) Anim$/)?.[1]||c.library;
   const names=[c.library,alias,languages[alias]].filter(Boolean).map(lower);
   if(opt.library&&!names.includes(lower(opt.library)))continue;
   if(opt.clip&&lower(opt.clip)!==lower(c.clip))continue;
   if(opt.find&&!lower(c.clip).includes(lower(opt.find)))continue;
   const {slots,...info}=c,keys=[...new Set(slots.map(s=>s.key))];
   info.addresses=keys.length;
   if(c.kind!=='T2D'){
     info.namedSlots=slots.length;
     const seen=new Set(slots.map(s=>s.index));
     if(seen.size!==info.positions)info.outsideSelection0=Array.from({length:info.positions},(_,i)=>i).filter(i=>!seen.has(i));
   }
   if(opt.clip){
     if(c.kind!=='T2D')info.timeline=slots.map(s=>({index0:s.index,asset:keys.indexOf(s.key),event:s.event,step:s.step}));
     info.assets=keys.map((k,asset)=>{
       const a=maps.base.get(k),b=maps.boc.get(k);
       return {asset,ownerLibrary:a?.owner??null,group:a?.group||null,base:a?.file??null,boc:b?.file??null,
         changes:[a?.change??null,b?.change??null]};
     });
   }
   out.push(info);
 }
 return out;
}
// A packed skeleton and its scene atlas have different indices. Only use
// motion tracks from a local export whose rig hash matches this release.
function runtimeTracks(folder,meta,opt,warn){
 const file=join(folder,'export.json');
 if(!exists(file)){
   warn.push('没有对应的 export.json。请用 --runtime 指定完整工程的构建输出目录');
   return null;
 }
 const data=json(file),rig='BepInEx/plugins/LapplandMotionLive/LapplandDefault.lsr';
 check(meta.hashes[rig]&&meta.hashes[rig].toLowerCase()===data.sha256?.toLowerCase(),
   '骨架哈希不一致，拒绝把其他版本的动作索引套用到这个安装包');
 const crests={1:'猎人',2:'漫游者',3:'野兽',4:'萨满',5:'野兽',6:'建筑师',7:'女巫',8:'Seafarer',
               9:'建筑师',10:'建筑师',11:'女巫',12:'收割者'};
 const aliases={1:'Hunter',2:'Wanderer',3:'Beast',4:'Shaman',5:'Rage',6:'Architect',7:'Witch',8:'Seafarer',
                9:'Architect',10:'Architect',11:'Witch',12:'Reaper'};
 const rows=[];
 for(const bank of ['motions','tools','cloakless']){
   for(const [clip,frames,fps] of data[bank]||[])
     rows.push({bank,library:bank==='cloakless'?'Hornet Cloakless Anim':'Knight',clip,frames,fps});
 }
 for(const bank of ['attacks','extra','weapons','reaper']){
   for(const [id,clip,route,frames,fps,library] of data[bank]||[])
     rows.push({bank,library:library||(id===2?'Hornet CrestWeapon Dagger Anim':'Knight'),
       crest:crests[id],id,clip,route,frames,fps});
 }
 const single=join(folder,'single.json');
 if(data.extended&&exists(single)){
   const extra=json(single).extended;
   check(extra.length===data.extended&&extra.reduce((n,row)=>n+row[2],0)===data.extraSlots,'扩展动作索引不完整');
   for(const [library,clip,frames] of extra)rows.push({bank:'extended',library,clip,frames});
 }else if(data.extended)warn.push('缺少 single.json，结果不包括扩展动作');
 const matches=rows.filter(row=>{
   const alias=row.library.match(/^Hornet CrestWeapon (.+) Anim$/)?.[1];
   const ids=[row.library,alias,row.crest,aliases[row.id]].filter(Boolean).map(n=>n.toLowerCase());
   return (!opt.library||ids.includes(opt.library.toLowerCase()))&&
     (!opt.clip||row.clip.toLowerCase()===opt.clip.toLowerCase())&&
     (!opt.find||row.clip.toLowerCase().includes(opt.find.toLowerCase()));
 });
 return {tracks:rows.length,frames:rows.reduce((n,r)=>n+r.frames,0),matches};
}
async function inspectLive(root,folder,game,opt){
 const meta=json(join(folder,'文件校验.json')),warnings=[],problems=[];
 check(path.basename(folder)==='Lappland-'+meta.version,'输出目录与实时清单版本不一致');
 const keys=Object.keys(meta.hashes);
 const rig='BepInEx/plugins/LapplandMotionLive/';
 check(keys.length===meta.count&&['LapplandMotionLive.dll','LapplandDefault.lsr','LapplandPages.lpa'].every(
   file=>/^[a-f0-9]{64}$/i.test(meta.hashes[rig+file])),'实时文件清单缺失或不完整');
 const file='Silksong-Lappland-v'+meta.version+'-Default.zip',archive=join(folder,file);
 const status={file,exists:exists(archive),sha256Matches:null};
 if(!status.exists)problems.push('缺少实时版安装包');
 if(opt.hash&&status.exists){
   const sums=join(folder,'SHA256SUMS.txt');
   const rows=exists(sums)?read(sums).trim().split(/\r?\n/).map(l=>l.trim().split(/\s+\*?/)).filter(r=>r[1]===file):[];
   check(rows.length===1&&/^[a-f0-9]{64}$/i.test(rows[0][0]),'请提供同版 SHA256SUMS.txt');
   status.sha256Matches=await digest(archive)===rows[0][0].toUpperCase();
   if(!status.sha256Matches)problems.push('安装包 SHA-256 不匹配');
 }
 const report={project:root,output:folder,version:meta.version,format:'live',archives:{base:status},
   installed:game?install(path.resolve(game),meta.version,warnings,true):null,
   files:keys.length,bytes:meta.total,standaloneClips:keys.filter(k=>k.includes('/Clips/')&&k.endsWith('.png')).length,
   warnings,problems};
 if(report.installed){
   const folder=report.installed.game;
   const required=['LapplandMotionLive.dll','LapplandDefault.lsr','LapplandPages.lpa'];
   report.installed.runtime={};
   for(const file of required){
     const path=join(folder,rig,file),found=exists(path);
     const ok=opt.hash&&found?await digest(path)===meta.hashes[rig+file].toUpperCase():null;
     report.installed.runtime[file]={exists:found,sha256Matches:ok};
     if(!found||ok===false)warnings.push('缺失或版本不符 '+file);
   }
   if(exists(join(folder,'BepInEx/plugins/LapplandAir/LapplandAir.dll')))warnings.push('检测到旧版 LapplandAir');
 }
 if(opt.clip||opt.library||opt.find||opt.runtime){
   const where=opt.runtime||join(root,'tmp','spine'+meta.version.replace(/^0\./,'').replace(/\./g,''));
   const result=runtimeTracks(where,meta,opt,warnings);
   if(result){
     const {matches,...index}=result;report.index=index;report.matches=matches;
     if(!matches.length)warnings.push('实时索引没有匹配项，请另查场景图集和独立渲染层');
   }else problems.push('未执行实时动作查询');
 }
 console.log(JSON.stringify(report,null,2));
 if(problems.length)process.exitCode=2;
}
async function main(){
 const opt=options(process.argv.slice(2));
 if(opt.help){console.log(help);return}
 const root=locate(opt),dir=join(root,'output'),game=opt.game||process.env.SILKSONG_GAME_ROOT;
 const releases=fs.readdirSync(dir).filter(n=>/^Lappland-\d+\.\d+\.\d+(?:\.\d+)?$/.test(n)).sort((a,b)=>b.localeCompare(a,'en',{numeric:true}));
 const name=opt.version?'Lappland-'+opt.version:releases.find(n=>exists(join(dir,n,'文件校验.json'))||exists(join(dir,n,'版本比对.json')));
 if(name&&exists(join(dir,name,'文件校验.json')))return inspectLive(root,join(dir,name),game,opt);
 check(!opt.runtime,'--runtime 只适用于实时版');
 check(name&&exists(join(dir,name,'版本比对.json')),'没有找到版本比对清单，检查 --version 和 output 目录');
 const folder=join(dir,name),meta=json(join(folder,'版本比对.json'));
 check(name==='Lappland-'+meta.version,'版本目录与版本比对清单不一致');
 const warning=[],problem=[];
 const report={project:root,output:folder,version:meta.version,indexGameVersion:meta.game,installed:game?install(path.resolve(game),meta.version,warning):null,archives:{},warnings:warning,problems:problem};
 if(!opt.version&&name!==releases[0])warning.push('另有较新目录尚无版本比对清单 '+releases[0]);
 for(const [id,[style]]of Object.entries(pair)){
   const row=meta.packs.find(r=>r.id===id),file='拉普兰德_'+style+'_Stitchwork_'+meta.version+'.zip';
   const archive=join(folder,file);
   const status={file,exists:exists(archive),sha256Matches:null};
   report.archives[id]=status;
   if(!row||!status.exists){problem.push('缺少 '+id+' 的发布包或清单记录');continue}
   if(row.file&&row.file!==file)problem.push('清单中的包名与实际名称不一致 '+id);
   if(opt.hash){
     status.sha256Matches=(await digest(archive))===String(row.sha256).toUpperCase();
     if(!status.sha256Matches)problem.push('SHA-256 不匹配 '+id);
   }
 }
 const query=opt.clip||opt.library||opt.find;
 if(Object.values(pair).every(([style])=>exists(join(folder,style+'_贴图映射.tsv')))){
   const maps={base:mapping(folder,'base'),boc:mapping(folder,'boc')};
   if(maps.base.size!==maps.boc.size||[...maps.base.keys()].some(k=>maps.base.get(k).owner!==maps.boc.get(k)?.owner))
     problem.push('两套皮肤地址或首次归属库不一致');
   const {live,totals}=sourceClips(root,meta,maps,warning);
   report.index=totals;
   if(query){
     report.matches=lookup(live,opt,maps);
     if(!report.matches.length)warning.push('当前所选映射中没有匹配项，检查库名、原始索引和独立图层');
   }
 }else{
   (query?problem:warning).push('此版本无双套映射表。动作查询适用于 0.5.11 的索引格式');
 }
 console.log(JSON.stringify(report,null,2));
 if(problem.length)process.exitCode=2;
}
module.exports={mapping,sourceClips,lookup};
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
