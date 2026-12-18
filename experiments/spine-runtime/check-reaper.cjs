'use strict';
// Verify the submitted Unity vertices, actual effect pixels, and the
// independently transformed material points. No source images required.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]);
const read=file=>fs.readFileSync(path.join(root,file),'utf8').trim();
const json=f=>JSON.parse(read(f));
const lines=f=>read('checks/'+f+'.tsv').split(/\r?\n/).map(s=>s.split('\t'));
const build=json('export.json'),profiles=json('ranges.json').Reaper;
const trace=json('reaper.json'),log=read(process.argv.includes('--paged')?'paged-LapplandQA.log':'base-LapplandQA.log');
const mult=log.match(/Long needle multiplier ([\d.]+) ([\d.]+)/);
assert(mult,'No in-game Longneedle multiplier');
const tool=mult.slice(1).map(Number);
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const raw=new Map(trace.map(t=>[t.tag,t]));
assert.equal(raw.size,trace.length);
const keys=new Map(),samples=new Map(),summary=new Map(),hands=new Map();
function scaled(goal,p,route,weight){
 if(route===9||!p.long)return goal;
 const [u,v]=p.pos,[x,y]=[goal[0]+u*64,goal[1]+v*64];
 const [kx,ky]=Array.isArray(p.long)?p.long.map((n,i)=>n/p.scale[i]):
    route===3?[tool[1],tool[0]]:tool;
 const c=Math.cos(p.angle),s=Math.sin(p.angle);
 const dx=(c*x+s*y)*(kx-1),dy=(-s*x+c*y)*(ky-1);
 return [goal[0]+weight*(dx*c-dy*s),goal[1]+weight*(dx*s+dy*c)];
}
function target(knots,t){
 const j=knots.findIndex(p=>p[0]>=t);
 assert(j>0&&j<knots.length);
 const a=knots[j-1],b=knots[j],mix=(t-a[0])/(b[0]-a[0]);
 return [1,2,3].map(i=>a[i]*(1-mix)+b[i]*mix);
}
for(const [id,name,route,n,fps,lib,slots,ref,ratio,guide,hand]of build.reaper){
 assert(id===12&&n===slots.length&&fps>0&&!name.includes('Effect')&&!name.includes('Bundle'));
 const p=route?profiles[ref]:null;
 if(route===9){
   assert.deepEqual(p.clock.sequence.map(f=>f.t),[0,1,2,3,4,5]);
   assert.equal(p.clock.fps,25);assert.equal(guide.start,4);
   assert.deepEqual(p.clock.sequence[0].colliders,['slash 01','slash behind']);
   assert.equal(p.clock.sequence[5].colliders.length,0);
 }
 for(const [i,modes]of slots.entries())for(const mode of modes){
   const q=mode===3?'air':'main',tag=['Reaper',name,i,q].join('/');
   const r=raw.get(tag);assert.equal(Boolean(r),Boolean(route),tag);
   if(r){
     assert(r.side===hand&&r.visible>.98&&r.cross<.015&&r.swing<1&&r.drift<.05&&r.palmDiff<.01,tag);
     assert(name==='Wall Slash'?!r.spare:r.spare&&d(r.spare,r.center)>20,tag+' wrist spacing');
     raw.delete(tag);
   }
   for(const side of [0,1])keys.set('12-'+[name,i,q].join('-')+'/'+side,{r,route,p});
   if(!guide||i!==0)continue;
   let lit=route===9?p.clock.sequence.filter(k=>k.colliders.length).map(k=>k.t):
     p.frames.flatMap((f,j)=>f.ink?[j]:[]);
   if(route===7){
     // Only the detached floor wake remains on this frame.
     assert.equal(lit.pop(),3);assert(p.frames[3].ink.box[1]>120&&p.frames[2].event!=null);
   }
   if(!summary.has(name))summary.set(name,{samples:0,base:0,long:0,blade:0,skew:0});
   assert.equal(guide.rate,route===9?p.clock.fps:p.fps);
   for(const tick of lit)for(const u of [.025,.25,.5,.75,.975]){
     const [x,y,w]=target(guide.knots,tick+u);
     for(const side of [0,1])for(const gear of [0,1]){
       const k=[name,q,tick,u,side,gear].join('/');
       const expect=gear?scaled([x,y],p,route,w):[x,y];
       assert(!samples.has(k),k);
       samples.set(k,expect);
     }
   }
 }
}
assert.equal(raw.size,0);assert.equal(keys.size,2*build.reaperKeys);
let worstPose=0,gripShift=0,worstFX=0,worstBlade=0,worstTarget=0,contacts=0,changes=0;
for(const [id,side,...str] of lines('reaper-keys')){
 const k=id+'/'+side,row=keys.get(k);assert(row,k);keys.delete(k);
 const [normal,mid,longer,x,y,g,h,X,Y,G,H,near,far]=str.map(Number);
 assert(normal>9000&&mid>normal*.72&&mid<normal*1.28&&longer>9000,k+' area');
 if(row.r){
   const {r,p,route}=row;
   worstPose=Math.max(worstPose,d([x,y],r.tip),d([X,Y],scaled(r.goal,p,route,r.weight)));
   gripShift=Math.max(gripShift,d([g,h],[G,H]),d([g,h],r.center));
   worstBlade=Math.max(worstBlade,Math.sqrt(near),Math.sqrt(far));
   assert(near<=9&&far<=9&&worstPose<.05&&gripShift<.05,k+' key '+[near,far,worstPose,gripShift]);
   if(d([x,y],[X,Y])>.01)changes++;
 }
}
assert.equal(keys.size,0);
for(const [name,mode,...str]of lines('reaper-effects')){
 const [tick,u,side,gear,skew,x,y,g,h,pixels,gap,blade]=str.map(Number);
 const k=[name,mode,tick,u,side,gear].join('/');
 const expected=samples.get(k);assert(expected,k);samples.delete(k);
 const pair=[name,mode,tick,u,side].join('/');
 if(!gear)hands.set(pair,[g,h]);
 else {gripShift=Math.max(gripShift,d([g,h],hands.get(pair)));hands.delete(pair);}
 const deviation=d([x,y],expected);
 const entry=summary.get(name),field=gear?'long':'base';
 entry[field]=Math.max(entry[field],Math.sqrt(gap));
 entry.blade=Math.max(entry.blade,Math.sqrt(blade));
 entry.samples++;if(skew)entry.skew++;
 worstTarget=Math.max(worstTarget,deviation);
 worstFX=Math.max(worstFX,Math.sqrt(gap));worstBlade=Math.max(worstBlade,Math.sqrt(blade));
 assert(pixels>30&&gap<=9&&blade<=9&&deviation<.12&&gripShift<.05,k+' contact '+[gap,blade,deviation,gripShift]);
 contacts++;
}
assert.equal(hands.size,0);assert.equal(samples.size,0);
assert.equal(summary.size,9);assert(contacts>700&&changes>60);
assert(log.includes('Reaper effects '+contacts+' missing 0 off 0'));
const result=log.match(/Reaper keys (\d+) tips (\d+) clock (\d+) clipped 0 stale 0/);
assert(result&&+result[1]===build.reaperKeys*2&&+result[2]===trace.length*2&&+result[3]>200);
assert(log.includes('TEST Finished')&&!log.includes('TEST Fail'));
console.log({tracks:build.reaperClips,frames:build.reaperFrames,poses:build.reaperKeys,keys:build.reaperKeys*2,
 clock:+result[3],changes,contacts,worstFX,worstBlade,worstTarget,worstPose,gripShift,
 minHand:Math.min(...trace.map(t=>t.visible)),minSpacing:Math.min(...trace.filter(t=>t.spare).map(t=>d(t.spare,t.center)))});
if(process.argv.includes('--table'))console.table(Object.fromEntries(summary));
