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
