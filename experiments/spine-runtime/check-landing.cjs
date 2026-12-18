'use strict';
// node check-landing.cjs <output directory> [--compare]
// Landmarks are sampled from Unity's rendered mesh at 64 px/game unit.
// The optional control is the same isolated probe running against 0.6.7.1.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]),compare=process.argv.includes('--compare');
const read=name=>fs.readFileSync(path.join(dir,name),'utf8').replace(/^\uFEFF/,'').trim();
const rows=name=>read(name).split(/\r?\n/).map(s=>s.split('\t'));
const note=read('paged-LapplandQA.log');
for(const result of ['Landing paths 168 samples 37840 holds 1056','Stances 888',
                    'Lock handoff 2052 held 132 hidden 132','TEST Finished'])assert(note.includes(result),result);
assert(!note.includes('TEST Fail'));
const old=compare?rows('before/landing.tsv'):null;
const cases=rows('checks/landing.tsv');
assert.equal(cases.length,37840);
if(old)assert.equal(old.length,cases.length);
const groups=new Map(),air=new Set(['Airborne','Fall','Hop','Double Jump']);
const step=(a,b)=>Math.hypot(a[7]-b[7],a[8]-b[8]);
const round=n=>Math.round(n*100)/100;
let flight=0,peak=0,maxIdle=0,span=0;
const touch={};
for(let i=0;i<cases.length;i++){
 const row=cases[i],id=row.slice(0,4).join('/');
 const [r,hz,face,on,tick]=row.map(Number),clip=row[5];
 assert(r>=0&&r<14&&[30,60,120].includes(hz)&&Math.abs(face)===1&&[0,1].includes(on));
 assert(row.length===11&&row.every((x,k)=>k===5?x.length>0:Number.isFinite(+x)));
 if(!groups.has(id))groups.set(id,[]);
 const list=groups.get(id),prev=list.at(-1);assert.equal(list.length,tick);list.push(row);
 if(old){
   assert.deepEqual(old[i].slice(0,7),row.slice(0,7));
   assert.deepEqual(old[i].slice(9),row.slice(9),'head displacement '+id);
 }
 if(air.has(clip)){
   if(old)assert.equal(step(row,old[i]),0,'changed flight '+id);
   flight++;continue;
 }
 const d=step(row,prev),norm=d*hz/60;
 peak=Math.max(peak,norm);
 assert(norm<12,'tail snap '+id+' '+clip+' '+tick);
 if(r===0&&face===1&&on===1&&clip==='Land'&&+row[6]===0){
   touch[hz]={px:round(d)};
   if(old){
      const before=step(old[i-1],old[i]);touch[hz].before=round(before);
      assert(before>45&&d<.25*before);
   }
 }
 if(['Idle','Idle Windy','Idle Rest'].includes(clip)&&+row[6]>.6*hz)maxIdle=Math.max(maxIdle,norm);
}
assert.equal(groups.size,168);assert.equal(flight,4188);
assert.equal(Object.keys(touch).length,3);assert(maxIdle<.3);
for(const [id,q] of groups){
 const [r,hz]=id.split('/').map(Number);
 if(![0,1,2,3,4,5,6,7,12,13].includes(r))continue;
 const y=q.filter(a=>/^Idle( Windy)?$/.test(a[5])&&+a[6]>.6*hz).map(a=>+a[8]);
 assert(y.length>=2*hz);
 const swing=Math.max(...y)-Math.min(...y);
 assert(swing>2&&swing<8,'idle sway '+id);
 span=Math.max(span,swing);
}
const stance=rows('checks/stance.tsv'),ref=compare?rows('before/stance.tsv'):null;
const keep=new Set(['Roar Lock','Wound','Idle Hurt NoNeedle']);
const armed=new Set(['Idle','Idle Windy','Idle Rest','Stun']);
let converted=0;
const clips=new Set(),keys=new Set();
assert.equal(stance.length,888);
for(let i=0;i<stance.length;i++){
 const q=stance[i],[name,k,t,dir,accents,live,a,b,area,source]=q;
 assert(q.length===10&&source.endsWith('#'+name));
 const id=q.slice(0,5).join('/');assert(!keys.has(id));keys.add(id);
 assert([0,.5].includes(+t)&&Math.abs(+dir)===1&&[0,1].includes(+accents));
 if(+t===0&&+accents)assert(+area>12000);
 if(keep.has(name)){
    assert.equal(+live,0);
    if(ref)assert.deepEqual(q,ref[i],'native frame changed '+id);
 }else{
    assert(+live===1&&+a>117&&+a<139&&+b>115&&+b<136,'missing or shortened sword '+id);
    if(!armed.has(name)){
       converted++;clips.add(name);
       if(ref)assert.equal(+ref[i][5],0);
    }
 }
 if(ref){
   assert.deepEqual(q.slice(0,5),ref[i].slice(0,5));assert.equal(source,ref[i][9]);
 }
}
assert.equal(clips.size,12);assert.equal(converted,504);
console.log(JSON.stringify({paths:groups.size,flight,landing:touch,peakPer60:round(peak),idleStep:round(maxIdle),
  idleHeight:round(span),stanceSamples:stance.length,armedClips:clips.size,armedSamples:converted},null,2));
