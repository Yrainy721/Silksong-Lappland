'use strict';
// All coordinates use the character pivot, right-facing with Y down, 64 px/unit.
// Route 1/2 is deliberately reversed from the name of the *body* clip:
// HeroController toggles altAttack between choosing the hitbox and playing it.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const from=require('node:module').createRequire(path.resolve(process.env.SILKSONG_MOTION_ROOT,'package.json'));
const {rebuild}=from('./scripts/lap-v510-motion.cjs');
const {fit,metrics,local,correct}=from('./scripts/lap-v509-grip.cjs');
const {split}=from('./scripts/lap-v508-grip.cjs');
const {layers}=from('./scripts/lap-v510-layers.cjs');
const {visibility}=from('./scripts/lap-v510-visibility.cjs');
const routes=['','NormalSlashObject','AlternateSlashObject','UpSlashObject',
 'DownSlashObject','AltDownSlashObject','WallSlashObject','DashStab','DashStabAlt','ChargeSlash','RecoilStab'];
const wrap=d=>Math.atan2(Math.sin(d),Math.cos(d));
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const degrees=180/Math.PI;
const angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const round=p=>p.map(x=>Math.round(x*1000)/1000);
const none=null;
// [target x, target y, strength of reach modifier, upper arm, forearm]
// A string resolves to a measured extremum, not to a universal sword length.
// The anchor frame covers the damage window. Recoveries blend to the existing
// weapon pose. A second, resting sword never inherits the active extension.
function plan(crest,profile){
 const max=(list,axis,sign)=>list.reduce((a,b)=>sign*a[axis]>sign*b[axis]?a:b);
 const at=(id,a=0,s=1,idx=0)=>{
   const t=profile[routes[id]];
   const p=t.poly[0]||t.parts[idx].poly[0];
   return max(p,a,s).slice();
 };
 const edge=(id,k,scale,arm,forearm)=>{
   const [x,y]=at(id);
   return [x*scale,k??y,1,arm,forearm];
 };
 const high=at(3,1,-1),wall=at(6,0,-1),down=at(4,1,1);
 const charged=at(9),alt=crest===1?at(9,0,1,1):charged;
 if(crest===1)return {
  SlashAlt:[1,0,[
    edge(1,10,.985,18,-12),edge(1,39,1,28,2),[158,66,.45,49,19],[145,49,.12,62,25],none]],
  Slash:[2,1,[
    edge(2,39,.982,28,5),edge(2,3,.99,14,-19),[157,-28,.44,24,-8],[131,18,.11,56,27],none]],
  UpSlash:[3,0,[
    [135,-62,.23,44,0],[48,-171,.92,18,-29],[...high,1,6,-33],
    [-72,-137,.7,3,-41],[2,-123,.27,8,-35],[102,-77,.05,20,-24],none]],
  'Wall Slash':[6,1,[
    [wall[0]*.943,10,1,40,2],[wall[0],37,1,47,9],[wall[0]*.90,55,.73,62,22],
    [-180,60,.32,68,28],[-158,48,.06],none,none]],
  'Dash Attack':[7,0,[
    edge(7,27,1,23,-5),edge(7,27,.988,25,-6),[194,26,.65,39,10]]],
  'Dash Attack Recover':[7,0,[[163,27,.25,51,16],none]],
  DownSpike:[4,0,[
    [...down,1,50,41],[...down,1,54,42],[...down,1,61,47],[...down,1,61,47]]],
  'Downspike Recovery':[4,0,[[80,140,.48,60,48],[106,116,.18,47,32],none,none]],
  Slash_Charged:[9,0,[
    none,none,[124,-64,0,32,-22],[232,-68,0,4,-31],[...charged,1,15,-4],
    [286,62,.78,28,16],[250,54,.7,29,13],[...alt,1,21,-7],
    [230,-71,.57,-4,-32],[171,-39,.3,29,-17],[154,11,.1],none,none]]
 };
 const slashDown=at(5,1,1),stab=at(10);
 const stabPair=[
    [...charged,1,16,-9],[304,5,.95,17,-11],[258,-27,.72,23,-18],[177,-9,.26,28,-13],
    [144,22,.08,51,11],[...charged,1,16,-9],[304,10,.95,18,-7],[254,-22,.7,20,-22],
    [166,-5,.2],none];
 return {
  SlashAlt:[1,0,[edge(1,14,1,15,-11),edge(1,26,.971,19,-1),[166,38,.6,38,14],none]],
  Slash:[2,1,[edge(2,9,1,17,-12),edge(2,4,.973,22,-13),[169,0,.62,36,-5],[141,28,.19,59,14],none]],
  UpSlash:[3,0,[
    [-11,high[1],1,14,-27],[-20,high[1]+3,1,8,-31],
    [-27,-154,.75,9,-37],[62,-108,.27,16,-34],none]],
  'Wall Slash':[6,1,[
    [wall[0],9,1,35,2],[wall[0]*.964,-2,.97,42,-8],[-179,-2,.56,50,3],none]],
  // DownSlashAlt is the first, forward-to-back sweep (normal down object).
  DownSlashAlt:[4,0,[
    [115,40,.14,23,7],[93,95,.72,38,33],[...down,1,60,45],
    [-88,124,.87,61,59],[-60,119,.39,59,54],[78,111,.12,49,53],none]],
  DownSlash:[5,1,[
    [21,109,.17,89,74],[-89,94,.7,114,123],[...slashDown,1,86,82],
    [98,101,.9,54,28],[119,57,.4,46,20],[122,68,.13,49,28],none]],
  'Wanderer Dash Attack':[7,1,[
    [144,-14,.15,40,-7],[179,3,.7,19,-13],edge(7,17,1,17,-9),
    edge(7,33,.95,30,1),none]],
  'Wanderer Dash Attack Alt':[8,0,[
    [156,51,.2,48,15],[178,44,.69,26,9],edge(8,29,1,23,-1),
    edge(8,14,.95,27,-9),none]],
  'Wanderer RecoilStab':[10,1,[none,[128,28,.2,33,15],[stab[0],Math.min(97,stab[1]),1,44,15],
    [162,82,.88,39,18],[130,50,.33,64,25],none]],
  Slash_Charged:[9,0,[none,[177,23,.2,32,1],...stabPair]],
  'Copy of Slash_Charged':[9,0,stabPair]
 };
}

