'use strict';
const {data,crest}=require('./lap-v401-grip.cjs');
const {frame:F,ready,blend,keyframe,clamp,aimArms,aimProps,follow,perform}=require('./lap-v4-pose.cjs');
const {strike,air}=require('./lap-v4-strikes.cjs');
const {runPose}=require('./lap-run.cjs');
const standard=n=>data.clips.find(c=>(!c.library||c.library==='Knight')&&c.name===n);
const join=standard('Slash To Run');
// Hand paths in the facing half-plane. A cut leads from the elbow,
// the wrist lags behind as the elbow retracts. Foreshorten in depth for
// the switch of hands rather than taking a shortcut through the back.
const low=F([102,77,18],[110,91,6],5,8,1,5,1,5);
const poised=F([108,82,16],[85,45,-2],2,4,1,3,0,3);
const close=F([109,95,19],[101,75,8],4,6,1,3,1,5,{lag:12});
const cut=F([42,9,-7],[104,80,13],13,12,12,11,1,20,{depthFar:.74});
const pass=F([57,33,12],[100,65,-6],16,17,9,11,4,12,{lag:21,depthFar:.83});
const backIn=F([97,73,20],[88,50,-5],8,10,2,6,2,6,{lag:17,depthNear:.94});
const cross=F([104,73,15],[29,0,-8],12,13,9,11,0,17,{depthNear:.7});
const diagonal=F([101,70,12],[28,-15,-45],-3,7,5,8,7,8,{depthNear:.78});
const angleIn=F([107,89,21],[71,25,-17],-2,6,2,6,5,2,{lag:13,depthFar:.94});
const lift=F([95,65,8],[22,-13,-53],-1,9,4,9,14,15,{depthNear:.72});
const high=F([98,75,17],[8,-22,-85],-10,4,2,9,21,14,{lag:18,depthNear:.79});
const arc=F([99,82,18],[41,-4,-52],-8,6,2,7,14,7,{lag:17,depthNear:.84});
const highIn=F([108,88,20],[76,35,-11],-1,5,1,4,6,3,{lag:11});
const guard=F([87,22,-17],[78,27,16],-2,10,-4,7,1,0,{depthNear:.88,depthFar:.83});
const thrust=F([48,11,4],[23,1,-8],18,16,13,11,6,23);
const split=F([55,19,7],[19,-9,-24],11,13,10,10,5,22);
const brake=F([74,54,9],[58,14,-3],22,23,6,10,5,18,{lag:26,depthNear:.87});
const plant=F([96,75,19],[61,22,0],17,18,4,8,1,14,{lag:22,depthNear:.83});
const sink=F([96,57,14],[58,15,-7],25,26,3,9,2,18,{lag:7,depthNear:.75});
const toe=F([105,93,22],[94,72,12],10,11,2,5,2,7,{lag:13,depthNear:.9});
const afloat=air(F([107,85,29],[95,68,15],6,0,0,0,-6,13),{kneeL:16,kneeR:20,stepL:10,stepR:-9});
const tuck=air(F([96,80,37],[85,54,17],8,0,0,0,-9,18),{roll:5,kneeL:24,kneeR:33,lag:23});
const below=air(F([74,68,64],[61,52,40],13,0,0,0,-12,22),{roll:10,kneeL:30,kneeR:26,lag:18});
const plumb=air(F([61,63,73],[49,43,65],14,0,0,0,-14,21),{roll:15,kneeL:28,kneeR:29});
const plumbAlt=air(F([67,58,52],[57,58,76],12,0,0,0,-13,22),{roll:12,kneeL:27,kneeR:23});
const slashStart=air(F([82,41,-4],[65,3,-32],2,0,0,0,-6,7),{roll:-9,kneeL:28,kneeR:31});
const aimDown=air(F([57,31,31],[49,21,29],13,0,0,0,-10,19),{roll:14,kneeL:24,kneeR:26});
// Values are sampled by distinct collection frame, not elapsed time. A
// repeated sprite in a combo, hold or recovery stays byte-identical.
function phase(c,i){
 const keys=Object.keys(c.sprites),j=keys.indexOf(c.frames[i].id),m=keys.length;
 return {j,m,u:j/Math.max(1,m-1),t:i/Math.max(1,c.frames.length-1)};
}
const forwardPath=[poised,cut,pass,backIn,close];
const reversePath=[low,cross,diagonal,angleIn,close];
const returnFromAbove=[low,lift,high,arc,highIn];
function attack(c,i){
 const name=c.name.replace(/^Copy of /,'').replace(/ Old$/,'');
 const profile=crest(c)||'Knight',{j,m,u}=phase(c,i);
 const seq=(...keys)=>keyframe(keys,u);
 const old=strike(c,i);
 if(!old)return;
 if(name==='Slash'||name==='SlashAlt'){
   const alt=name==='SlashAlt',h=alt?reversePath:forwardPath;
   if(profile==='Knight'){
     // Default Slash has only four unique frames. Its first and last
     // slot is shared so the loop closes on the same tucked guard.
     if(!alt&&m===4)return [poised,cut,pass,backIn][j];
     return seq(...h);
   }
   if(profile==='Whip'){
     if(m>=7&&j<m-4)return old;
     return (alt?reversePath:forwardPath)[1+j-(m-4)]||close;
   }
   if(profile==='Scythe')return alt
     ?seq(strike(c,0),low,thrust,split,diagonal,angleIn,close)
     :seq(strike(c,0),lift,split,pass,{...pass,dip:20,lean:19,lag:26},close);
   if(profile==='Drill Lance')return seq(alt?guard:low,alt?cross:cut,thrust,
       {...thrust,wind:25,lag:30,depthFar:.93},alt?angleIn:backIn,close);
   if(profile==='Dagger')return alt?seq(poised,cross,angleIn,close)
     :seq(poised,{...cut,lean:8,depthNear:.92},cut,backIn,close);
   if(profile==='Warrior')return seq({...low,lean:22,dip:24},alt?cut:split,alt?cross:thrust,
       alt?angleIn:brake,{...close,lean:9,dip:12});
   return seq(...h);
 }
 if(name==='UpSlash'){
   if(profile==='Scythe')return seq(low,pass,diagonal,lift,high,arc,highIn);
   const k=seq(...returnFromAbove);
   return profile==='Dagger'?{...k,depthFar:.87}:k;
 }
 if(name==='DownSlash'||name==='DownSlashAlt'||name==='v3 Down Slash'){
   const d=name==='DownSlashAlt'?plumbAlt:plumb;
   if(name==='v3 Down Slash')return seq(air(thrust),aimDown,d,plumbAlt,below,
         {...below,roll:7,lean:9},tuck,afloat);
   return seq(afloat,slashStart,aimDown,d,below,tuck,afloat);
 }
 if(/^Down[Ss]pike Recovery$/.test(name)){
   if(profile==='Scythe'||profile==='Shaman')return seq(below,tuck,afloat);
   return seq(plumb,below,tuck,afloat);
 }
 if(name==='Downspike Followup')return seq(plumbAlt,plumb,below,tuck);
 if(/^DownSpike$/.test(name)&&['Scythe','Whip'].includes(profile))
   return seq(air(cut),aimDown,plumb,plumbAlt,below,tuck,afloat);
 if(name==='Dash Upper')return seq(air(pass),air(thrust),air(lift),air(high),air(arc),air(angleIn));
 if(name==='Dash Upper Recovery')return seq(air(angleIn),air(poised),air(close),afloat);
 if(name==='Dash Attack Recover')return m===1?backIn:seq(backIn,close);
 if(name==='Dash Attack'||name==='Dash Attack Slash'||/^Dash Attack [12]$/.test(name)){
   if(profile==='Shaman')return seq(air(diagonal),air(high),air(thrust),air(pass),tuck,afloat);
   if(profile==='Warrior')return seq(air(split),air(thrust),air(guard),afloat);
   if(profile==='Drill Lance')return old;
   if(profile==='Whip')return name.endsWith('1')?seq(split,cross,diagonal):seq(thrust,pass);
   return profile==='Scythe'?seq(cut,split,pass,backIn):seq(cross,thrust,cut);
 }
 if(name.startsWith('Wanderer Dash Attack'))return seq(...(name.endsWith('Alt')?reversePath:forwardPath));
 if(name==='Wanderer DashRecoil')return seq(air(poised),air(guard),tuck,afloat);
 if(name==='Wanderer RecoilStab')return seq(guard,poised,cut,thrust,pass,backIn);
 if(name==='NeedleArt Dash')return seq(low,split,cut,cross,diagonal,thrust,pass,backIn);
 if(name==='Sprint Followup'||name==='Revenge Slash')return seq(diagonal,split,pass);
 if(name==='Slash_Charged'||name==='Slash_Charged_Loop'){
   // Some crests repeat their mid-combo sprites after a different
   // finish. Keep those thrusts and feints separate from the last guard.
   if(profile==='Dagger')return m===6
      ?seq(cut,pass,cross,angleIn,guard,close)
      :seq(poised,guard,cut,pass,cross,angleIn,split,close);
   if(profile==='Drill Lance')return seq(low,strike(c,2),guard,cut,thrust,pass,backIn,cross,close);
   if(profile==='Whip'&&name.endsWith('Loop'))return seq(guard,lift,split,cut,pass,backIn);
   if(profile==='Warrior')return seq(low,{...guard,dip:19,lean:17},split,cut,cross,brake,backIn,close);
   if(profile==='Shaman')return seq(poised,lift,high,arc,diagonal,split,cross,pass,backIn,close);
   if(profile==='Scythe')return seq(low,strike(c,2),lift,high,split,pass,backIn,close);
   if(profile==='Whip')return seq(poised,strike(c,1),guard,lift,split,pass,backIn,close);
   return seq(low,strike(c,3),lift,split,thrust,pass,backIn,poised,ready);
 }
 if(name==='Parry Clash')return seq(guard,{...split,depthNear:.9},poised);
 if(name==='Parry Dash')return seq(guard,thrust,cut,cross,pass,backIn);
 if(name==='Parry Recovery Skid')return seq(brake,plant,close);
 if(/^Parry Recover/.test(name))return seq(guard,angleIn,poised);
 if(/^Parry Stance/.test(name))return seq(poised,guard,{...guard,lean:-5,dip:12,look:4},
   {...guard,lean:-3,dip:11,look:3},guard);
}
function transit(c,i){
 const n=c.name,f=c.frames[i],s=f.sprite||f.id,{u,t}=phase(c,i);
 if(/^idle\d+$/i.test(s)||/^Hornet_idle_cloakless/i.test(s))return;
 if(n==='Run To Idle'||n==='Run To Idle C'||n==='Dash To Idle'||n==='Skid End 1'||n==='Skid End 2'){
   const toRest=c.frames.findIndex(f=>/^(?:idle\d|Hornet_idle_cloakless)/i.test(f.sprite||f.id));
   const v=n==='Skid End 1'?u*.78:n==='Skid End 2'?1:toRest>0?i/Math.max(1,toRest-1):u;
   if(v>=1)return;
   return keyframe([{...plant,depthNear:.52,depthFar:.64},sink,plant,toe,close,ready],v);
 }
 if(['Downspike Recovery Land','Slash Land','Land','Land Q','Hop Land'].includes(n)){
   if(u===1)return;
   if(n==='Downspike Recovery Land')return keyframe([sink,plant,toe,ready],u);
   if(n==='Slash Land')return keyframe([pass,backIn,close,ready],u);
   const power=n==='Hop Land'?.64:n==='Land Q'?.83:1;
   const a=keyframe([plant,sink,plant,toe,close,ready],u);
   return {...a,dip:a.dip*power,lean:a.lean*power};
 }
 if(/^HardLand|^Super Hard Land|^Bonked Land/.test(n)){
   const d={...sink,near:[88,28,4],far:[48,3,-12],lean:32,dip:31,wind:22};
   return keyframe([plant,d,{...d,lean:29,wind:9},plant,toe,close],u);
 }
 if(n==='Airborne'||n==='Fall'||n==='Hop'){
   const w=(c.wrap===1&&i>=c.loop)?Math.sin(Math.PI*2*(i-c.loop)/Math.max(1,c.frames.length-c.loop)):0;
   const v=n==='Fall'?1:clamp(i/(c.loop||Math.max(1,c.frames.length-1)));
   const a=keyframe([air(close,{kneeL:16,kneeR:21}),air(poised,{lean:9,wind:14}),
      {...tuck,roll:0,look:8,lean:5},afloat],v);
   return {...a,kneeL:a.kneeL+3*w,kneeR:a.kneeR-3*w,wind:a.wind+4*w,lag:14+4*w,look:a.look+2*w};
 }
 if(n==='DownSpikeBounce 1'||n==='DownSpikeBounce 2'||n==='Recoil Twirl'){
   const {j,m}=phase(c,i);
   if(n==='DownSpikeBounce 1'||n==='Recoil Twirl'&&m===9){
     if(j<5)return;
     const w=2*Math.PI*(j-5)/Math.max(1,m-5);
     return {...afloat,kneeR:afloat.kneeR+Math.sin(w)*3,wind:15+Math.cos(w)*2};
   }
   if(u<.72)return;
   const k=blend(tuck,afloat,(u-.72)/.28);
   return {...k,roll:-(n==='Recoil Twirl'?360:180)*(1-u)};
 }
 if(n==='Double Jump'&&phase(c,i).j>=10){
   const w=phase(c,i).j*2*Math.PI/3;
   return {...afloat,kneeL:16+3*Math.sin(w),kneeR:19-3*Math.sin(w),wind:15+3*Math.cos(w),lag:18};
 }
 if(n==='Recoil')return keyframe([air(poised),air(guard,{roll:-12,kneeR:14,kneeL:21}),
   air(guard,{roll:-5,wind:-12}),afloat],t);
}
function running(set,c,i){
 const n=c.name;
 if(!['Slash To Run','Slash Land Run','Slash Land Run Alt'].includes(n))return;
 const target=n==='Slash To Run'?c:join;
 const pos=target===c?i:Math.max(0,target.frames.length-(c.frames.length-i));
 const u=i/Math.max(1,c.frames.length-1);
 const k=keyframe([n.endsWith('Alt')?angleIn:backIn,toe,
    F([124,117,28],[110,87,17],11,10,0,3,1,11,{depthNear:.31,depthFar:.43})],u);
 const result=runPose(set,target,pos,sk=>{
   follow(sk,6,10);
   sk.findBone('F_Weapon_A').scaleX*=k.depthFar??1;
   sk.findBone('F_Weapon_B').scaleX*=k.depthNear??1;
   sk.updateWorldTransform();aimArms(sk,k);sk.updateWorldTransform();
   aimProps(sk,k,set.id==='boc');sk.updateWorldTransform();
 });
 return {...result,info:'收势接步 · '+n,hands:k};
}
function recovery(set,c,i){
 if(c.library&&c.library!=='Knight'&&c.library!=='Hornet Cloakless Anim'&&!crest(c))return;
 const run=running(set,c,i);if(run)return run;
 const k=attack(c,i)||transit(c,i);
 if(!k)return;
 const p=i/Math.max(1,c.frames.length-1);
 const fierce=crest(c)==='Warrior'||/Charged|Revenge|Dash Upper/.test(c.name);
 const expression=fierce&&p>=.23&&p<=.65?'smile':p<.32&&/Antic|Charge/.test(c.name)?'focus':undefined;
 const a=perform(set,{...k,expression,lag:k.lag??(k.wind>16&&k.lean>8?k.wind*.58:k.wind),q:.06+.08*p},
   '方向收势 · '+c.name);
 return {...a,hands:k};
}
module.exports={recovery,attack,transit,afloat,guard,plumb,low,cut,close,diagonal,pass};
