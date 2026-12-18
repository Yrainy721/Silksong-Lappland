'use strict';
// Cross-check exported hand/weapon geometry against independent game
// profiles and the pixels returned by the isolated title-scene probe.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]);
const text=name=>fs.readFileSync(path.join(dir,name),'utf8').trim();
const read=name=>JSON.parse(text(name));
const log=text(process.argv.includes('--paged')?'paged-LapplandQA.log':'base-LapplandQA.log');
const data=read('export.json'),profiles=read('ranges.json'),{trace,spins}=read('crests.json');
const groups=['','','','Warrior','Shaman','Rage'];
const refs=['','NormalSlashObject','AlternateSlashObject','UpSlashObject','DownSlashObject',
 'AltDownSlashObject','WallSlashObject','DashStab','DashStabAlt','ChargeSlash','RecoilStab','Spin','Spin'];
const game=log.match(/Long needle multiplier ([\d.]+) ([\d.]+)/);
assert(game&&+game[1]>1);
const measured=game.slice(1).map(Number);
const all=new Map(),summary=[];
let count=0,landing=0,angles=0;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function segmentDistance(p,a,b){
 const x=b[0]-a[0],y=b[1]-a[1];
 const t=Math.min(1,Math.max(0,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y)));
 return dist(p,[a[0]+t*x,a[1]+t*y]);
}
for(const [id,name,route,frames,fps,lib,slots] of data.extra){
 const group=groups[id],spin=route>=11;
 assert.ok(group&&!name.includes('Effect')&&slots.length===frames&&fps>0);
 const shape=route&&profiles[route===12?'Rage':group][refs[route]];
 const poly=shape&&(shape.poly[0]||shape.parts[0].poly[0]);
 const framesByPhase=new Map();
 if(id===4&&shape)assert(shape.travel[1]>0&&shape.travel[1]<=.5);
 for(const [i,phases] of slots.entries()){
   assert(phases.includes(-1));
   for(const phase of phases){
     const q=phase===-1?'main':phase===3?'air':'p'+phase;
     if(q.startsWith('p')){assert(id===4&&name==='BindCharge Ground Land'&&i<3);landing++}
     const tag=[group,name,i,q].join('/');
     const list=(spin?spins:trace).filter(t=>t.tag===tag);
     assert.equal(list.length,spin?2:route?1:0,tag);
     count+=list.length;
     for(const t of list){
       assert(t.drift<.05&&dist(t.tip,t.goal)<.05,tag+' endpoint');
       if(spin){
         assert(t.ratio>.9&&t.ratio<1.1,tag+' projection');
         assert(Math.min(...poly.map((a,j)=>segmentDistance(t.tip,a,poly[(j+1)%poly.length])))<.05,tag+' perimeter');
       }else{
         assert(t.palmDiff<.02&&t.swing<1&&t.visible>.98&&t.cross<.015,tag+' grip');
         if(t.spare)assert(dist(t.spare,t.center)>=20,tag+' hand spacing');
       }
       const factor=spin?shape.long:shape.long===true?(route===3?[measured[1],measured[0]]:measured):[1,1];
       const x=t.tip[0]+shape.pos[0]*64,y=t.tip[1]+shape.pos[1]*64;
       const c=Math.cos(shape.angle),s=Math.sin(shape.angle);
       const dx=(x*c+y*s)*(factor[0]-1),dy=(y*c-x*s)*(factor[1]-1);
       const ax=(factor[0]-1)*t.axis[0]+(factor[1]-1)*t.axis[2],ay=(factor[0]-1)*t.axis[1]+(factor[1]-1)*t.axis[3];
       assert(dist([ax,ay],[(dx*c-dy*s)*t.weight,(dx*s+dy*c)*t.weight])<.01,tag+' local axes');
     }
     if(!framesByPhase.has(q))framesByPhase.set(q,[]);
     framesByPhase.get(q).push(list[0]);
     const extend=spin||(shape.long===true&&list[0]?.weight>0);
     for(const side of [0,1]){
       const key=[id,name,i,q].join('-')+'/'+side;
       assert(!all.has(key));all.set(key,{n:list.length,extend});
     }
   }
 }
 if(spin){
   const turns=framesByPhase.get('main').map(t=>t.roll);
   for(let j=1;j<turns.length;j++){
     const a=(turns[j]-turns[j-1]+360)%360;
     assert(a<=121&&a>=39.99,name+' reverse jump');
     angles++;
   }
 }else if(route&&!name.includes('Recovery')){
   const axis=route===3||route===4?1:0,sign=route===3||route===6?-1:1;
   const max=pts=>Math.max(...pts.map(p=>sign*p[axis]));
   for(const [q,rows]of framesByPhase){
     const expected=max(poly),actual=max(rows.filter(r=>r.weight===1).map(t=>t.tip));
     assert(Math.abs(expected-actual)<.05,name+' support');
     summary.push([group,name,q,expected,actual]);
   }
 }
}
assert.equal(count,trace.length+spins.length);
assert.equal(all.size,data.extraKeys*2);
assert.equal(landing,9);
const rows=text('checks/crest-pixels.tsv').split(/\r?\n/);
let changed=0,maxGap=0,checked=0;
for(const line of rows){
 const [id,side,...values]=line.split('\t');
 const key=id+'/'+side;
 const row=all.get(key);
 assert(row,'unexpected or duplicate '+key);
 all.delete(key);
 const [a,b,mid,g,h,difference,delta,n]=values.map(Number);
 assert(a>9000&&b>9000&&mid>a*.72&&mid<a*1.28,key+' area');
 assert.equal(n,row.n);
 assert(g>=0&&h>=0&&g<=9&&h<=9,key+' pixel gap '+g+'/'+h);
 checked+=n;
 maxGap=Math.max(maxGap,Math.sqrt(g),Math.sqrt(h));
 assert.equal(difference!==0||a!==b,row.extend,key+' extension');
 if(row.extend)changed++;
}
assert.equal(all.size,0);
assert(log.includes('Rage switch, channel continuity and release OK'));
assert(log.includes('TEST Finished')&&!log.includes('TEST Fail'));
const spans=log.match(/Extra (\d+) samples tips (\d+) extended (\d+) travel (\d+) spin (\d+) error ([\d.]+)/);
assert(spans&&+spans[1]===rows.length&&+spans[2]===checked&&+spans[3]===changed&&+spans[4]>=14&&+spans[5]===spins.length*5&&+spans[6]<.002);
const clocks=log.match(/Beast and Shaman clocks (\d+)/);
assert(clocks&&+clocks[1]>650);
console.log({tracks:data.extraClips,frames:data.extraFrames,poses:data.extraKeys,landing,mirrored:rows.length,
 tips:checked,extended:changed,maxGap,directional:summary.length,angles,
 minHandVisibility:Math.min(...trace.map(t=>t.visible)),discTravel:+spans[4],
 spinSamples:+spans[5],maxSpinError:+spans[6],clockUpdates:+clocks[1]});
if(process.argv.includes('--table'))console.table(summary);
