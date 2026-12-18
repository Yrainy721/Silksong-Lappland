'use strict';
// Coverage is checked by the actual exported sprite addresses, including
// the three exit phases. The five anonymous Witch cells have no old PNG.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [dest,game]=process.argv.slice(2);
if(!dest||!game)throw Error('Usage: node check-pack.cjs <output directory> <game directory>');
const plan=JSON.parse(fs.readFileSync(path.join(dest,'export.json'),'utf8'));
if(plan.extended&&!process.argv.includes('--offline'))throw Error('The single outfit build has no Air overlay. Use check-single.cjs for the runtime or --offline against the 0.5.11 baseline.');
const covered=new Set(plan.airAddresses);
const clips=[...plan.motions,...plan.tools,...plan.cloakless];
assert.equal(clips.length,plan.clips);
assert.equal(clips.reduce((n,x)=>n+x[1],0),plan.frames);
assert.equal(plan.tools.length,11);
assert.equal(plan.cloakless.length,9);
let base;
for(const [id,slug]of [['base','Lappland_Default'],['boc','Lappland_ElegantOmen']]){
 const data=fs.readFileSync(path.join(game,'Packs',slug,'Stitchwork','LapplandAir-052.bin'));
 assert.equal(data.readUInt32LE(0),0x3541504c);
 const available=new Set(),missing=[];
 let bytes=0,exits=0,offset=8;
 for(let i=0;i<data.readUInt32LE(4);i++){
  const len=data.readUInt16LE(offset);offset+=2;
  const key=data.toString('utf8',offset,offset+len).toLowerCase();offset+=len;
  const w=data.readUInt16LE(offset),h=data.readUInt16LE(offset+2);
  const size=data.readUInt32LE(offset+8);offset+=12;
  assert.equal(data.readUInt32BE(offset),0x89504e47,key);
  assert.equal(data.readUInt32BE(offset+16),w,key);
  assert.equal(data.readUInt32BE(offset+20),h,key);
  bytes+=w*h*4;offset+=size;
  assert(!available.has(key),key);available.add(key);
  if(key.startsWith('~'))exits++;
  if(!covered.has(key))missing.push(key);
 }
 assert.equal(offset,data.length);assert.equal(available.size,287);
 assert.equal(exits,plan.exits);
 assert.deepEqual(missing,[]);
 if(base)assert.deepEqual(base,available);
 else base=available;
 console.log({id,air:available.size-exits,exits,rgbaBytes:bytes,missing:missing.length});
 if(process.argv.includes('--offline'))continue;
 const text=file=>fs.readFileSync(path.join(dest,id+'-'+file),'utf8');
 const qa=text('LapplandQA.log'),log=text('BepInEx.log');
 assert(qa.includes('Sprite compatibility '+id+' 287 cache 0/24/0 restore OK'));
 assert(qa.includes('TEST Finished')&&!qa.includes('TEST Fail'));
 assert(log.includes('Loading [Lappland Motion Live 0.6.5]'));
 assert(!/Loading \[Lappland Air |External Lappland Air|Keeping the installed sprite pack|Sprite air variants unavailable/.test(log));
 if(id==='boc'){
    assert(qa.includes('Other outfit inactive')&&!log.includes('Motion bank ready:'));
 }else{
    assert(qa.includes('Sprint returns 30 OK')&&qa.includes('Cloakless/Sprint returns 24 OK'));
    const updates=[...qa.matchAll(/Player clock (\d+) updates, misses (\d+)/g)];
    assert.equal(updates.length,2);
    for(const [,n,m] of updates)assert(+n>100&&+m===0);
 }
}
