'use strict';
// Compare the isolated probe's readback with a build's motion manifest.
// Usage: node check-live.cjs export.json base-Live600.tsv
const fs=require('node:fs');
const assert=require('node:assert/strict');
const [manifest,tsv]=process.argv.slice(2);
if(!manifest||!tsv)throw Error('Expected export.json and base-Live600.tsv');
const stats=JSON.parse(fs.readFileSync(manifest,'utf8'));
const expected=new Set();
function add(name,frame) {
  for(const side of [0,1])expected.add([name,frame,side].join('\t'));
}
for(const [name,frames] of stats.motions) {
  for(let i=0;i<frames;i++){
    add(name,i);
    if(['Harpoon Antic','Harpoon Catch','Harpoon Catch Back'].includes(name))add(name+' [air]',i);
  }
}
for(const [name,n] of stats.tools||[]){
  for(let i=0;i<n;i++){add(name,i);add(name+' [air]',i)}
}
for(const [name,n] of stats.cloakless||[]){
  for(let i=0;i<n;i++){
    add('Cloakless/'+name,i);
    if(['Slash','SlashAlt','UpSlash'].includes(name))add('Cloakless/'+name+' [air]',i);
  }
}
const exits=[['Airborne',0],['Airborne',3],['Airborne',7],['Airborne',9],['Fall',0]];
if(stats.cloakless)for(const i of [0,3,7,9])exits.push(['Cloakless/Airborne',i]);
for(const [name,start] of exits){
  for(let i=0;i<3;i++)add(name+' [exit '+start+']',start+i);
}
const samples=expected.size;
assert.equal(samples,2*(stats.frames+stats.air+stats.exits));
let worst=1,average=0,lowest,changed=0;
for(const row of fs.readFileSync(tsv,'utf8').trim().split(/\r?\n/)){
  const fields=row.split('\t');
  const key=fields.slice(0,3).join('\t');
  assert(expected.delete(key),'Unexpected or duplicate row '+key);
  assert.equal(fields.length,10,key);
  const values=fields.slice(3).map(Number);
  assert(values.every(v=>Number.isInteger(v)&&v>=0),key);
  const [reference,rig,common,error,delta,mid,clipped]=values;
  assert(common>0&&common<=Math.min(reference,rig)&&mid>0,'Invisible or invalid '+key);
  assert.equal(clipped,0,'Clipped sample '+key);
  const iou=common/(reference+rig-common);
  // The old art is prefiltered. Edge pixels will not match one-for-one.
  assert(iou>=.94&&error/(3*common)<12,'Unexpected coverage or color '+key);
  assert(mid/rig>.75&&mid/rig<1.35,'Midpoint area '+key);
  average+=iou;
  if(iou<worst){worst=iou;lowest=key;}
  if(delta>0)changed++;
}
assert.equal(expected.size,0,'Missing sample '+expected.values().next().value);
console.log({samples,meanIoU:average/samples,minIoU:worst,lowest,changed});
