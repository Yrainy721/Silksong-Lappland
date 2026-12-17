'use strict';
// Original outfit. Measured coordinates in the same 64 px, right-facing
// space as reach.cjs. Only the launching pose follows a travelling disc.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const from=require('node:module').createRequire(path.resolve(process.env.SILKSONG_MOTION_ROOT,'package.json'));
const {fit,metrics,local,correct}=from('./scripts/lap-v509-grip.cjs');
const {play,blend}=from('./scripts/lap-v403-motion.cjs');
const {flourish}=from('./scripts/lap-v403-flourish.cjs');
const {layers}=from('./scripts/lap-v510-layers.cjs');
const refs=['','NormalSlashObject','AlternateSlashObject','UpSlashObject','DownSlashObject',
 'AltDownSlashObject','WallSlashObject','DashStab','DashStabAlt','ChargeSlash','RecoilStab','Spin','Spin'];
const idle={pos:[0,0],scale:[1,1]};
const none=null;
function arcs(group,profiles){
 const peak=(route,j=0,d=1)=>{
   const p=profiles[refs[route]];
   const poly=p.poly[0]||p.parts[0].poly[0];
   return poly.reduce((a,b)=>d*a[j]>d*b[j]?a:b);
 };
 const a=peak(1),b=peak(2),up=peak(3,1,-1),wall=peak(6,0,-1),dash=peak(7);
 if(group==='Shaman'){
   const down=peak(4,1,1),charge=peak(9);
   return {
    // The first two effect frames are blank. Release on body cell 1.
    SlashAlt:[1,0,[[97,-42,.15,34,-14],[...a,1,40,10],[116,54,.68,59,19],[112,44,.24,64,21],none]],
    Slash:[2,1,[[99,52,.1,58,19],[...b,1,27,-12],[109,-46,.55,20,-14],[121,2,.15,41,0],none]],
    UpSlash:[3,0,[[117,-23,.16,38,1],[81,-96,.69,18,-21],[...up,1,11,-33],
     [-38,-108,.72,9,-33],[27,-96,.41,16,-26],[100,-57,.13,29,-16],none]],
    'Wall Slash':[6,1,[[-139,-25,.22,32,-3],[...wall,1,43,7],[-151,54,.72,52,20],
      [-148,47,.36,65,28],[-144,36,.06],none,none]],
    DownSlash:[4,0,[[116,-35,.08,25,-15],[116,87,.6,40,28],[...down,1,60,52],
      [21,165,.78,68,55],[94,110,.38,46,32],[122,55,.1,41,13],[137,39,0,63,27]]],
    'Downspike Recovery':[4,0,[[74,128,.32,60,43],[107,82,.1,47,27],[137,39,0,63,27]]],
    'Dash Attack Slash':[7,0,[[136,-54,.1,21,-20],[183,9,.73,22,-7],[...dash,1,22,-7],
      [208,45,.8,38,6],[160,54,.26,50,16],[137,39,0,63,27]]],
    Slash_Charged:[9,0,[none,none,[119,-80,0,15,-18],[157,-110,.1,10,-26],
      [...charge,1,12,-13],[248,24,.78,25,-3],[182,66,.3,48,16],[123,84,.07,58,28],
      [112,49,0,60,18],[112,35,0,57,12],[134,26,0,44,3],[137,13,0,41,-3],none]]
   };
 }
 const rage=group==='Rage';
 const plan={
  // Lead with the hilt and drive into the lower outside corner of the
  // forward hitbox. The two rage hitboxes have different widths.
  SlashAlt:[1,0,[[106,-54,.08,29,-14],[rage?202:168,-15,.8,16,-19],
    [...a,1,31,7],[rage?177:150,70,.38,52,19],none]],
  Slash:[2,1,[[102,-55,.09,31,-12],[rage?181:161,-23,.8,17,-20],
    [...b,1,31,6],[156,77,.34,55,26],none]],
  UpSlash:[3,0,[[111,-17,.12,46,0],[28,-86,.33,24,-12],[-84,-106,.74,7,-35],
    [-46,-178,.9,7,-38],[...up,1,10,-30],[142,-78,.32,21,-17],none]],
  'Wall Slash':[6,1,[[-116,-63,.14,35,-7],[-170,-30,.72,36,-3],[...wall,1,55,18],
    [-197,90,.71,63,29],[-148,67,.2],none,none]],
  'Dash Attack Slash':[7,0,[[145,-94,.3,12,-19],[...dash,1,40,12],
    [rage?213:186,166,.87,52,31],[129,97,.26,59,31]]]
 };
 if(!rage){
   const charge=peak(9);
   plan.Slash_Charged=[9,0,[none,[124,-44,.05,31,-9],[196,-35,.64,16,-17],
      [...charge,1,33,9],[172,49,.48,48,13],[157,-66,.45,24,-19],
      [...charge,1,32,10],[174,75,.39,49,22],none]];
   plan['NeedleArt Dash']=[9,0,[[138,-32,.1,25,-9],[...charge,1,34,12],
     [175,49,.58,48,9],[143,-41,.36,24,-18],[...charge,1,28,9],
     [159,-28,.55,29,-13],[...charge,1,32,9],[151,48,0,60,26]]];
 }
 return plan;
}

