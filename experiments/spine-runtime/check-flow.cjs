// node check-flow.cjs <output> [--compare]
// Replay the same probe with the v0.6.9 DLL to populate before/flow.tsv.
// Positions are in the actor's forward plane except for the mirrored head.
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(process.argv[2]), compare = process.argv.includes('--compare');
const file = (where,name) => fs.readFileSync(path.join(root,where,name+'.tsv'));
const rows = (where,name) => file(where,name).toString('utf8').trim().split(/\r?\n/);
const current = rows('checks','flow'), old = compare ? rows('before','flow') : null;
const jump = (a,b,k) => Math.hypot(a[k]-b[k],a[k+1]-b[k+1]);
const axis = (v,h,t) => Math.atan2(v[t+1]-v[h+1],v[t]-v[h]);
function turn(a,b,h,t){
    const d=axis(a,h,t)-axis(b,h,t);
    return Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))*180/Math.PI;
}
function parse(raw){
    const row=raw.split('\t'), name=row[7];
    row[7]='0';
    assert(row.length===36 && row.every(v=>v.length&&Number.isFinite(+v)),'invalid pose '+raw.slice(0,70));
    const v=row.map(Number);
    v.name=name;
    v.hit=name.includes('Slash');
    v.air=['Airborne','Hop','Fall','Double Jump'].includes(name);
    return v;
}
function scores(a,b){
    return [
        Math.max(jump(a,b,16),jump(a,b,20)),
        Math.max(jump(a,b,24),jump(a,b,26)),
        turn(a,b,22,26),jump(a,b,14)
    ];
}
// The first 65 ms of an immediate reverse run used to consult foot
// positions from an earlier, discarded stride. Compare against four seeds
// instead of requiring that one history-dependent sample to be reproduced.
function reverse(where){
    const boots=new Map(),seeds=new Set();
    let conflicts=0,peak=0;
    for(const line of rows(where,'reverse')){
        const values=line.split('\t').map(Number);
        assert(values.length===10&&values.every(Number.isFinite),'invalid reverse foot sample');
        const [hz,side,on,seed,tick,hash]=values;
        const name=[hz,side,on,tick].join('/');
        const address=name+'/'+seed;
        assert([0,3,6,9].includes(seed)&&!seeds.has(address),address);
        seeds.add(address);
        if(seed===0)boots.set(name,values);
        else{
            const first=boots.get(name);
            assert(first,'missing initial stride '+name);
            if(first[5]!==hash)conflicts++;
            peak=Math.max(peak,jump(first,values,6),jump(first,values,8));
        }
    }
    assert.equal(seeds.size,864);
    assert.equal(boots.size,216);
    return {boots,conflicts,peak};
}
const reverseRun=reverse('checks'),oldRun=compare?reverse('before'):null;
assert.equal(reverseRun.conflicts,0,'foot depends on previous history');
assert.equal(reverseRun.peak,0,'previous gait moved the new leg');
const counts=new Map(),paths=new Set(),ticks=new Map(),metrics={},crests=new Set();
let mirrors=new Map(),prior,control,guard=0,active=0,holds=0,reversed=0;
function measure(kind,a,b,p,q){
    const set=metrics[kind]??={before:[],after:[]};
    set.after.push(scores(a,b));
    if(compare)set.before.push(scores(p,q));
}
assert.equal(current.length,84796);
if(compare)assert.equal(old.length,current.length);
for(const [i,line] of current.entries()){
    const v=parse(line), u=prior, before=compare?parse(old[i]):null;
    const [id,c,route,hz,side,on,step,,dir,tick,key]=v;
    const test=[c,route,hz,side,on].join('/');
    const tag=test+'/'+step+'/'+tick;
    assert([30,60,120,144].includes(hz)&&Math.abs(side)===1&&Math.abs(dir)===1&&[0,1].includes(on),tag);
    if(!counts.has(id)){
        assert(!paths.has(test)&&!step&&!tick,tag);
        paths.add(test);counts.set(id,test);
    }
    assert.equal(counts.get(id),test);
    const frame=id+'/'+step;
    assert.equal(tick,ticks.get(frame)||0,tag);
    ticks.set(frame,tick+1);
    const mirror=[c,route,hz,on,step,tick].join('/');
    if(side<0)mirrors.set(mirror,v);
    else{
        const other=mirrors.get(mirror);
        assert(other&&other[8]===-dir&&other.name===v.name,tag);
        for(let j=14;j<36;j++)assert(Math.abs(v[j]-(j===14?-other[j]:other[j]))<.003,'mirror '+tag+' axis '+j);
        mirrors.delete(mirror);
    }
    if(v.hit){crests.add(c);active++;}
    if(compare){
        assert.equal(v.name,before.name,tag);
        for(let j=0;j<=10;j++)assert.equal(v[j],before[j],tag);
        const reverseKey=[hz,side,on,tick].join('/');
        if(route===7&&step===1){
            const reference=reverseRun.boots.get(reverseKey);
            assert(reference&&v[13]===reference[5],'inconsistent reverse foot '+tag);
            reversed++;
        }
        if(!(route===7&&step===1&&tick>0&&(tick+1)/hz<.065))
            assert.equal(v[13],before[13],'shoe '+tag);
        if(v.hit){
            assert.equal(v[12],before[12],'weapon and glove '+tag);
            for(let j=16;j<28;j++)assert.equal(v[j],before[j],'wrist, hilt or tip '+tag);
            if(!on)assert.equal(v[11],before[11],'base attack '+tag);
        }
    }
    // Exclude the intentional body roll, sprint and attack recoveries.
    if(!c&&[11,15,18].includes(route)&&v.air&&(v.name!=='Double Jump'||key<=1.3||key>=9.3)){
        assert(v[24]>55&&v[26]>55&&v[24]-v[18]>65&&v[26]-v[22]>65,'blade pointing away '+tag);
        guard++;
    }
    if(u&&id===u[0]&&on&&!tick){
        if(u.air&&v.name==='UpSlash')measure('up',v,u,before,control);
        if(u.hit&&!v.hit)measure(v.air?'airExit':'groundExit',v,u,before,control);
        if(u.hit&&v.hit)measure('combo',v,u,before,control);
        if(!c&&u[8]!==dir)measure('turn',v,u,before,control);
        if(u.name==='Dash'&&v.name==='Run')measure('dashExit',v,u,before,control);
    }
    prior=v;control=before;
}
for(const n of ticks.values())holds+=Math.min(n,2);
assert.equal(holds,13056);
assert.equal(paths.size,1712);
assert.equal(mirrors.size,0);
assert.deepEqual([...crests].sort((a,b)=>a-b),[1,2,3,4,5,6,7,8,12]);
// Protect the independent attack-only, reach and equipment matrices too.
if(compare){
    for(const n of ['six','six-gear','impact']){
        assert(file('checks',n).equals(file('before',n)),n+' attack-only replay changed');
    }
    for(const n of ['six-joins','impact-joins']){
        const after=rows('checks',n),baseline=rows('before',n);
        assert.equal(baseline.length,after.length,n);
        for(let i=0;i<after.length;i++){
            const a=after[i].split('\t'),b=baseline[i].split('\t'),tag=n+' '+i;
            if(n==='six-joins'){
                assert.deepEqual(a.slice(0,8),b.slice(0,8),tag);
                if(a[7]==='1')assert.equal(a[9],b[9],tag+' weapon');
                assert.equal(a[10],b[10],tag+' shoe');
            }else{
                assert.deepEqual(a.slice(0,7),b.slice(0,7),tag);
                assert.deepEqual(a.slice(16,18),b.slice(16,18),tag+' weapon/foot contact');
            }
        }
    }
}
const round=x=>Math.round(x*10)/10;
function summary(set,n){
    const nums=set.map(v=>v[n]);
    return [round(nums.reduce((s,v)=>s+v,0)/nums.length),round(Math.max(...nums))];
}
const report={paths:paths.size,ticks:current.length,holds,guard,active};
for(const [kind,n] of [['up',0],['up',2],['airExit',1],['groundExit',1],['combo',3],['turn',1],['dashExit',1]]){
    const {before,after}=metrics[kind];
    const name=kind+['Wrist','Tip','NearDegrees','Head'][n];
    report[name]={cuts:after.length,after:summary(after,n)};
    if(compare)report[name].before=summary(before,n);
}
assert.equal(guard,2592);
assert.equal(active,30296);
assert.equal(report.upNearDegrees.cuts,360);
assert(report.upNearDegrees.after[1]<12,'near sword reversed into upslash');
assert(report.upWrist.after[1]<24,'wrist jumped into upslash');
assert(report.airExitTip.after[1]<40&&report.groundExitTip.after[1]<30,'recovery snap');
assert(report.turnTip.after[1]<24&&report.dashExitTip.after[1]<16,'turn or dash snap');
if(compare){
    for(const [name,item] of Object.entries(report)){
        if(!item.after)continue;
        assert(item.after[0]<item.before[0]&&item.after[1]<item.before[1],name+' transition');
    }
}
if(compare)assert.equal(reversed,1944);
report.history={seeds:64,samples:864,conflicts:reverseRun.conflicts,worstOffset:round(reverseRun.peak)};
if(compare)Object.assign(report.history,{previousConflicts:oldRun.conflicts,previousWorstOffset:round(oldRun.peak)});
console.log(report);
