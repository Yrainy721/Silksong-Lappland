'use strict';
// Usage: node check-single.cjs <spine6071> [--plain]. Compare Unity's native
// playback with the same bank in a fully registered 0.5.11 reference run.
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
const root=p.resolve(process.argv[2]),paged=!process.argv.includes('--plain'),tag=paged?'paged':'base';
const text=file=>fs.readFileSync(p.join(root,file),'utf8').replace(/^\uFEFF/,'').trim();
const rows=file=>text(file).split(/\r?\n/).map(s=>s.split('\t'));
const data=file=>JSON.parse(text(file));
const report=text(tag+'-LapplandQA.log');
assert(/TEST Finished/.test(report)&&!/TEST Fail/.test(report));
const out=data('export.json'),manifest=data(tag==='paged'?'paged.json':'stage.json');
const counts=data('single.json'),files=Object.keys(manifest.hashes);
const tracks=out.clips+out.attackClips+out.extraClips+out.weaponClips+out.reaperClips+out.extended;
const frames=out.frames+out.attackFrames+out.extraFrames+out.weaponFrames+out.reaperFrames+out.extraSlots;
assert.equal(tracks,472);assert.equal(frames,2791);
assert.equal(counts.omit.length+counts.leave.length,5512);
assert.equal(counts.omit.length,2115);
assert.equal(files.length,manifest.count);
assert(!files.some(f=>/ElegantOmen|LapplandAir|boc\.png|LiveProbe|LapplandQA/i.test(f)));
assert.equal(files.filter(f=>f.includes('/Clips/')).length,paged?606:3397);
assert.equal(files.filter(f=>f.includes('/T2D/')).length,50);
assert.equal(manifest.hashes['BepInEx/plugins/LapplandMotionLive/LapplandDefault.lsr'],out.sha256);
let lowest=1,maxColor=0;
if(paged){
 assert(report.includes('Page restore and reapply 4014 OK'));
 assert(report.includes('Shared atlas 2791 missing 0 geometry 0 colors 0'));
 const ref=rows('checks/control-pages.tsv'),actual=rows('checks/loaded-pages.tsv');
 assert.equal(actual.length,2791);assert.equal(actual.length,ref.length);
 assert.equal(new Set(actual.map(a=>a.slice(0,4).join('/'))).size,2791);
 for(let i=0;i<actual.length;i++){
   const a=actual[i];assert.deepEqual(a.slice(0,4),ref[i].slice(0,4));
   assert(a[6]-a[5]<=Math.max(2,a[6]*.018)&&+a[8]<=5,a.slice(0,4).join('/'));
   lowest=Math.min(lowest,+a[7]);maxColor=Math.max(maxColor,+a[8]);
 }
 assert.equal(data('pages.json').sha256,manifest.hashes['BepInEx/plugins/LapplandMotionLive/LapplandPages.lpa']);
}
function verify(a,b,n,columns,keyCount){
 let baseline=rows(a),actual=rows(b);
 assert.equal(baseline.length,n);assert.equal(actual.length,n);
 for(let i=0;i<n;i++){
   let label=actual[i].slice(0,keyCount).join('/');assert.equal(label,baseline[i].slice(0,keyCount).join('/'));
   for(const k of columns)assert.equal(+actual[i][k],+baseline[i][k],label+' column '+k);
 }
}
verify('control-Live600.tsv',tag+'-Live600.tsv',2122,[4,7,8,9],3);
verify('checks/extended-reference.tsv','checks/extended-native.tsv',1898,[4,5],4);
assert(report.includes('Extended tracks 151 frames 1898 missing 0 cropped 0 invisible 0'));
assert(report.includes('Player clock 5102 updates, misses 0')&&report.includes('Player clock 259 updates, misses 0'));
assert(report.includes('Sequences 108 ticks 11504 frozen 1146'));
const ticks=rows('checks/motion-native.tsv'),by=new Map();
assert.equal(ticks.length,11504);
for(const r of ticks){
 let label=r.slice(0,4).join('/');
 if(!by.has(label))by.set(label,[]);
 let q=by.get(label);assert.equal(q.length,+r[4]);q.push(r);
 assert(r.slice(6).every(v=>Number.isFinite(+v)));
}
assert.equal(by.size,108);
const maximum={30:0,60:0,120:0};let switches=0;
for(const [name,q] of by){
 let [part,hz,side,offset]=name.split('/').map(Number);
 assert([30,60,120].includes(hz)&&Math.abs(side)===1&&Math.abs(offset)<=1);
 let edge=0;
 for(let k=1;k<q.length;k++){
    const prev=q[k-1],cur=q[k];
    let step=Math.hypot(cur[10]-prev[10],cur[11]-prev[11]);
    if(part<4){
      assert.equal(+cur[8],+cur[9],name+' unexpected direction');
      if(prev[9]!==cur[9]){edge++;assert(step<1,name+' pivot pop');}
      maximum[hz]=Math.max(maximum[hz],step);
      assert(step*hz<=560,name+' rapid head jump');
    }else if(part===8&&prev[5]==='Slash'&&cur[5]==='Airborne'){
      assert(step<1,name+' slash handoff');
    }
 }
 if(part<4){assert.equal(edge,1,name+' duplicate flip');switches++;}
 if((part===5||part===6)&&hz===60){
    const tails=q.filter(r=>r[5]==='Airborne'||r[5]==='Double Jump').map(r=>Number(r[12]));
    assert(Math.max(...tails)-Math.min(...tails)>7,'no follow-through');
 }
}
assert.equal(switches,72);
console.log(JSON.stringify({tracks,frames,files:files.length,bytes:manifest.total,paged,lowest,maxColor,steps:ticks.length,paths:by.size,switches,maximum},null,2));