// Cut the textured blade beyond the basket. Keep the whole hilt, guard,
// palm and fingers rigid. Use UV material coordinates so the seam stays at
// the same place even while the sword turns and the grip solver slices it.
function material(s,u,v){
 const [x,y]=s.guard,dx=s.tip[0]-x,dy=s.tip[1]-y;
 return ((u-x)*dx+(v-y)*dy)/(dx*dx+dy*dy);
}
function cutBlade(p,s,offset,seam=.50){
 const pieces=split({...p,xy:p.uv,uv:p.xy},(u,v)=>material(s,u,v)-seam);
 p.xy=[];p.tri=[];p.uv=[];p.slide=[];
 for(const q of pieces){
   const n=p.xy.length/2;
   p.uv.push(...q.xy);
   p.tri.push(...q.tri.map(i=>i+n));
   for(let j=0;j<q.uv.length;j+=2){
     const w=Math.max(0,(material(s,q.xy[j],q.xy[j+1])-seam)/(1-seam));
     p.slide.push(w);
     p.xy.push(q.uv[j]+w*offset[0],q.uv[j+1]+w*offset[1]);
   }
 }
}
function axes(profile,goal,weight){
 // The transform may itself be rotated and mirrored (Wanderer UpSlash).
 // Decompose the target about the collider pivot into its local X/Y axes.
 const [ox,oy]=profile.pos,x=goal[0]+64*ox,y=goal[1]+64*oy;
 const c=Math.cos(profile.angle),s=Math.sin(profile.angle);
 const dx=(x*c+y*s)*weight,dy=(-x*s+y*c)*weight;
 return [c*dx,s*dx,-s*dy,c*dy];
}
function solve(set,c,i,a,side,key,profile,tag,trace,spare,order){
 const s=fit.base[side],other=fit.base[1-side];
 const hand=s.side,depth=side?'depthNear':'depthFar';
 const k={...a.hands,near:a.hands.near.slice(),far:a.hands.far.slice()};
 let pose,goal,drift=0,weight=0;
 const roll=k.roll||0;
 function poseNow(){
   const p=rebuild(set,c,a,k);p.hands=k;
   return p;
 }
 if(!key&&((c.name==='SlashAlt'&&i===4)||(c.name==='Downspike Recovery'&&i===3)||
   (c.name==='DownSlashAlt'&&i===6))){
   k.far=[61-roll,22-roll,8-roll];
 }
 if(key){
   goal=key.slice(0,2);weight=key[2];
   if(key[3]!=null){k[hand][0]=key[3]-roll;k[hand][1]=key[4]-roll;}
   if(c.name==='DownSpike'){
     k.near=[88-roll,75-roll,74-roll];k.depthNear=.72;
   }
   // Keep the off hand out of the active wrist's path and away from
   // the aiming side of a vertical slash.
   if(c.name==='UpSlash'){
     k.near=[115-roll,87-roll,13-roll];k.depthNear=.80;
   }
   if(hand==='near'&&!k.freeLeft&&/^(?:Slash$|Wanderer Dash Attack$|Wanderer RecoilStab)/.test(c.name)){
     k.far=[113-roll,96-roll,14-roll];k.depthFar=.66;
   }
   if(hand==='far'&&/^(?:SlashAlt|Slash_Charged|Copy of Slash_Charged|Dash Attack|NeedleArt Dash|Wanderer Dash Attack Alt)/.test(c.name)){
     k.near=[111-roll,75-roll,13-roll];k.depthNear=.75;
   }
   if(/^DownSlash/.test(c.name)){
     if(side){k.far=[22-roll,4-roll,-4-roll];k.depthFar=.62;}
     else {k.near=[121-roll,98-roll,-25-roll];k.depthNear=.57;}
   }
   if(spare){
     const [arm,forearm,sword,length]=spare;
     const passive=side?'far':'near';
     k[passive]=[arm-roll,forearm-roll,sword-roll];
     k[side?'depthFar':'depthNear']=length;
   }
   // Start from a true arm solve, then point the weapon at the selected
   // contour. Grounded poses retain the original floor guard.
   k[depth]=1;
   for(let pass=0;pass<7;pass++){
     pose=poseNow();
     const m=metrics(pose.list,s),p=m.center,t=local(m.blade,s.tip);
     const turn=wrap(angle(p,goal)-angle(p,t))*degrees*(k.face||1);
     const length=dist(p,goal),ratio=length/dist(p,t);
     k[hand][2]+=turn;
     k[depth]=clamp(k[depth]*ratio,.40,1.045);
     if(Math.abs(turn)<.01&&Math.abs(ratio-1)<.005)break;
   }
 }
 pose=poseNow();
 let active,center,tip,palmDiff;
 const otherHand=metrics(pose.list,other);
 const old=metrics(a.list,s);
 const oldTip=old&&a.list.find(p=>p.name===s.weapon+'_back')||old?.blade;
 const original=oldTip?local(oldTip,s.tip):null;
 correct(set,pose,({slot,m,joint})=>{
   if(slot!==s)return;
   active=joint.rear||joint.front;
   center=m.center;tip=joint.tip;
   palmDiff=dist(local(joint.front,[s.end[0]+(s.guard[0]-s.end[0])*s.reach,
     s.end[1]+(s.guard[1]-s.end[1])*s.reach]),m.center);
 });
 assert(active,tag+' weapon');
 layers(set,c.name==='NeedleArt Dash'?{...c,name:'Dash Attack Slash'}:c,i,pose);
 // Continue to show the far grip when this backswing crosses the knee.
 if(c.name==='DownSlashAlt'){
   const list=pose.list;
   const restore=list.filter(p=>/^F_L_(Leg|Foot|Calf)$/.test(p.name)||p.name==='F_Tail'||p.name==='F_B_Coat');
   for(const p of restore)list.splice(list.indexOf(p),1);
   list.splice(list.findIndex(p=>p.name==='F_L_Hand'),0,...restore);
 }
 if(order)order(pose);
 if(!goal)goal=tip;
 const offset=[goal[0]-tip[0],goal[1]-tip[1]];
 const before=tip;
 cutBlade(active,s,offset);
 tip=local(active,s.tip);
 drift=dist(tip,goal);
 pose.reach={part:active.name,axis:axes(profile,goal,weight),goal,center,weight};
 const visible=visibility(pose,'base',{f:{p:center},n:{p:center}},side?'near':'far');
 assert(visible.visible>.98&&visible.cross<.015,tag+' active hand hidden');
 if(spare&&otherHand){
   const point={p:otherHand.center};
   const inactive=visibility(pose,'base',{f:point,n:point},other.side);
   assert(inactive.visible>.90&&inactive.cross<.08,tag+' hidden spare grip');
 }
 trace.push({tag,side,visible:visible.visible,cross:visible.cross,body:c.name,i,original:original&&round(original),center:round(center),
   spare:otherHand?round(otherHand.center):null,baseTip:round(before),goal:round(goal),tip:round(tip),
   weight,axis:round(pose.reach.axis),drift,palmDiff,blade:active.name,
   swing:Math.abs(wrap(angle(center,before)-angle(center,goal))*degrees)});
 assert(drift<.05&&palmDiff<.01,tag+' grip or tip error '+[drift,palmDiff]);
 return pose;
}
function makeAttacks(set,v,frame,dest){
 const data=JSON.parse(fs.readFileSync(path.join(dest,'..','ranges.json'),'utf8'));
 const trace=[],tracks=[];
 assert.equal(data.game,'1.1.33404');
 for(const [id,library,group] of [[1,'Knight','Hunter'],[2,'Hornet CrestWeapon Dagger Anim','Wanderer']]){
   const bank=data[group],style=plan(id,bank);
   for(const [name,[route,side,keys]] of Object.entries(style)){
     const profile=bank[routes[route]];
     const c=v.data.clips.find(x=>x.name===name&&(x.library||'Knight')===library);
     assert(c&&c.frames.length===keys.length,group+' '+name+' '+c?.frames.length);
     const slots=c.frames.map((f,i)=>{
       const a=v.variants(set,c,i),alternates=new Map();
       for(const [variant,body] of [[-1,a.normal],[3,a.air]]){
         if(!body)continue;
         const tag=[group,name,i,variant===3?'air':'main'].join('/');
         try{
           const p=solve(set,c,i,body,side,keys[i],profile,tag,trace);
           alternates.set(variant,frame(p));
         }catch(e){throw Error(tag+' '+e.stack)}
       }
       return {name:(f.sprite||f.id)+'#'+c.name,keys:alternates};
     });
     const charge=id===1&&route===9?profile.parts.map(p=>Math.max(...p.poly[0].map(x=>x[0]))):[0,0];
     assert.equal(charge.length,2);
     tracks.push({id,c,slots,route,profile,charge,side});
   }
 }
 fs.writeFileSync(path.join(dest,'..','reach.json'),JSON.stringify(trace,null,1));
 return tracks;
}
module.exports={makeAttacks,solve,cutBlade};
