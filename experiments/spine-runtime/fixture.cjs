'use strict';
// Non-artwork test vectors prepared separately from the DLL. The test probe
// creates only inert transforms, with the game's measured axes/positions.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=path.resolve(process.argv[2]);
const read=file=>JSON.parse(fs.readFileSync(path.join(out,file),'utf8'));
const shapes=read('ranges.json'),keys=read('reach.json'),build=read('export.json');
const refs=['','NormalSlashObject','AlternateSlashObject','UpSlashObject','DownSlashObject',
 'AltDownSlashObject','WallSlashObject','DashStab','DashStabAlt','ChargeSlash','RecoilStab'];
const rows=[];
for(const rec of keys){
 const [crest,name,i,q]=rec.tag.split('/'),id=crest==='Hunter'?1:2;
 const motion=build.attacks.find(a=>a[0]===id&&a[1]===name);
 const route=motion[2],source=shapes[crest][refs[route]];
 assert(source&&rec.drift<.05&&rec.palmDiff<.02,rec.tag);
 assert(rec.swing<1,rec.tag+' excessive bending');
 if(rec.spare)assert(Math.hypot(rec.center[0]-rec.spare[0],rec.center[1]-rec.spare[1])>=20,rec.tag+' hand spacing');
 rows.push([id,name,i,q,route,refs[route],...source.scale,...source.pos,source.long===true?1:0,...rec.goal,...rec.axis,rec.weight,...rec.center].join('\t'));
}
assert.equal(rows.length,build.attackFrames+build.attackAir);
const dir=path.join(out,'checks');
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'strikes.tsv'),rows.join('\n')+'\n');
console.log('Checked '+rows.length+' grips and tip coordinates');

// Warrior, rage overrides and Shaman. Test native clips (including Knight
// aliases), attach inert probes by the actual transform names, and check
// every solved tip on both sides. Special non-attack poses have no target.
const {trace,spins}=read('crests.json'),newRows=[];
const groups=['','','','Warrior','Shaman','Rage'];
for(const [id,name,route,count,fps,lib,slots] of build.extra){
 const group=groups[id],spin=route===11||route===12;
 const ref=spin?'Spin':refs[route];
 const p=route?shapes[route===12?'Rage':group][ref]:{name:'-',scale:[1,1],pos:[0,0]};
 assert(p&&slots.length===count&&fps>0,group+'/'+name);
 if(spin)assert(p.long.every(x=>Math.abs(x-1.1)<.0001));
 if(id===4&&route)assert(p.travel[1]>0);
 for(const [i,phases]of slots.entries())for(const phase of phases){
   const variant=phase===-1?'main':phase===3?'air':'p'+phase;
   const tag=[group,name,i,variant].join('/');
   const ends=(spin?spins:trace).filter(t=>t.tag===tag);
   assert.equal(ends.length,spin?2:route?1:0,tag);
   for(const t of ends){
     assert(t.drift<.05,tag+' tip');
     if(!spin){
       assert(t.palmDiff<.02&&t.swing<1&&t.visible>.98&&t.cross<.015,tag+' grip');
       if(t.spare)assert(Math.hypot(t.center[0]-t.spare[0],t.center[1]-t.spare[1])>=20,tag+' hand spacing');
     }
   }
   newRows.push([id,name,i,variant,route,p.name,...p.scale,...p.pos,ref||'-',lib,
    spin?2:p.long===true?1:0,ends.length,...ends.flatMap(e=>[...e.goal,...e.axis,e.weight])].join('\t'));
 }
}
assert.equal(newRows.length,build.extraKeys);
fs.writeFileSync(path.join(dir,'crests.tsv'),newRows.join('\n')+'\n');
console.log('Prepared '+newRows.length+' Beast/Shaman poses, '+trace.length+' strikes, '+spins.length+' spinning blades');
