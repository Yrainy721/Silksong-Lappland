'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {out,oldOut,readPack,oldPack,sha256}=require('../scripts/lap-v511-archive.cjs');
const M=require('../scripts/lap-v511.cjs');
const {outfit}=require('../scripts/lap-motion.cjs');
const {bounds}=require('../scripts/rig.cjs');
const {render}=require('../scripts/render.cjs');
const {fit}=require('../scripts/lap-v509-grip.cjs');
const read=(dir,name)=>JSON.parse(fs.readFileSync(path.join(dir,name)));
const release=read(out,'版本比对.json'),prior=read(oldOut,'版本比对.json');
const clips=M.data.clips.filter(c=>M.target(c));
const keys=Array.from(M.first).filter(([,pair])=>M.target(...pair)).map(([k])=>k);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const monotonic=(arr,inc)=>arr.slice(1).every((v,i)=>inc?v>arr[i]:v<arr[i]);
test('Scythe uses 17 exclusive addresses in the original three body clips',()=>{
 assert.equal(release.version,'0.5.11');
 assert.equal(prior.version,'0.5.10');
 assert.equal(keys.length,17);assert.equal(clips.length,3);
 for(const k of ['game','sprites','clipCount','frameCount','returnFrames','air','pluginSHA256','lacePluginSHA256','cross','grab','dive']){
   assert.equal(prior[k],release[k],k);
 }
 for(const c of M.data.clips){
   const addresses=c.frames.map(f=>M.spriteKey(c,f));
   if(!clips.includes(c)){
     assert(!addresses.some(k=>keys.includes(k)),(c.library||'Knight')+' / '+c.name);
     continue;
   }
   assert.equal(c.library,'Hornet CrestWeapon Scythe Anim');
   if(c.name==='UpSlash'){
     assert.equal(c.fps,24);assert.equal(addresses.length,8);
     assert.equal(addresses[0],addresses[1]);
     assert.deepEqual(addresses.map(k=>keys.includes(k)),[true,true,true,true,true,false,false,false]);
   }else{
     assert.equal(c.fps,20);assert.equal(addresses.length,7);
     if(c.name==='Slash')assert.equal(addresses[3],addresses[5]);
     assert(addresses.every(k=>keys.includes(k)));
   }
 }
});
// Compare the whole metal masks before clothing occlusion, including both guards.
// A correct palm-to-handle contact test alone missed a crossing in a prior pass.
function separated(a,id,limit){
 const swords=fit[id].map(s=>a.list.filter(o=>o.name===s.weapon));
 assert(swords.every(v=>v.length===1));
 const [l,t,r,b]=bounds(swords.flat()),w=Math.ceil(r-l)+24,h=Math.ceil(b-t)+24;
 const geom={w,h,px:12-l,py:12-t,scale:1,mirror:1};
 const [f,n]=swords.map(parts=>render(parts,a.rig,a.rig.tex,geom).getContext('2d').getImageData(0,0,w,h).data);
 const offsets=[];
 for(let y=-limit;y<=limit;y++)for(let x=-limit;x<=limit;x++)if(x*x+y*y<limit*limit)offsets.push(4*(x+y*w));
 let far=0,near=0;
 for(let i=3;i<f.length;i+=4){
   if(n[i]>120)near++;
   if(f[i]<=120)continue;
   far++;
   for(const off of offsets)if(n[i+off]>120)return false;
 }
 return far>180&&near>180;
}
for(const id of ['base','boc']){
 const report=release.packs.find(p=>p.id===id);
 const audit=read(out,id+'-attacks.json'),trace=read(out,id+'-reaper.json');
 test(id+' / matching arms, stable wrist order and clear guards, including the shared recovery',async()=>{
    const set=await outfit(id),checks=[],contacts=[];
    const expected=id==='base'?['F_L_Finger','F_R_Hand']:['F_R_Hand_a','F_L_Hand'];
    for(const key of keys){
      const [c,i]=M.first.get(key);
      const v=M.variants(set,c,i,contacts,checks);
      for(const [q,a] of M.entries(v)){
        const limit=c.name==='Slash'&&[3,4].includes(i)?7:4;
        assert(separated(a,id,limit),[id,key,q,limit].join(' '));
      }
    }
    assert.equal(checks.length,34);assert.equal(contacts.length,68);
    assert.deepEqual(checks,audit.checks);assert.deepEqual(contacts,read(out,id+'-contact.json'));
    for(const point of contacts){
      assert(point.parity===1&&point.region===expected[point.t==='far'?0:1]);
      assert(point.grip<1e-5&&point.tip<1e-5&&point.wrist>=15&&point.contact>=25);
    }
    for(const c of clips)for(const q of ['main','air']){
      const seq=c.frames.map((f,i)=>{
        const k=M.spriteKey(c,f);
        if(!keys.includes(k))M.variants(set,c,i,undefined,checks);
        return checks.find(v=>v.key===k&&v.q===q);
      });
      for(const [i,rec]of seq.entries()){
        const {f,n,d}=rec.after;
        assert(d>48&&f.p[0]>n.p[0]+18&&f.p[1]<n.p[1]-15,rec.key+' '+q);
        assert(rec.far>.98&&rec.near>.98&&rec.cross<.01,rec.key+' '+q);
        if(c.name==='UpSlash'){
          assert(f.p[0]-n.p[0]>42&&f.p[0]>25&&n.p[0]<0);
          if(i){
            assert(dist(seq[i-1].after.f.p,f.p)<30);
            assert(dist(seq[i-1].after.n.p,n.p)<12);
          }
        }
      }
      const blade=c.name==='Slash'?'n':'f';
      const stroke=seq.slice(1,5).map(s=>s.after[blade].tip);
      // The effect is registered to the hero pivot. At maximum extension
      // its tangent turns vertical, so x can retreat while the sweep advances.
      const angles=stroke.map(([x,y])=>Math.atan2(y,x));
      for(let j=1;j<angles.length;j++){
        const delta=angles[j]-angles[j-1];
        const spin=Math.atan2(Math.sin(delta),Math.cos(delta));
        assert((c.name==='Slash'?-spin:spin)>.012,c.name+' '+q+' reversed sweep');
      }
      if(c.name==='UpSlash'){
        assert(monotonic(stroke.map(p=>p[1]),false)&&stroke[1][0]<-80&&stroke[3][1]<-160);
      }else{
        const xs=stroke.map(p=>p[0]);
        assert(monotonic(xs.slice(0,3),true)&&xs[3]>xs[2]-4);
        assert(monotonic(stroke.map(p=>p[1]),c.name==='SlashAlt'));
      }
    }
 });
 test(id+' / original light bands at every overlapping time interval',()=>{
   assert.equal(trace.game,release.game);assert.equal(trace.sha256,report.sha256);
   assert.equal(trace.before,report.oldSHA256);assert.equal(trace.measurements.length,30);
   for(const c of clips)for(const q of ['main','air']){
     const samples=trace.measurements.filter(v=>v.name===c.name&&v.q===q);
     assert.equal(samples.length,c.name==='UpSlash'?3:6);
     assert.deepEqual([...new Set(samples.map(s=>s.fx))],[2,3,4]);
     assert(samples.every((v,i)=>v.gap<1&&v.startMs<v.endMs&&(!i||v.startMs===samples[i-1].endMs)));
     assert(Math.abs(samples.at(-1).endMs-samples[0].startMs-125)<.001);
     const summary=trace.summary[c.name];
     assert(summary.meanPx<summary.previousBestHandMeanPx);
   }
 });
 test(id+' / only the intended ground and airborne cells changed in the ZIP',()=>{
    const fresh=readPack(id),last=oldPack(id);
    assert.equal(report.sha256,sha256(fs.readFileSync(path.join(out,report.file))));
    assert.equal(report.sha256,fresh.sha256);assert.equal(report.oldSHA256,last.sha256);
    assert.equal(audit.sha256,report.sha256);
    for(const prop of ['main','air','changed'])assert.deepEqual(new Set(audit[prop]),new Set(keys));
    for(const bank of ['sprites','air','exit','dive','grab','cross']){
      assert.equal(fresh[bank].size,last[bank].size);
      for(const [k,v]of last[bank]){
        const now=fresh[bank].get(k);
        const changed=keys.includes(k)&&['sprites','air'].includes(bank);
        assert.equal(!v.png.equals(now.png),changed,bank+' '+k);
        if(!changed)assert.equal(v.name,now.name,k);
      }
    }
    for(const key of keys){
      const sky=fresh.air.get(key),body=fresh.sprites.get(key);
      for(const field of ['x','y','w','h'])assert.equal(sky[field],body[field],key);
    }
    for(const prop of ['bank','cover','dll'])assert(last[prop].equals(fresh[prop]));
 });
}
