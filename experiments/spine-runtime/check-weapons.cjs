'use strict';
// Recompute axial distances from the measured polygons. Check the native
// renderer in both directions, including the five unnamed Witch cells.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {groups,modes,reference}=require('./weapon-spec.cjs');
const dir=path.resolve(process.argv[2]);
const read=f=>fs.readFileSync(path.join(dir,f),'utf8').trim();
const manifest=JSON.parse(read('export.json')),shapes=JSON.parse(read('ranges.json'));
const trace=JSON.parse(read('weapons.json')),log=read(process.argv.includes('--paged')?'paged-LapplandQA.log':'base-LapplandQA.log');
const multiplier=log.match(/Long needle multiplier ([\d.]+) ([\d.]+)/);
assert(multiplier,'Missing live tool multipliers');
const needle=multiplier.slice(1).map(Number);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const expected=new Map(),summary=[];
let count=0,held=0,charges=0,tips=0,overrides=0,minSpacing=Infinity;
for(const [id,name,route,frames,fps,lib,slots,ref,ratio] of manifest.weapons){
 const group=groups[id],profile=route?shapes[group][ref]:null;
 assert(group&&name&&!name.includes('Effect')&&fps>0);
 assert.equal(ref,reference(id,route));
 assert.equal(slots.length,frames);
 if(id===7&&name==='Revenge Slash')assert.equal(frames,7);
 const traces=trace.filter(t=>t.tag.startsWith(modes[id]+'/'+name+'/'));
 for(const [i,phases]of slots.entries()){
   assert(phases.includes(-1));
   for(const phase of phases){
     const q=phase===3?'air':'main',tag=[modes[id],name,i,q].join('/');
     const r=traces.find(t=>t.tag===tag);
     assert.equal(!!r,!!route,tag);
     let x=0,y=0,scaled=false;
     if(r){
       assert(r.visible>.98&&r.cross<.015&&r.drift<.05&&r.palmDiff<.02&&r.swing<1,tag+' grip');
       if(r.spare)minSpacing=Math.min(minSpacing,dist(r.center,r.spare));
       const custom=Array.isArray(profile.long),charged=route===9;
       let k=charged?[1.07,1]:custom?profile.long.map((s,j)=>s/profile.scale[j]):
          profile.long?(route===3?needle.slice().reverse():needle):[1,1];
       if(custom){assert(dist(ratio,k)<.0001);overrides++}
       const [ox,oy]=charged?[0,0]:(profile.pivot||profile.pos);
       const angle=charged?0:profile.angle,c=Math.cos(angle),s=Math.sin(angle);
       const u=r.goal[0]+ox*64,v=r.goal[1]+oy*64;
       const dx=(u*c+v*s)*(k[0]-1),dy=(v*c-u*s)*(k[1]-1);
       x=r.goal[0]+r.weight*(dx*c-dy*s);
       y=r.goal[1]+r.weight*(dx*s+dy*c);
       scaled=dist([x,y],r.goal)>.001;
       count++;
     }
     for(const side of [0,1]){
       const key=[id,name,i,q].join('-')+'/'+side;
       assert(!expected.has(key));expected.set(key,{r,x,y,route,scaled});
     }
   }
 }
 if(!profile||name.includes('Recovery')||name.endsWith(' Hook'))continue;
 let axis=0,dir=1;
 if(route===3||route===6)dir=-1;
 if([3,4,13,14].includes(route))axis=1;
 const points=profile.poly.length?profile.poly.flat():profile.parts.flatMap(p=>p.poly.flat());
 const reach=pts=>Math.max(...pts.map(p=>p[axis]*dir));
 for(const q of ['main','air']){
   const keys=traces.filter(t=>t.tag.endsWith('/'+q));
   if(!keys.length)continue;
   const support=reach(points),solved=reach(keys.filter(t=>t.weight===1).map(t=>t.tip));
   assert(Math.abs(support-solved)<.05,[group,name,q,support,solved].join(' '));
   summary.push([modes[id],name,q,support,solved]);
 }
}
assert(minSpacing>=20);
assert.equal(count,trace.length);
assert.equal(expected.size,2*manifest.weaponKeys);
let switches=0,shared=0;
for(const [key,row] of expected){
 const id=Number(key.split('-')[0]);
 if(id<9)continue;
 const base=expected.get((id===11?'7':'6')+key.slice(key.indexOf('-')));
 assert(base?.r&&row.r,'missing base for '+key);
 if(dist(base.r.goal,row.r.goal)>.01)switches++;
 else shared++;
}
assert(switches>0&&shared>0,'mode change coverage');
let maxGap=0,changed=0;
const lines=read('checks/weapon-pixels.tsv').split(/\r?\n/);
for(const line of lines){
 const [name,side,...s]=line.split('\t'),key=name+'/'+side;
 const row=expected.get(key);
 assert(row,'unknown or repeated '+key);expected.delete(key);
 const [a,b,mid,g,h,diff,delta,x,y,X,Y]=s.map(Number);
 assert(a>9000&&b>9000&&mid>a*.74&&mid<a*1.26,key+' area '+[a,b,mid]);
 if(row.r){
   assert(dist(row.r.tip,[x,y])<.02&&dist([row.x,row.y],[X,Y])<.02,key+' axes');
   assert(g>=0&&h>=0&&Math.max(g,h)<=9,key+' gap '+g+' '+h);
   maxGap=Math.max(maxGap,Math.sqrt(g),Math.sqrt(h));
   if(row.route===9)charges++;
   tips++;
 }
 assert.equal(diff!==0||a!==b,row.scaled,key+' extension');
 if(row.scaled)changed++;else held++;
}
assert.equal(expected.size,0);
assert(log.includes('Weapons '+lines.length+' tips '+tips+' scaled '+changed+' anonymous 20 charges '+charges));
assert(log.includes('TEST Finished')&&!log.includes('TEST Fail'));
assert(log.includes('Mode comparison '+switches+' changed '+shared+' shared'));
const clock=log.match(/Weapon clocks (\d+) mode switches OK/);
assert(clock&&Number(clock[1])>900);
console.log({tracks:manifest.weaponClips,frames:manifest.weaponFrames,poses:manifest.weaponKeys,samples:lines.length,
 tips,changed,held,charges,overrides,switches,shared,contours:summary.length,maxGap,minSpacing,
 visibility:Math.min(...trace.map(t=>t.visible)),clockUpdates:+clock[1]});
if(process.argv.includes('--table'))console.table(summary);
