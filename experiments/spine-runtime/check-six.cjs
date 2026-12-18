'use strict';
// node check-six.cjs <output> [--compare]. Use the exact same probe with
// the 0.6.8 game plugin for the three before/six*.tsv files.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),compare=process.argv.includes('--compare');
const rows=(name,dir='checks')=>fs.readFileSync(path.join(root,dir,name+'.tsv'),'utf8').trim()
    .split(/\r?\n/).map(r=>r.split('\t'));
const read=(name,count)=>{
    const r=rows(name),old=compare?rows(name,'before'):[];
    assert.equal(r.length,count,name);
    if(compare)assert.equal(old.length,count,name+' baseline');
    return [r,old];
};
const [gear,beforeGear]=read('six-gear',15568);
const [bones,beforeBones]=read('six',3892);
const [cuts,beforeCuts]=read('six-joins',16884);
const finite=r=>r.every(x=>x!==''&&Number.isFinite(+x));
const digits=x=>+x.toFixed(4);
const label=r=>r.slice(0,3).join('/');
const address=r=>r.slice(0,8).join('/');
const crest={1:'Hunter',3:'Beast',4:'Shaman',5:'Beast',6:'Architect',7:'Witch',8:'Seafarer',
    9:'Architect',10:'Architect',11:'Witch'};
const tracks=new Map(),index=new Map(),report={};
let gearChanges=0,holds=0,flat=0,changed=0;
for(const [i,r] of gear.entries()){
    const [id,name,variant,route,fps,mode,frame,part,mesh,hand,shoe,scaled,x,y,wrap,start]=r;
    const key=address(r),tag=label(r);
    assert.equal(r.length,16,key);
    assert(crest[id]&&['air','main'].includes(variant)&&finite(r.slice(3,14)),key);
    assert(+fps>0&&+mode>=0&&+mode<=3&&+part>=0&&+part<=3&&+frame>=0,key);
    assert(['Loop','LoopSection','Once'].includes(wrap)&&Number.isInteger(+start),key);
    assert(!index.has(key),'duplicate '+key);
    index.set(key,r);
    if(!tracks.has(tag)){
        const main=route!=='0',support=!main&&!/Bind|Taunt|Idle/.test(name);
        const totals=report[crest[id]]??={attacks:0,support:0,control:0,air:0};
        totals[main?'attacks':support?'support':'control']++;
        if((main||support)&&variant==='air')totals.air++;
        tracks.set(tag,{active:main||support,spin:route==='11'||route==='12',count:[0,0,0,0],
            changed:0,peak:0,last:0});
    }
    const q=tracks.get(tag);
    assert.equal(q.count[mode]++,+frame*4+ +part,'clock '+key);
    if(mode%2){
        const other=r.slice(0,8);
        other[5]--;
        const mirror=index.get(address(other));
        assert(mirror&&+x===-mirror[12]&&+y===+mirror[13],'mirror '+key);
    }
    if(part==='2')holds++;
    if(hand!==scaled){
        assert(part==='2'&&mode<2&&route!=='0','unexpected extension '+key);
        gearChanges++;
    }
    if(!compare)continue;
    const old=beforeGear[i];
    assert.equal(key,address(old),'reordered sample '+key);
    assert.deepEqual([hand,shoe,scaled,wrap,start],[old[9],old[10],old[11],old[14],old[15]],'anchor / equipment '+key);
    if(mode>=2||!q.active){
        assert.deepEqual(r,old,'F8 off or non-attack changed '+key);flat++;
    }else{
        if(mesh!==old[8]){q.changed++;changed++;}
        const delta=Math.hypot(x-old[12],y-old[13]);
        q.peak=Math.max(q.peak,delta);
        q.last=delta;
        if(q.spin)assert.equal(delta,0,'spin core '+key);
    }
}
assert.equal(tracks.size,164);
assert.equal(gearChanges,950);
assert.equal(holds,3892);
assert.equal(Object.keys(report).length,6);
const all=Object.values(report),sum=field=>all.reduce((n,q)=>n+q[field],0);
assert.deepEqual([sum('attacks'),sum('support'),sum('control'),sum('air')],[104,31,29,29]);
for(const [tag,q] of tracks){
    assert(q.count.every(n=>n===q.count[0]&&n>0&&n%4===0),'incomplete '+tag);
    if(!compare||!q.active)continue;
    assert(q.changed>0&&q.peak<20&&(q.spin||q.peak>2),'missing or excessive accent '+tag);
    if(/\/(Slash(Alt)?( Old)?|UpSlash|Wall Slash|Slash_Charged(_Loop)?|Needle Art Attack|Revenge Slash|.* Tear|Hook Cancel|Down[Ss]pike Recovery)\//.test(tag)){
        assert(q.last<.002,'end of stroke '+tag);
    }
}