// Intersect the ray leaving the hand with the real spin polygon. Both
// hilts keep their depth and their own artwork through the whole turn.
function boundary(hand,tip,poly){
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
 const ray=sub(tip,hand);
 for(const [i,a]of poly.entries()){
   const line=sub(poly[(i+1)%poly.length],a),source=sub(a,hand);
   const d=cross(ray,line),t=cross(source,line)/d,u=cross(source,ray)/d;
   if(t>0&&u>=0&&u<=1)return [hand[0]+t*ray[0],hand[1]+t*ray[1]];
 }
 throw Error('Hand outside spin perimeter');
}
function spin(set,c,p,profile,cutBlade,trace,tag,next){
 // The first two rage rebound slots reuse the same sprite. Distribute
 // the same 120-degree turn over all three intervals at the native 40 Hz.
 const k=next?blend(p.hands,next.hands,next.t):{...p.hands};
 // Shorten in depth before slicing. An upper arc can be less than half
 // as long as the lower one. Never fold the tip back into the guard.
 for(let pass=0;pass<3;pass++){
   for(const s of fit.base){
     const m=metrics(p.list,s),tip=local(m.blade,s.tip);
     const goal=boundary(m.center,tip,profile.poly[0]);
     const d=t=>Math.hypot(t[0]-m.center[0],t[1]-m.center[1]);
     const depth=s.side==='near'?'depthNear':'depthFar';
     k[depth]=Math.max(.24,Math.min(1.05,k[depth]*d(goal)/d(tip)));
   }
   p=play(set,c,k,'Warrior');
   correct(set,p);
 }
 flourish(set,p);
 p.revolve=p.hands.roll*Math.PI/180;
 p.pair=fit.base.map(s=>{
   const m=metrics(p.list,s);
   const part=p.list.find(t=>t.name===s.weapon+'_back')||m.blade;
   const tip=local(part,s.tip),center=m.center;
   const goal=boundary(center,tip,profile.poly[0]);
   const distance=t=>Math.hypot(t[0]-center[0],t[1]-center[1]);
   const ratio=distance(goal)/distance(tip);
   assert(ratio>.73&&ratio<1.36,tag+' blade ratio '+ratio);
   cutBlade(part,s,[goal[0]-tip[0],goal[1]-tip[1]]);
   const end=local(part,s.tip);
   const drift=Math.hypot(end[0]-goal[0],end[1]-goal[1]);
   assert(drift<.05,tag+' spin tip');
   const axis=[goal[0],0,0,goal[1]];
   trace.push({tag,side:s.side==='near'?1:0,center,tip:end,goal,axis,weight:1,ratio,drift,roll:p.hands.roll});
   return {part:part.name,axis,weight:1};
 });
 return p;
}
function land(set,c,i,focus,phase){
 // Land while channelling. Start at the last air hand position, absorb
 // the impact in the knees and let the halo rotate into the ground loop.
 const w=(4+phase*2/3)+[.10,.38,.72][i]*(6-(4+phase*2/3));
 const angle=w*Math.PI,s=Math.sin(angle),b=Math.cos(angle);
 const k={...focus,near:[84+3*s,18-4*b,-26-4*b],far:[65+3*s,16-4*b,6+2*s],
  look:5+2*b,lean:[-4,2,-1][i]+s,dip:[4,14,11][i]-b,
  wind:[18,15,11][i]+3*s,lag:[13,17,12][i]-4*b,raiseR:2*b,raiseL:2*b,
  tail:-4*b,ears:4+2*s,expression:'focus',extra:'prayer',phase:angle,
  depthNear:.72+.03*s,depthFar:.77-.03*s};
 const p=play(set,c,k,'Shaman');
 correct(set,p);layers(set,c,i,p);
 return flourish(set,p);
}
// Keep the unused sword below the active swing and the far glove
// visible above a bent knee, even when the foreground wrist passes it.
function offHand(group,name,i){
 if(name==='Slash'){
   if(group!=='Shaman')return [85,84,9,.59];
   return i===0?[50,15,-8,.54]:[72,74,17,.55];
 }
 if(name==='DownSlash')return [120,104,15,.60];
}
function makeCrests(set,v,frame,dest,solve,cutBlade){
 const data=JSON.parse(fs.readFileSync(path.join(dest,'..','ranges.json'),'utf8'));
 const tracks=[],trace=[],spins=[];
 for(const [id,group] of [[3,'Warrior'],[4,'Shaman'],[5,'Rage']]){
   const lib='Hornet CrestWeapon '+(id===4?'Shaman':'Warrior')+' Anim';
   const library=v.data.clips.filter(c=>c.library===lib&&!c.name.includes('Effect'));
   const profiles=data[group],style=arcs(group,profiles);
   const own=new Set(library.map(c=>c.name));
   for(const name of Object.keys(style))if(!own.has(name)){
     const shared=v.data.clips.find(c=>(c.library||'Knight')==='Knight'&&c.name===name);
     assert(shared,group+' missing '+name);
     library.push(shared);
   }
   for(const c of library){
     const name=c.name;
     if(id===5&&!style[name])continue;
     const spinning=/^(?:Dash )?SpinBall(?: Grind| Rebound)?(?: Rage)?$/.test(name);
     const [route,side,keys]=style[name]||[spinning?(name.endsWith(' Rage')?12:11):0];
     const profile=route?(route===12?data.Rage:profiles)[refs[route]]:idle;
     if(keys)assert.equal(keys.length,c.frames.length,group+' '+name);
     const landing=name==='BindCharge Ground Land';
     const focus=landing&&v.variants(set,c,3).normal.hands;
     const slots=c.frames.map((f,i)=>{
       const a=v.variants(set,c,i),alternates=new Map();
       for(const [phase,body] of [[-1,a.normal],[3,a.air]]){
         if(!body)continue;
         const tag=[group,name,i,phase===3?'air':'main'].join('/');
         try{
           const next=name==='SpinBall Rebound Rage'&&(i===1||i===2)
             ?{hands:v.variants(set,c,i+1).normal.hands,t:(3-i)/3}:null;
           const p=keys?solve(set,c,i,body,side,keys[i],profile,tag,trace,offHand(group,name,i)):
             spinning?spin(set,c,body,profile,cutBlade,spins,tag,next):body;
           alternates.set(phase,frame(p));
         }catch(e){throw Error(tag+' '+e.stack)}
       }
       if(landing&&i<3)for(let j=0;j<3;j++)alternates.set(j,frame(land(set,c,i,focus,j)));
       return {name:(f.sprite||f.id)+'#'+name,keys:alternates};
     });
     tracks.push({id,c,slots,route,profile,charge:[0,0]});
   }
 }
 fs.writeFileSync(path.join(dest,'..','crests.json'),JSON.stringify({trace,spins},null,1));
 return tracks;
}
module.exports={makeCrests};
