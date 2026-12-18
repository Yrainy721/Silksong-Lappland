'use strict';
// Usage: node check-transitions.cjs <spine6071 root> [--compare]
// Source units are the exported 64 px/game unit, not monitor pixels.
// The ground report divides out intentional mirroring of the two blades.
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
const dir=p.resolve(process.argv[2]);
const read=name=>fs.readFileSync(p.join(dir,name),'utf8').replace(/^\uFEFF/,'').trim();
const table=name=>read(name).split(/\r?\n/).map(row=>row.split('\t'));
const log=read('paged-LapplandQA.log');
assert(log.includes('TEST Finished')&&!log.includes('TEST Fail'));
assert(log.includes('Badge activation, labels, compact mode and HUD hide OK'));
const badge=log.split(/\r?\n/).filter(s=>s.startsWith('Badge ')&&s.includes(' font '));
assert.equal(badge.length,2);
assert(/开\s*(?:→|>)\s*关|ON\s*(?:→|>)\s*OFF/.test(badge[0]));
assert(/关\s*(?:→|>)\s*开|OFF\s*(?:→|>)\s*ON/.test(badge[1]));
for(const name of ['on','off','small-on','small-off']){
 const pic=fs.readFileSync(p.join(dir,'checks/Shots','status-'+name+'.png'));
 assert.equal(pic.subarray(1,4).toString(),'PNG');assert(pic.length>1000);
}
const pivots=new Set([5,6,7,8,9,10,11,12,15]);
const absMax=(rows,i,n=1)=>Math.max(...rows.flatMap(r=>r.slice(i,i+n)));
function run(name,base=false){
 const q=table(name).map(r=>r.map(Number)),ids=new Set();
 assert.equal(q.length,1908);
 let extra=0,reversed=0,misdirected=0;
 for(const row of q){
   const [path,hz,dir,delay,phase,turns,wrong,depth]=row;
   assert(row.length===24&&row.every(Number.isFinite));
   assert(path>=0&&path<21&&[30,60,120].includes(hz)&&Math.abs(dir)===1);
   assert(phase>=0&&phase<([12,13,14,15].includes(path)?1:10));
   assert(Math.abs(delay)<=(pivots.has(path)?1:0));
   const expected=Number(pivots.has(path));
   reversed+=expected;extra+=Number(turns!==expected);misdirected+=Number(wrong!==0);
   let key=row.slice(0,5).join('/');assert(!ids.has(key));ids.add(key);
   if(base)continue;
   assert.equal(turns,expected,'mirror count '+key);
   assert.equal(wrong,0,'direction '+key);
   assert(depth<99,'tip below floor '+key);
   assert(row[14]*hz<355&&row[22]<1,'neck jumped '+key);
   assert(Math.max(row[8],row[9])<Math.max(26,2250/hz),'abrupt sword reversal '+key);
   if(path<5){
     assert(Math.max(...row.slice(16,20))<1,'foot or blade shifted on stop '+key);
     assert(Math.max(row[20],row[21])<2,'grip shifted on stop '+key);
   }
 }
 const peak=(lo,hi)=>{const set=q.filter(r=>r[1]===60&&r[0]>=lo&&r[0]<=hi);
   return {tipAtCut:absMax(set,16,2),footAtCut:absMax(set,18,2),palmAtCut:absMax(set,20,2),peakTip:absMax(set,8,2)};
 };
 return {paths:q.length,reversed,extra,misdirected,walk:peak(0,1),run:peak(2,4)};
}
const previous=process.argv.includes('--compare')?run('before/ground-on.tsv',true):null;
if(previous){assert.equal(previous.extra,864);assert(previous.run.tipAtCut>200);}
const enhanced=run('checks/ground-on.tsv'),basic=run('checks/ground-off.tsv');
for(const name of ['on','off'])assert(log.includes('Ground '+name+' paths 1908 ticks 293866 holds 5514 wrong flip count 0'));
const spans=table('checks/gates.tsv');
assert(spans.every(r=>['OK','Door','Atlas'].includes(r[0])));
const played=spans.filter(r=>r[0]==='OK');
assert.equal(played.reduce((n,r)=>n+Number(r[5]),0),2368);
const doors=new Map();
for(const r of spans.filter(q=>q[0]==='Door')){
 const name=r.slice(2,6).join('/');
 if(!doors.has(name))doors.set(name,[]);
 const list=doors.get(name);
 assert.equal(+r[1],list.length);
 list.push(+r[6]);
}
assert.equal(doors.size,128);
for(const [name,areas] of doors){
 assert.equal(areas.length,3);assert(areas[0]>100);
 assert(Math.max(...areas)-Math.min(...areas)<=2,name+' rebound area');
}
assert(log.includes('Gate updates 2368 paused 258 resolved 438 samples 258 doors 256 unbound 128 OK'));
console.log(JSON.stringify({previous,enhanced,basic,doorFrames:doors.size,playback:2368,paused:258,badge},null,2));