// A matching shoe, glove or sword mesh alone would not catch a disconnected
// elbow. Compare both links of each chain in the solved skeleton as well.
const ids=[3,4,5,6,7,12,13,22,23,25,28,29,38,15,16,20,31,32,36,40,58];
const joint=(r,n)=>r.slice(15+ids.indexOf(n)*4,19+ids.indexOf(n)*4).map(Number);
const length=(r,a,b)=>{
    const p=joint(r,a),q=joint(r,b);
    return Math.hypot(p[0]-q[0],p[1]-q[1]);
};
let linkError=0;
const keys=new Set();
for(const [i,r] of bones.entries()){
    const key=address(r),sample=index.get(key);
    assert(!keys.has(key)&&sample&&r[5]==='0'&&r.length===15+4*ids.length,key);
    keys.add(key);
    assert(finite(r.slice(3))&&+r[11]>=100&&+r[12]===16,'incomplete pose '+key);
    assert.deepEqual(r.slice(8,11),sample.slice(8,11),'mesh '+key);
    assert.deepEqual(r.slice(13,15),sample.slice(12,14),'head '+key);
    if(!compare)continue;
    const old=beforeBones[i];
    assert.equal(address(old),key);
    if(!tracks.get(label(r)).active)assert.deepEqual(r,old,'control '+key);
    for(const n of [20,22,23,25,36,38]){
        assert.deepEqual(joint(r,n),joint(old,n),'wrist / hilt / ankle '+key+' '+n);
    }
    for(const [a,b] of [[12,13],[13,22],[28,29],[29,38],[15,16],[16,20],[31,32],[32,36]]){
        const e=Math.abs(length(r,a,b)-length(old,a,b));
        linkError=Math.max(linkError,e);
        assert(e<.004,'link '+key+' '+a);
    }
}

const tests=new Map(),cases=new Set(),byPath=new Map();
let gripError=0,peakCut=0,oldPeak=0,reduced=0,unaccented=0,exits=0;
for(const [i,r] of cuts.entries()){
    const [n,desc,hz,face,on,step,tick,hit,mesh,hand,shoe,,,jump]=r;
    const key=r.slice(0,7).join('/');
    assert(r.length===18&&finite(r.slice(2)),key);
    assert(['30','60','120','144'].includes(hz)&&['1','-1'].includes(face),key);
    assert(['0','1'].includes(on)&&['0','1'].includes(step)&&['0','1'].includes(hit),key);
    const tag=[desc,hz,face,on].join('/');
    if(!tests.has(n)){
        assert(!cases.has(tag),'duplicate replay '+tag);
        cases.add(tag);tests.set(n,{tag,count:[0,0]});
        byPath.set(desc,1+(byPath.get(desc)||0));
    }
    const test=tests.get(n);
    assert.equal(tag,test.tag,key);
    assert.equal(+tick,test.count[step]++,key);
    if(step==='0')assert.equal(hit,'1',key);
    if(!compare)continue;
    const old=beforeCuts[i];
    assert.deepEqual(r.slice(0,8),old.slice(0,8),'replay '+key);
    if(on==='0'){
        assert.deepEqual(r,old,'F8 off '+key);unaccented++;continue;
    }
    for(let j=14;j<18;j++){
        const gap=Math.abs(r[j]-old[j]);
        assert(gap<=.0011,'hilt relative to hand '+key);gripError=Math.max(gripError,gap);
    }
    if(hit==='1')assert.equal(hand,old[9],'in-flight weapon '+key);
    if(hit==='1'||!desc.includes('/Airborne/'))assert.equal(shoe,old[10],'foot contact '+key);
    if(step==='1'&&tick==='0'){
        assert(+jump<=+old[13]+.01,'larger cut '+key);
        if(+jump<+old[13]-.01)reduced++;
        if(hit==='0'){
            peakCut=Math.max(peakCut,+jump);oldPeak=Math.max(oldPeak,+old[13]);exits++;
        }
    }
    if(hit==='0'&&cuts[i+1]?.[0]!==n)assert.equal(mesh,old[8],'pose leaked into movement '+key);
}
assert.equal(tests.size,672);
assert.equal(byPath.size,42);
for(const count of byPath.values())assert.equal(count,16);
for(const q of tests.values())assert(q.count[0]&&q.count[1],'incomplete '+q.tag);
if(compare){
    assert.equal(unaccented*2,cuts.length);
    assert(reduced>0&&exits>0&&peakCut<oldPeak);
}
console.log(JSON.stringify({crests:report,tracks:tracks.size,attacks:sum('attacks'),support:sum('support'),
    control:sum('control'),air:sum('air'),samples:gear.length,holds,gearChanges,paths:tests.size,ticks:cuts.length,
    ...(compare?{changed,flat,reduced,exits,movementCutBefore:oldPeak,movementCutAfter:peakCut,
        hiltError:digits(gripError),limbError:digits(linkError)}:{})},null,2));
