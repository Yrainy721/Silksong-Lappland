'use strict';
const assert=require('node:assert/strict');
const {sample}=require('./lap-motion.cjs');
const {isGait}=require('./lap-run.cjs');
const main=require('../data/Lappland/motion.json');
const extra=require('../data/Lappland/extra.json');
assert.equal(main.gameVersion,extra.gameVersion);
const original=new Map(main.clips.filter(c=>c.name!=='Bind Silk').map(c=>[c.name,c]));
const libraries={
  'Scythe':'收割者','Dagger':'漫游者','Warrior':'野兽','Drill Lance':'建筑师','Whip':'女巫','Shaman':'萨满'
};
function crest(c){return c.library?.match(/^Hornet CrestWeapon (.+) Anim$/)?.[1]}
const gaitNames={'Walk Q':'快步','Land To Run':'落地接跑','Idle To Run Short':'短起步','Sprint Lv2':'疾跑二段',
 'Sprint Lv3':'疾跑三段','Slash To Run':'攻击接跑','Dash To Run':'冲刺接跑','Mantle Land To Run':'翻越接跑'};
const terms={'Slash':'横斩','SlashAlt':'反手斩','UpSlash':'上劈','Slash_Charged':'蓄力斩','Dash Upper':'冲刺上挑',
 'Dash Upper Antic':'冲刺上挑起手','Dash Upper Recovery':'冲刺上挑收势','DownSpike':'下劈','DownSpike Antic':'下劈起手',
 'v3 Down Slash':'下劈横扫','v3 Down Slash Antic':'下劈蓄势','Dash Attack':'冲刺攻击','Wall Slash':'贴墙攻击'};
