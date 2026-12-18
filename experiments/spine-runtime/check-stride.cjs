'use strict';
// Usage: node check-stride.cjs <output directory> [--compare]
// Velocities are replay inputs. Positions are mesh landmarks in rig pixels,
// reflected back to facing space. This does not read the user's hero or save.
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
const dir=p.resolve(process.argv[2]);
const read=f=>fs.readFileSync(p.join(dir,f),'utf8').replace(/^\uFEFF/,'').trim();
const launches=new Set([0,4,5,6,9,12,15]);
function verify(file,baseline=false){
 const paths=new Set(),counts=Array(18).fill(0);
 let prior=null,id='',idle=0,initial=0,first=0,distance=0,held=0,moving=0;
 let maxHold=0,maxEntry=0,maxSlip=0,maxVertical=0,maxStep=0,maxStill=0,turnTicks=0;
 for(const line of read(file).split(/\r?\n/)){
    const row=line.split('\t').map((x,i)=>i===6?x:Number(x));
    const [path,enhanced,hz,dir,beat,part,clip,tick,face,speed]=row;
    const key=row.slice(0,5).join('/');
    assert(row.length===24&&row.every((x,i)=>i===6?!!x:Number.isFinite(x)));
    assert(path>=0&&path<18&&[0,1].includes(enhanced)&&[30,60,120].includes(hz));
    assert(Math.abs(dir)===1&&Math.abs(face)===1&&[0,2,4,6,8].includes(beat));
    if(part===0){
       assert(!paths.has(key));paths.add(key);counts[path]++;
       prior=row;id=key;held=moving=distance=0;first=row[14];initial=row[15];continue;
    }
    assert.equal(key,id);
    const diff=k=>Math.hypot(row[k]-prior[k],row[k+1]-prior[k+1]);
    const motion=Math.max(diff(14),diff(16));
    if(speed>0){
       const stride=speed*64/hz;
       if(motion*hz<40)held+=1000/hz;
       else{held=0;moving++;}
       maxHold=Math.max(maxHold,held);
       if(!moving)maxEntry=Math.max(maxEntry,held);
       if(path===0&&part===1&&hz===60&&dir===1&&enhanced&&motion<.02)turnTicks++;
       distance+=stride;
       // Before the lead foot lifts, its backward motion should offset
       // forward displacement. Don't count the airborne part of a run.
       if(launches.has(path)&&distance<=(path===6?18:32)){
          const slip=Math.abs(row[14]-first+distance);
          maxSlip=Math.max(maxSlip,slip);
          maxVertical=Math.max(maxVertical,Math.abs(row[15]-initial));
          if(!baseline)assert(slip<1&&Math.abs(row[15]-initial)<1,'support lost '+key);
       }
       maxStep=Math.max(maxStep,motion*hz/60);
       if(!baseline){
          assert(held<25,'both feet stationary in motion '+key+' '+clip+' '+tick);
          assert(motion*hz/60<22,'foot jump '+key+' '+clip+' '+tick);
          assert(Math.max(row[11],row[13])<99,'sword below floor '+key);
       }
    }else{
       held=0;
       if(path===10||path===11||(path===12&&part===1)){
          idle++;maxStill=Math.max(maxStill,motion);
          if(!baseline)assert(motion<.05,'walking during stationary turn '+key);
       }
    }
    prior=row;
 }
 assert.equal(paths.size,648);assert(idle>0);
 for(let i=0;i<counts.length;i++)assert.equal(counts[i],launches.has(i)||i===10||i===11?12:60);
 if(baseline){assert.equal(turnTicks,20);assert(maxSlip>20);}
 else assert.equal(turnTicks,0);
 const round=x=>Math.round(x*100)/100;
 return {paths:paths.size,turnTicksAt60:turnTicks,maxStill:round(maxStill),maxEntryMs:round(maxEntry),
    maxHoldMs:round(maxHold),maxSlip:round(maxSlip),maxVertical:round(maxVertical),maxStepAt60:round(maxStep)};
}
const before=process.argv.includes('--compare')?verify('before/entry.tsv',true):null;
const current=verify('checks/entry.tsv');
const log=read('paged-LapplandQA.log');
assert(log.includes('Stride paths 648 ticks 56324 holds 3384')&&log.includes('TEST Finished')&&!log.includes('TEST Fail'));
console.log(JSON.stringify({before,current},null,2));
