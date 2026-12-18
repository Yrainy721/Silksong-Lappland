'use strict';
// node check-impact.cjs <live output> [--compare]. For a comparison run
// the same ImpactProbe against v0.6.7.2 and save the three TSVs in before/.
// --preserve instead checks Reaper and Wanderer against v0.6.8, byte for byte.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(process.argv[2]);
const compare = process.argv.includes('--compare');
const preserve = process.argv.includes('--preserve');
assert(!(compare && preserve),'choose one baseline');
const ids = [3,4,5,6,7,12,13,22,23,25,28,29,38,15,16,20,31,32,36,40,58];
const rows = (dir,file) => fs.readFileSync(path.join(root,dir,file+'.tsv'),'utf8').trim().split(/\r?\n/).map(s=>s.split('\t'));
const length = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const joint = (a,n) => a.slice(15+ids.indexOf(n)*4,19+ids.indexOf(n)*4).map(Number);
const round = v => Math.round(v*100)/100;
const peak = table => Math.max(...table.map(a=>Number(a[13])));
const samples=rows('checks','impact'),joins=rows('checks','impact-joins');
const left=(compare||preserve)?rows('before','impact'):[],prior=compare?rows('before','impact-joins'):[];
assert.equal(samples.length,4768);assert.equal(joins.length,512);
if(preserve){
    assert.equal(samples.length,left.length);
    for(const file of ['impact-joins','impact-pairs']){
        const bytes=dir=>fs.readFileSync(path.join(root,dir,file+'.tsv'));
        assert(bytes('checks').equals(bytes('before')),file+' changed since v0.6.8');
    }
}
if(compare){
    assert.equal(samples.length,left.length);
    assert.equal(joins.length,prior.length);
}
const seen=new Map(),paths=new Map();
let touched=0,unchanged=0,maxShift=0,linkError=0;
for(const [i,r] of samples.entries()){
    const [id,name,variant,route,,side,key,part,shape,hand,boot,held,feet,x,y]=r;
    const tag=[id,name,variant].join('/'),address=[tag,side,key,part].join('/');
    assert(!seen.has(address),address);seen.set(address,r);
    assert.equal(r.length,15+ids.length*4);
    assert(r.slice(3).every(s=>s!==''&&Number.isFinite(+s)),address);
    assert(+held>=100&&+feet===16,'anchors '+address);
    if(side%2){
        const mirror=seen.get([tag,side-1,key,part].join('/'));
        assert(mirror&&+x===-mirror[13]&&+y===+mirror[14],'facing '+address);
        assert.deepEqual(r.slice(15),mirror.slice(15),'pose '+address);
    }
    const active=(id==='2'||id==='12')&&route!=='0'&&side<2;
    if(!paths.has(tag))paths.set(tag,{active,shift:0,last:0,changed:0});
    if(!compare&&!preserve)continue;
    const old=left[i];
    assert.deepEqual(r.slice(0,8),old.slice(0,8),'order '+address);
    assert.equal(hand,old[9],'weapon / hand '+address);
    assert.equal(boot,old[10],'boot '+address);
    // Hunter accents joined this matrix in 0.6.9. Its geometry and
    // gesture coverage are also checked independently in check-six.cjs.
    const hunter=id==='1'&&side<2;
    if(!hunter&&(preserve||!active)){
        assert.deepEqual(r,old,'unexpected change '+address);
        unchanged++;
        continue;
    }
    for(const ix of [20,22,23,25,36,38])
        assert.deepEqual(joint(r,ix),joint(old,ix),'anchor '+ix+' '+address);
    for(const [a,b] of [[12,13],[13,22],[28,29],[29,38],[15,16],[16,20],[31,32],[32,36]]){
        const error=Math.abs(length(joint(r,a),joint(r,b))-length(joint(old,a),joint(old,b)));
        linkError=Math.max(linkError,error);
        assert(error<.004,'link '+a+' '+address);
    }
    if(side==='0'&&active){
        const q=paths.get(tag),shift=length([x,y],old.slice(13,15));
        q.shift=Math.max(q.shift,shift);q.last=shift;
        maxShift=Math.max(maxShift,shift);
        if(shape!==old[8])q.changed++;
    }
    if(shape!==old[8]&&active)touched++;
}
const active=[...paths.entries()].filter(([,q])=>q.active);
const moves=new Set(active.map(([k])=>k.split('/').slice(0,2).join('/')));
assert.equal(paths.size,50);assert.equal(active.length,28);assert.equal(moves.size,20);
if(compare){
    for(const [name,q] of active){
        assert(q.shift>7&&q.shift<20&&q.changed>4,'accent '+name);
        assert(q.last<.002,'residue '+name);
    }
    assert.equal(unchanged,2592);
}
let joinsOff=0;
const replay=new Set();
for(const [i,r] of joins.entries()){
    const tag=r.slice(0,7).join('/');
    assert(!replay.has(tag),tag);
    replay.add(tag);
    assert.equal(r.length,19);
    assert(r.slice(7).every(s=>s!==''&&Number.isFinite(+s)),tag);
    assert(['30','60','120','144'].includes(r[1]),'display rate '+tag);
    const active=r[3]==='1',combo=r[6].startsWith('Slash');
    if(!active)joinsOff++;
    if(!compare)continue;
    const old=prior[i];
    assert.deepEqual(r.slice(0,7),old.slice(0,7),'replay '+tag);
    assert.equal(r[16],old[16],'active weapon on cut '+tag);
    assert.equal(r[17],old[17],'boot on cut '+tag);
    if(!active)assert.deepEqual(r,old,'unaccented cut '+tag);
    if(!combo)assert.equal(r[18],old[18],'residue after exit '+tag);
    if(active)assert(+r[13]<=+old[13]+1.5,'larger transition jump '+tag);
}
const wrist=rows('checks','impact-pairs');
assert.equal(wrist.length,15264);
let gripError=0;
if(compare){
    const baseline=rows('before','impact-pairs');
    assert.equal(wrist.length,baseline.length);
    for(const [i,r] of wrist.entries()){
        assert.equal(r.length,7);
        assert.deepEqual(r.slice(0,3),baseline[i].slice(0,3));
        for(let j=3;j<7;j++){
            const gap=Math.abs(+r[j]-baseline[i][j]);
            assert(gap<=.0011,'wrist / hilt drift, tick '+i+' component '+j);
            gripError=Math.max(gripError,gap);
        }
    }
}
const on=rows=>rows.filter(r=>r[3]==='1');
const movement=rows=>on(rows).filter(r=>!r[6].startsWith('Slash'));
assert.equal(joinsOff,256);
const report={attacks:moves.size,tracks:active.length,samples:samples.length,paths:paths.size,handoffs:joins.length,
    ticks:wrist.length,maxJoin:round(peak(on(joins))),maxMovementJoin:round(peak(movement(joins)))};
if(compare){
    Object.assign(report,{maxWristError:+gripError.toFixed(4),touched,unchanged,maxShift:round(maxShift),maxLinkError:+linkError.toFixed(4),
        previousMaxJoin:round(peak(on(prior))),previousMaxMovementJoin:round(peak(movement(prior)))});
}
if(preserve){
    assert.equal(unchanged,4128);
    Object.assign(report,{preserved:unchanged,identicalJoins:joins.length,identicalTicks:wrist.length});
}
console.log(JSON.stringify(report,null,2));