// Explicit body-only list. Names like Bind Silk, NeedleThrow Out, Parry
// Thread and the SlashEffect family belong to separate effect renderers.
const actions=new Map();
function alias(key,names){for(const n of names.split('|')){assert(!actions.has(n),n);actions.set(n,key)}}
alias('Land','Land Q|Hop Land|Slash Land|Mantle Land|Bonked Land|Super Hard Land|HardLand Greymoor|Ring Drop Impact');
alias('Run To Idle','Skid End 1|Skid End 2|Walk To Idle|Mantle Land To Idle|Exit To Idle|Exit Door To Idle|Slide Brake End|Slide Fast End|GetUpToIdle|Sprintmaster ToIdle|Sprintmaster ToIdle Smooth');
alias('Walk','Land To Walk|Run To Walk|Map Walk|Enter|Exit');
alias('Turn','TurnWalk|Turn Quick|Map Turn|Umbrella Turn|TurnToFG|Swim Dash Turn|Ring Turn');
alias('Idle','Idle Rest|Idle Windy|Idle Updraft|Talking Standard|Updraft Idle|Surface Idle|Map Idle|Map Away|Map Open|Super Jump Antic Cancel|Taunt Idle|Taunt End to Idle');
alias('LookUp','LookUp Windy|LookUp Updraft|Hurt Look Up|Look Up Half|LookingUp|Ring Look Up|Look Up Talk');
alias('LookDown','LookDown Windy|LookDown Updraft|Hurt Look Down|LookDown Slight|Look Down Talk');
alias('LookUpEnd','LookUpToIdle|LookUpEnd Windy|LookUpEnd Updraft|Hurt Look Up End|Look Up Half End|Ring Look Up End');
alias('LookDownEnd','LookDownToIdle|LookDownEnd Windy|LookDownEnd Updraft|Hurt Look Down End|LookDown Slight End|Ring Look Down End');
alias('Idle Hurt','Idle Hurt Windy|Idle Hurt Talk|Idle Hurt Listen|Idle Hurt NoNeedle|Wound|Stun|Weakened Stun|Prostrate|Kneeling|Charge Up Bench|Hazard Respawn');
alias('Hurt To Idle','Weakened Stun End|Prostrate Rise|Wake|Wake Up Ground|Respawn Wake|Collect Stand 1|Collect Stand 2|Collect Stand 3');
alias('Recoil','Wound Zap|Bonked|Bonked Fast|Grab Escape|Roar Lock|Swim Dash Bonk|Super Jump Hit Roof|Super Jump Hit Roof Q');
alias('Death','Acid Death|Spike Death|Death Final');
alias('Recoil Twirl','Sprint Recoil|Walljump Somersault|Hop To Somersault|Somersault Pin Drop|Mantle Cancel To Jump Backwards');
alias('Airborne','Mantle Vault|Mantle Cancel To Jump|Shuttlecock|Shuttlecock Antic|Scuttle Jump|Scuttle Vault|Super Jump Throw|Super Jump Throw Wait|Super Jump Jump Antic|Super Jump Catch Cancel|Super Jump Loop Cancel|Updraft Rise|Updraft Rise Turn|Updraft Shoot|Updraft Antic DJ|Ring Eject|Surface In|Surface InToIdle|Surface IdleToSwim|Surface TurnToSwim|Pod Bounce');
alias('Fall','Super Jump Fall|Scuttle Fall|Silk Charge End|Umbrella Inflate|Umbrella Inflate Antic|Umbrella Float|Umbrella Deflate|Updraft Antic|Updraft End');
alias('Wall Cling','Mantle Cling|Wall Scramble Antic|Ring Grab Hornet|Ring Grab Rail|Scuttle Climb End');
alias('Wall Scramble','Wall Scramble End|Wall Scramble Repeat|Wall Scramble Quickened|Wall Scramble Mantle|Scuttle Climb');
alias('Dash','Scuttle Start|Scuttle Loop|Scuttle TurnToLoop|Slide Start|Slide Normal|Slide Fast|Slide Brake|Parry Dash|Swim Dash');
alias('Air Dash','Harpoon Dash|Silk Charge|Silk Charge Zap|Super Jump Loop');
alias('Dash To Idle','Scuttle End|Parry Recovery Skid|Sprintmaster LandToStart');
alias('Dash Attack Antic','Parry Stance|Parry Ready|Parry Stance Ground|Harpoon Antic|NeedleThrow AnticG|NeedleThrow AnticA|Sprintmaster Start|Sprintmaster Low|Super Jump Antic|Silk Charge Antic|Silk Charge Antic Zap');
alias('Dash Attack Recover','Parry Recover|Parry Recover Ground|Harpoon Catch|Harpoon Catch Back|NeedleThrow Catch|Silk Charge Recover|Silk Charge Recover Zap|Silk Bomb Recover|AirSphere End');
alias('Slash','ToolThrow M|ToolThrow Q|NeedleThrow Throwing|Harpoon Throw|Parry Clash|Weak TryAttack|Silk Boss Needle Cast');
alias('SlashAlt','ToolThrowAlt Q|Taunt');
alias('UpSlash','ToolThrow Up|AirSphere Attack');
alias('Wall Slash','ToolThrow Wall');
alias('BindCharge Ground','BindCharge Twirl Ground|Reserve BindCharge Ground|BindCharge GrabNeedle|BindCharge Witch|BindCharge Witch Long|BindCharge Witch Quick|Charge Up|Bind First|Bind Cursed Start|Bind Cursed Mid|Silk Bomb Antic|Silk Bomb Antic Q|Silk Bomb Loop|Quick Craft Ground|Collect Normal 1|Collect Normal 1 Q|Collect Normal 2|Collect Normal 3|Collect Normal 3 Q');
alias('BindCharge Air','BindCharge Twirl Air|Reserve BindCharge Air|Charge Up Air|Quick Craft Air|AirSphere Antic|AirSphere RepeatAntic');
alias('BindBurst Ground','BindBurst First|Reserve BindBurst Ground|Bind Cursed End|Bind First End|Bind First Stand');
alias('BindBurst Air','Reserve BindBurst Air');
alias('Sit Idle','Sit Lean|Sit Map Open|Sit Map Close|Sit Craft|Map Update|SitLook 1|SitLook 2|SitLook 3|SitLook 4|Wake To Sit|Sit Impact');
const selected=extra.clips.filter(c=>crest(c)||(!original.has(c.name)&&(actions.has(c.name)||isGait(c.name))));
for(const c of selected){
 const type=crest(c);
 if(type)assert(libraries[type],c.library);
 else assert.equal(c.library,'Knight');
 c.label=type?libraries[type]+' · '+(terms[c.name]||c.name):gaitNames[c.name]||c.name;
}
// Clip, collection AND sprite are the lookup key. Order determines how an
// exact duplicate is handled. The reaper clip owns its shared finish.
const clips=[...original.values(),...selected].sort((a,b)=>Number(crest(b)==='Scythe')-Number(crest(a)==='Scythe'));
const data={...main,clips};
function poseFor(set,c,i){
 const {name:n,frames:f}=c;
 const type=crest(c);
 if(isGait(n))return sample(set,c,i);
 const t=i/Math.max(1,f.length-1),arc=Math.sin(t*Math.PI),boc=set.id==='boc';
 function use(key,u=t){
   const src=original.get(key);
   if(!src)throw Error('缺少模板 '+key+' / '+c.library+' '+n);
   let last=src.frames.length-1;
   if(key==='Slash')last=3;
   return sample(set,src,Math.round(u*last));
 }
 function shot(anim,q,opts={}){
   return sample(set,{...c,shot:{anim,q,info:c.label,...opts}},i);
 }
 // Both outfits have their own forward arc. Interpolate the arm angles
 // on the rig before resolving IK so the hands stay on the grips.
 function cut(a,opts={}){
   return shot(boc?'Combat':'Skill',boc?.394:.79,{armL:a,armR:a*.9,head:-a*.13,wave:9,...opts});
 }
 if(!type){
   if(original.has(n))return sample(set,c,i);
   if(n==='Super Jump Loop')return shot('Idle',t,{kind:'air',angle:-12,bow:6,armL:136,armR:-20,tipR:-122,kneeR:24,wave:20});
   if(n==='ToolThrow Up')return cut(25+65*arc,{bow:-8,head:15});
   if(n==='AirSphere Attack')return cut(40+48*arc,{kind:'air',kneeL:21,kneeR:25});
   if(/^ToolThrow(Alt)? [MQ]$|^NeedleThrow Throwing$|^Harpoon Throw$/.test(n))return cut(16-27*t,{bow:8*arc,kind:n==='Harpoon Throw'?'air':'ground'});
   if(/^Slide (Fast|Start|Brake|Normal)$/.test(n))return shot('Idle',t,{drop:22,bow:20,head:12,tipL:-115,tipR:-124,stepL:22,stepR:-25,wave:14});
   return use(actions.get(n));
 }
 // The reaper libraries reuse several Knight frames in the middle of
 // cuts. Use the same stroke across that boundary, including repeated IDs.
 if(type==='Scythe'){
   if(n==='Slash'){
     if(i===0)return shot('Combat',.32,{bow:-5});
     if(i<=2)return cut(i===1?34:0,{bow:i===1?1:7});
     if(i===6)return shot('Combat',.94);
     return shot('Combat',i===4?.73:.58,{bow:i===4?1:6,wave:i===4?4:11,armL:i===4?10:0,armR:i===4?9:0});
   }
   if(n==='SlashAlt'){
     if(i===0)return shot('Attack',.3,{drop:7});
     if(i<4)return cut([-1,-32,-1,36][i],{bow:4,drop:3});
     return shot('Attack',[.50,.72,.95][i-4]);
   }
   if(n==='UpSlash'||n==='Dash Upper'){
     const up=n==='UpSlash',p=up?[0,0,1,2,3,4,5,6][i]:[1,2,3,4,5,6][i];
     if(!p)return shot('Attack',.28,{drop:8});
     if(p<=4)return cut([0,26,64,87,103][p],{head:16,bow:-7,kind:up?'ground':'air',kneeL:up?0:18,kneeR:up?0:27});
     return shot('Attack',p===5?.61:.85,{kind:up?'ground':'air',head:p===5?11:4});
   }
   if(n==='Dash Upper Recovery')return use('Airborne',.42+.56*t);
 }
 if(/^(?:v3 Down Slash|DownSpike) Antic|^DownSpike Charge$/.test(n))
   return shot('Combat',.24+t*.115,{kind:'air',angle:-10,kneeL:26,kneeR:32,bow:-4,head:-14});
 if(/^(?:v3 Down Slash|DownSpike(?: Old| Charged)?|DownSlash(?:Alt)?|Downspike Followup|Drill Grind(?: Charged)?)$/.test(n)){
   const sweep=n==='v3 Down Slash',stab=n.includes('Drill')||type==='Drill Lance';
   if(sweep&&i>=6)return use('Downspike Recovery',i===6?.67:1);
   if(/^DownSlash/.test(n)&&t>.72)return use('Downspike Recovery',.65+.35*t);
   const a=sweep?[12,-10,-32,-56,-66,-59][i]:stab?-44+4*Math.cos(i*Math.PI):-25-30*arc;
   return cut(a,{kind:'air',angle:sweep?26:stab?37:29,head:-8,stepL:11,stepR:-17,kneeL:20,kneeR:31,wave:13});
 }
 if(/^Down[Ss]pike Recovery$/.test(n))return use('Downspike Recovery');
 if(n==='Dash Upper Antic'||/^Dash Attack (Antic|Charge)/.test(n))return use('Dash Attack Antic',.35+.65*t);
 if(n==='Dash Attack Recover')return use('Dash Attack Recover',.35+.65*t);
 if(n==='Dash Attack Leap')return use('Sprint Air',.2+.6*t);
 if(n==='Wanderer DashRecoil')return use('Recoil');
 if(/Dash Attack|RecoilStab|NeedleArt Dash|Sprint Followup|Revenge Slash/.test(n))
   return cut((n.endsWith('Alt')?-1:1)*(12-23*t),{bow:8+4*arc,drop:5,stepL:6,stepR:-7,wave:14});
 if(/SpinBall/.test(n)){
   if(n.includes('Antic'))return use('DownSpike Antic');
   const phase=i/f.length;
   return shot('Idle',phase,{kind:'air',angle:360*phase,kneeL:33,kneeR:35,bow:18,head:-9,armR:-28,armL:38,tipL:18,tipR:-134,wave:10});
 }
 if(/^Rage Bind|^BindCharge/.test(n))return use((/Burst|End/.test(n)?'BindBurst':'BindCharge')+(/Air/.test(n)?' Air':' Ground'));
 if(/^Rage Idle/.test(n)||n==='Taunt')return shot('Idle',t,{bow:12,drop:8,armL:18+12*arc,armR:-25,tipR:-101,wave:8});
 if(n.includes('Slash_Charged'))return use('Slash_Charged',n.endsWith('_Loop')?.27+.28*arc:t);
 if(n==='Wall Slash')return use('Wall Slash',t*.52);
 if(n==='UpSlash')return use('UpSlash');
 if(/^Slash(Alt)?( Old)?$/.test(n))return use(n.includes('Alt')?'SlashAlt':'Slash');
 throw Error('未分配姿势 '+c.library+' '+n);
}
module.exports={data,poseFor,crest,actions};
