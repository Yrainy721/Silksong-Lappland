// node check-harpoon.cjs <output> [--compare]
// Verify the rendered tips and both wrist sockets. All coordinates in the
// trace except the head are in the local facing plane, positive X forward.
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),p=require('node:path')
const root=p.resolve(process.argv[2]),compare=process.argv.includes('--compare')
function load(dir){
 return fs.readFileSync(p.join(root,dir,'harpoon.tsv'),'utf8').trim().split(/\r?\n/).map(s=>{
  const v=s.split('\t').map((q,i)=>i===5?q:Number(q))
  assert(v.length===34&&v.every((q,i)=>i===5||Number.isFinite(q)),s.slice(0,80))
  return v
 })
}
const rows=load('checks'),old=compare?load('before'):null
const hook=a=>a[5].startsWith('Harpoon ')
const behind=a=>a[24]<=a[12]||a[26]<=a[18]
const maxima={}, minima={},names=new Map(),facing=new Map(),paths=new Set()
const d=(a,b,k)=>Math.hypot(a[k]-b[k],a[k+1]-b[k+1])
const peak=(k,v)=>maxima[k]=Math.max(maxima[k]||0,v)
const low=(k,v)=>minima[k]=Math.min(minima[k]??Infinity,v)
const angle=(a,b)=>Math.abs(((a-b+540)%360)-180)
const tag=a=>a.slice(0,4).join('/')
let tested=0,mirrored=0,exits=0,held=0
assert.equal(rows.length,12592)
if(old)assert.equal(old.length,rows.length)
for(let i=0;i<rows.length;i++){
 const a=rows[i],prev=rows[i-1]
 paths.add(tag(a))
 const next=rows[i+1]
 if(a[8]===0||a[5]==='Harpoon Dash'||!next||next[8]===0)held++
 if(old){
  assert.deepEqual(a.slice(0,10),old[i].slice(0,10),'different replay inputs')
  assert.equal(a[11],old[i][11],'shoe geometry changed')
  assert.deepEqual(a.slice(32),old[i].slice(32),'head changed')
  if(a[4]===0&&!hook(a))assert.equal(a[10],old[i][10],'pre-cast pose changed')
 }
 if(prev&&tag(a)===tag(prev)&&hook(prev)&&!hook(a)){
  exits++
  peak('exitTip',Math.max(d(a,prev,24),d(a,prev,26)))
  peak('exitAngle',Math.max(angle(a[17],prev[17]),angle(a[23],prev[23])))
 }
 if(!hook(a))continue
 tested++
 const label=a[5]+'/'+Math.floor(a[9])+'/'+a[7]
 names.set(a[5],(names.get(a[5])||0)+1)
 assert(!behind(a),'reverse grip '+label)
 // Rest Land[0] socket in wrist-local coordinates. Also test the actual
 // rendered blade width offset so a joint-only fix cannot fool the test.
 for(const [h,t,x,y,rel,side] of [[12,24,5.13383,3.50863,-13,-3.07642],[18,26,8.42002,4.85271,-67,-6.41994]]){
  const r=a[h+2]*Math.PI/180,s=a[h+5]*Math.PI/180
  const u=a[h+3]-a[h],v=a[h+4]-a[h+1]
  peak('socket',Math.hypot(u-Math.cos(r)*x+Math.sin(r)*y,v-Math.sin(r)*x-Math.cos(r)*y))
  peak('jointAngle',angle(a[h+5]-a[h+2],rel))
  const dx=a[t]-a[h+3],dy=a[t+1]-a[h+4]
  peak('tipSide',Math.abs(dy*Math.cos(s)-dx*Math.sin(s)-side))
  low('forward',a[t]-a[h])
 }
 low('tipSeparationY',a[27]-a[25])
 low('chin',a[13]-a[33])
 low('wristDistance',Math.hypot(a[12]-a[18],a[13]-a[19]))
 const id=[a[0],a[1],a[3],a[4],a[8]].join(':')
 if(a[2]===-1)facing.set(id,a)
 else{
  const mirror=facing.get(id)
  assert(mirror&&mirror[6]===-a[6],label+' missing mirror')
  for(let k=12;k<=33;k++)peak('mirror',Math.abs(a[k]-(k===32?-1:1)*mirror[k]))
  mirrored++
 }
}
assert.equal(paths.size,192)
assert.equal(tested,7504)
assert.equal(mirrored*2,tested)
assert.equal(names.size,5)
assert.equal(names.get('Harpoon Dash'),1540)
assert(exits>0&&maxima.exitAngle<6&&maxima.exitTip<18,JSON.stringify(maxima))
assert(maxima.socket<.01&&maxima.jointAngle<.01&&maxima.tipSide<.01&&maxima.mirror<.01,JSON.stringify(maxima))
assert(minima.forward>40&&minima.tipSeparationY>17&&minima.wristDistance>12&&minima.chin>45,JSON.stringify(minima))
assert.equal(held,3428)
const logFile=p.join(root,'paged-LapplandQA.log')
if(fs.existsSync(logFile)){
 const log=fs.readFileSync(logFile,'utf8')
 assert(log.includes('Harpoon '+paths.size+' paths, '+rows.length+' samples, '+held+' holds'))
 assert(log.includes('Harpoon sprint entries and frozen toggles 88'))
 assert(log.includes('TEST Finished')&&!log.includes('TEST Fail'))
}
const report={paths:paths.size,ticks:rows.length,held,harpoon:tested,byClip:Object.fromEntries(names),mirroredPairs:mirrored,exits,reverseGrip:rows.filter(a=>hook(a)&&behind(a)).length,maxima,minima}
if(old){
 report.beforeReverseGrip=old.filter(a=>hook(a)&&behind(a)).length
 report.beforeDashReverseGrip=old.filter(a=>a[5]==='Harpoon Dash'&&a[26]<=a[18]).length
 assert.equal(report.beforeDashReverseGrip,1540)
}
console.log(JSON.stringify(report,(k,x)=>typeof x==='number'?+x.toFixed(4):x,2))
