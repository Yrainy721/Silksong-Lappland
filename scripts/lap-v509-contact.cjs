'use strict';
const assert=require('node:assert/strict');
const {local,lerp,correct}=require('./lap-v509-grip.cjs');
const {render}=require('./render.cjs');
const dist=([x,y],[u,v])=>Math.hypot(x-u,y-v);
function area(p,u=p.uv){
 let sum=0;
 for(let i=0;i<p.tri.length;i+=3){
   const a=2*p.tri[i],b=2*p.tri[i+1],c=2*p.tri[i+2];
   sum+=(u[b]-u[a])*(u[c+1]-u[a+1])-(u[c]-u[a])*(u[b+1]-u[a+1]);
 }
 return sum*.5;
}
function run(set,a,k,q,stats){
 let id=set.id;
 let get=(o)=>a.list.find(u=>u.name===o);
 const alt=id==='boc';
 let e=correct(set,a,({slot,m,joint,fingers,wrist:under,full,list,behind,near})=>{
  let pivot=local(joint.front,lerp(slot.end,slot.guard,slot.reach)),at=local(joint.rear||joint.front,slot.tip);
  let grip=dist(pivot,m.center),tip=dist(joint.tip,at),anchor=near?(m.hand.name===slot.palm?slot.wrist:[14,15]):(alt?[10,10.5]:[10.8,11.7]);
  const accuracy=dist(local(fingers,anchor),m.center);
  let ok=list.indexOf(under)>=0&&list.indexOf(under)<list.indexOf(joint.front)&&list.indexOf(joint.front)+1===list.indexOf(fingers)&&(!near||!get('F_Streamer')||list.indexOf(get('F_Streamer'))<list.indexOf(joint.front));
  if(!ok)throw Error('Order '+k);
  if(near){
    assert.equal(fingers.region,m.hand.region,k);
    assert.equal(under.region,m.hand.region,k);
    assert.equal(fingers.name,m.hand.name,k);
    assert(!list.some(o=>o.name==='Grip_Near'||o.name==='Grip'),k);
    assert.equal(list.filter(o=>o.region===m.hand.region).length,2,k);
    const opposite=alt?'F_R_Hand_a':'F_L_Finger';
    assert.equal(list.filter(o=>o.region?.name===opposite).length,1,k);
    // The two pieces touch at the wrist and together cover the original
    // hand exactly. Reject mirrored or stacked parts even if contact passes.
    const fullArea=area(full);
    for(const part of [fingers,under])assert(area(part)*fullArea>0,k);
    assert(Math.abs(area(fingers)+area(under)-fullArea)<1e-5,k);
    assert(Math.abs(area(m.hand)-fullArea)<1e-5,k);
    const sign=Math.sign(area(m.hand,m.hand.xy));
    for(const part of [full,fingers,under])assert.equal(Math.sign(area(part,part.xy)),sign,k+' reflected incorrect glove');
  }else assert.equal(fingers.region,m.edge.region,k);
  const g={w:40,h:40,px:20-pivot[0],py:20-pivot[1],mirror:1,scale:1};
  function alpha(parts){let cv=render(parts,a.rig,a.rig.tex,g);return cv.getContext('2d').getImageData(0,0,g.w,g.h).data}
  let s=alpha([joint.front]),fg=alpha([fingers]),bg=alpha([full]),backLayer=near?alpha([under]):bg,sleeve=alpha(a.list.filter(o=>new RegExp(alt?(near?'^F_L_(Forearm|Arm)':'^F_R_(Forearm|Arm)'):(near?'^F_R_(Arm|Shoulder)':'^F_L_(Arm|Shoulder)')).test(o.name)));
  let contact=0,eks=0,back=0,wrist=0;
  for(let p=3;p<s.length;p+=4){
    if(s[p]>120&&fg[p]>120)contact++;
    if(s[p]>120&&bg[p]>120)back++;
    if(s[p]>120&&fg[p]<75&&bg[p]>95)eks++;
    if(sleeve[p]>100&&backLayer[p]>100)wrist++;
  }
  assert(grip<1e-5&&tip<1e-5&&accuracy<.51,k+' grip / tip');
  assert(contact>=25&&back>=15&&wrist>=15,k+' pixel contact '+[contact,back,wrist]);
  assert(Math.abs(joint.parity)===1,k);
  stats.push({k,q,t:slot.side,anim:a.anim,region:fingers.region.name,behind,center:m.center,contact,back,eks,wrist,grip,accuracy,tip,delta:m.d,length:m.len,parity:joint.parity});
 });
 return e;
}

function summarize(stats){
 const min=k=>Math.min(...stats.map(v=>v[k])),max=k=>Math.max(...stats.map(v=>v[k]));
 return {regions:Object.fromEntries([...new Set(stats.map(r=>r.region))].map(n=>[n,stats.filter(r=>r.region===n).length])),count:stats.length,near:stats.filter(o=>o.t==='near').length,far:stats.filter(o=>o.t==='far').length,
   reflected:stats.filter(o=>o.parity===-1).length,behind:stats.filter(o=>o.behind).length,
   maxGripError:max('grip'),maxTipDrift:max('tip'),maxFingerOffset:max('accuracy'),
   minOverlap:{fingerHandle:min('contact'),palmHandle:min('back'),wristSleeve:min('wrist')}};
}
module.exports={run,summarize};
