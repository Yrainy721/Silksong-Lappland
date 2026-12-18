'use strict';
// Cross-check the isolated Unity readback against the measured contour and
// the solved weapon UV. The visible-pixel test is an additional sanity check,
// not by itself proof that the nearest painted pixel belongs to the blade.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]);
const read=name=>fs.readFileSync(path.join(root,name),'utf8').trim();
const data=JSON.parse(read('export.json'));
const shapes=JSON.parse(read('ranges.json'));
const traces=JSON.parse(read('reach.json'));
const expected=new Map();
const routes=['','NormalSlashObject','AlternateSlashObject','UpSlashObject','DownSlashObject',
 'AltDownSlashObject','WallSlashObject','DashStab','DashStabAlt','ChargeSlash','RecoilStab'];
const converted=read(process.argv.includes('--paged')?'paged-LapplandQA.log':'base-LapplandQA.log');
const multiplier=converted.match(/Long needle multiplier ([\d.]+) ([\d.]+)/);
assert(multiplier,'Missing in-game reach factors');
const k=multiplier.slice(1).map(Number);
assert(k.every(f=>f>=1&&f<2)&&Math.max(...k)>1);
const summary=[];
assert.equal(traces.length,data.attackFrames+data.attackAir);
for(const [id,name,route,frames] of data.attacks){
  const crest=id===1?'Hunter':'Wanderer';
  const profile=shapes[crest][routes[route]];
  const rows=traces.filter(t=>t.tag.startsWith(crest+'/'+name+'/'));
  assert.equal(rows.filter(t=>t.tag.endsWith('/main')).length,frames);
  for(const r of rows){
    const key=[id,name,r.i,r.tag.split('/').pop()].join('-');
    assert(r.drift<.05&&r.palmDiff<.02&&r.visible>.98&&r.cross<.015,key);
    for(const side of [0,1]){
      assert(!expected.has(key+'/'+side));
      expected.set(key+'/'+side,{r,profile,route});
    }
  }
  if(name.includes('Recover'))continue;
  const axis=[3,4,5].includes(route)?1:0;
  const sign=[3,6].includes(route)?-1:1;
  const leading=p=>sign*p[axis];
  const support=Math.max(...profile.poly.concat((profile.parts||[]).flatMap(c=>c.poly)).flat().map(leading));
  const groups=['main','air'].map(s=>rows.filter(r=>r.tag.endsWith('/'+s))).filter(g=>g.length);
  for(const group of groups){
    const reference=Math.max(...group.filter(r=>r.weight===1).map(r=>leading(r.tip)));
    assert(Math.abs(reference-support)<2.5,crest+'/'+name+' '+reference+' vs '+support);
    summary.push([crest,name,group[0].tag.split('/').pop(),+support.toFixed(2),+reference.toFixed(2)]);
  }
}
let changed=0,held=0,maxGap=0;
const samples=read('checks/attack-pixels.tsv').split(/\r?\n/);
for(const line of samples){
  const [id,side,...rest]=line.split('\t');
  const key=id+'/'+side,entry=expected.get(key);
  assert(entry,'Missing or duplicate '+key);
  expected.delete(key);
  const {r,profile,route}=entry;
  const [area,longArea,midArea,plainGap,longGap,difference,midDifference,x,y,X,Y]=rest.map(Number);
  assert(area>9000&&longArea>9000&&midArea>area*.78&&midArea<area*1.25,key+' area');
  assert(plainGap>=0&&longGap>=0&&Math.max(plainGap,longGap)<=9,key+' pixel gap');
  maxGap=Math.max(maxGap,Math.sqrt(plainGap),Math.sqrt(longGap));
  const adjust=profile.long===true&&r.weight>0;
  const factors=adjust?(route===3?[k[1],k[0]]:k):[1,1];
  const [sx,sy]=profile.pos;
  const [dx,dy]=[x+sx*64,y+sy*64],c=Math.cos(profile.angle),s=Math.sin(profile.angle);
  const lx=(dx*c+dy*s)*(factors[0]-1),ly=(dy*c-dx*s)*(factors[1]-1);
  const ax=x+r.weight*(c*lx-s*ly),ay=y+r.weight*(s*lx+c*ly);
  assert(Math.hypot(X-ax,Y-ay)<.05&&Math.hypot(x-r.tip[0],y-r.tip[1])<.05,key+' axis transform');
  if(adjust){
    assert(difference>0||area!==longArea,key+' failed to respond');
    changed++;
  }else{
    assert(difference===0&&area===longArea,key+' unexpected reach');
    held++;
  }
}
assert.equal(expected.size,0);
assert(converted.includes('Two independent charged colliders and release OK'));
assert(converted.includes('TEST Finished')&&!converted.includes('TEST Fail'));
assert(converted.includes('Attacks '+samples.length+' missed 0 extended '+changed+' fixed '+held+' guarded '+samples.length));
const matched=converted.match(/Crest clocks (\d+) matched Reaper frames (\d+)/);
assert(matched&&Number(matched[1])>300&&Number(matched[2])>=47);
console.log({tracks:data.attackClips,poses:traces.length,samples:samples.length,changed,held,
  damageContours:summary.length,maxGap,minimumHandVisibility:Math.min(...traces.map(t=>t.visible)),
  timedUpdates:Number(matched[1]),matchedReaper:Number(matched[2])});
if(process.argv.includes('--table'))console.table(summary);
