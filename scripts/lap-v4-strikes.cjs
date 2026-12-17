'use strict';
const {frame:F,ready,blend,keyframe,perform,clamp}=require('./lap-v4-pose.cjs');
const {crest}=require('./lap-extra.cjs');
// Each hand is [upper arm, forearm, blade]. Positive angles point down.
// Index by the original sprite's first occurrence. Each repeated ID must
// land on exactly the same pose, even for different crest libraries.
const setPose=(p,extra)=>({...p,...extra});
const hold=F([98,71,13],[93,58,7],2,4,1,3,-1,2);
const back=F([144,162,-166],[73,42,-51],-5,8,-4,6,2,-8);
const high=F([107,112,160],[33,-21,-68],-4,7,1,8,7,-4);
const backLow=F([132,139,164],[107,76,16],10,16,-3,7,0,6);
const low=F([76,65,9],[105,91,17],17,18,5,10,4,9);
const point=F([42,12,-6],[140,170,177],11,11,11,10,0,15);
const counter=F([132,145,166],[24,0,-5],14,13,11,10,1,18);
const split=F([141,158,169],[19,-4,8],12,10,6,8,2,20);
const twin=F([48,26,6],[18,-7,-16],12,12,10,11,3,15);
const draw=F([104,67,-6],[135,147,164],6,9,1,6,2,15,{lag:24});
const raised=F([118,137,167],[36,1,-53],-3,9,4,8,9,3);
const under=F([67,42,19],[62,12,4],17,18,7,11,3,11);
const stab=F([46,15,6],[23,7,-6],20,20,13,12,6,25,{kneeR:4,footR:-9});
const thrust=F([44,20,6],[18,5,-2],16,16,13,11,5,22);
const recoil=F([97,55,3],[86,32,-12],2,11,0,8,3,-6,{lag:16});
const coil=F([139,163,-151],[153,179,-174],11,17,-6,10,2,-11);
const open=F([161,181,-143],[21,-20,-34],-6,7,1,9,10,12);
const cross=F([55,17,-19],[53,36,14],9,13,8,10,2,12);
const tear=F([70,47,9],[20,-15,-52],21,19,11,13,2,24);
const crouch=F([118,135,165],[98,58,2],25,26,3,12,4,13);
const reach=F([135,159,170],[5,-26,-83],-7,5,5,10,18,17);
const lift=F([118,128,158],[11,-19,-63],-6,7,4,9,14,12);
const arch=F([99,123,158],[18,-19,-89],-12,2,0,8,20,8,{lag:16});
const guard=F([91,20,-21],[82,26,13],-3,10,-4,6,1,-3);
const brake=F([132,148,164],[138,150,178],19,18,7,8,5,17,{lag:22});
const names={'Knight':'猎人','Scythe':'收割者','Dagger':'漫游者','Warrior':'野兽','Whip':'女巫','Shaman':'萨满','Drill Lance':'建筑师'};
const quick=F([65,39,-9],[107,74,18],8,6,6,6,1,10);
const quickFar=F([114,131,159],[41,11,-7],10,8,7,7,1,9);
const recover=blend(hold,ready,.57);
const swing={
 Knight:[[hold,point,under,draw,hold],[backLow,counter,lift,raised,hold]],
 Scythe:[[back,high,twin,under,setPose(under,{lean:20,dip:20,wind:16}),under,hold],
         [coil,low,thrust,tear,split,quickFar,recover]],
 Dagger:[[hold,quick,point,draw,hold],[hold,quickFar,counter,hold]],
 'Drill Lance':[[backLow,thrust,stab,setPose(thrust,{wind:26,lag:31}),recoil,hold],
                [guard,counter,stab,thrust,draw,hold]],
 // The last four frames share Knight's exact IDs with its basic slash.
 Whip:[[backLow,coil,back,high,point,under,draw,hold],
       [guard,back,coil,low,counter,lift,raised,hold]],
 Warrior:[[crouch,tear,cross,backLow,hold],[backLow,point,counter,split,crouch]]
};
const charge={
 Knight:[backLow,back,high,twin,under,draw,quickFar,hold,ready],
 Scythe:[backLow,coil,back,open,thrust,under,draw,hold],
 Dagger:[hold,quick,point,under,recoil,counter,draw,hold],
 'Drill Lance':[hold,backLow,coil,guard,stab,thrust,point,counter,hold],
 Whip:[hold,coil,back,open,high,twin,under,draw],
 Warrior:[crouch,backLow,tear,point,counter,cross,split,hold],
 Shaman:[hold,raised,open,arch,reach,split,cross,under,draw,ready]
};
const air=(p,opts={})=>({...p,air:true,stepL:8,stepR:-9,kneeL:19,kneeR:26,dip:1,spread:0,shift:0,...opts});
const jump=air(F([124,138,166],[102,75,24],10,0,0,0,5,12));
const rise=air(reach,{kneeL:13,kneeR:34,wind:22,roll:-7});
const downPrep=air(raised,{look:-8,roll:-13,lean:6,kneeL:30,kneeR:31});
const diag=air(F([49,36,35],[29,22,27],11,0,0,0,-7,18),{roll:15});
const dive=air(F([62,58,65],[62,51,77],15,0,0,0,-11,16),{roll:14,kneeL:24,kneeR:29});
const sweepDown=air(F([57,66,89],[43,61,51],13,0,0,0,-9,21),{roll:18,kneeL:24,kneeR:30});
const spring=air(quickFar,{lean:6,look:-9,roll:10,kneeL:29,kneeR:34});
const tunnel=air(F([47,42,41],[31,27,43],12,0,0,0,-5,21),{roll:47,kneeL:12,kneeR:16,stepL:-5,stepR:5});
const dropRight=air(F([55,66,79],[117,137,149],12,0,0,0,-8,19),{roll:10});
const dropLeft=air(F([134,148,157],[65,66,78],11,0,0,0,-7,18),{roll:9});
const endAir=air(F([119,144,162],[108,77,27],4,0,0,0,-6,10),{kneeL:15,kneeR:18});
const anticipation=air(back,{kneeL:26,kneeR:28,look:-11});
const punch=air(thrust,{kneeL:23,kneeR:16,roll:-4});
function choose(row,i,n){
 return row.length===n?row[i]:keyframe(row,i/Math.max(1,n-1));
}
function strike(c,i){
 const profile=crest(c)||'Knight',bare=c.library==='Hornet Cloakless Anim';
 const name=c.name.replace(/^Copy of /,'').replace(/ Old$/,'');
 const total=c.frames.length;
 const keys=Object.keys(c.sprites),j=keys.indexOf(c.frames[i].id),count=keys.length;
 const seq=(...poses)=>choose(poses,j,count),t=i/Math.max(1,total-1);
 const all=(...poses)=>choose(poses,i,total);
 if(name==='Slash'||name==='SlashAlt'){
   if(bare)return name==='Slash'?all(hold,back,point,under,draw,recoil,hold,ready):all(backLow,counter,lift,raised,split,quickFar,hold,ready);
   const row=swing[profile][Number(name==='SlashAlt')];
   return all(...row);
 }
 if(name==='UpSlash'){
   if(profile==='Scythe')return seq(backLow,under,raised,lift,reach,arch,hold);
   if(profile==='Dagger'||profile==='Drill Lance')return seq(hold,raised,reach,lift,hold);
   return seq(backLow,lift,reach,arch,hold);
 }
 if(name==='Wall Slash'){
   const a=profile==='Knight'?all(guard,quick,point,under,quick,hold,recover):seq(guard,quick,point,hold);
   return air(a,{wall:true,face:-1,freeLeft:true,far:[164,193,176],
     roll:-7,kneeL:22,kneeR:26,stepR:-42,footR:-34});
 }
 if(name==='Slash_Charged'||name==='Slash_Charged_Loop'){
   const row=charge[profile];
   return name.endsWith('Loop')?seq(...row.slice(2)):seq(...row);
 }
 if(name==='Dash Upper Antic')return seq(brake,crouch);
 if(name==='Dash Upper')return seq(air(under),punch,air(lift),rise,air(arch),jump);
 if(name==='Dash Upper Recovery')return seq(jump,spring,endAir);
 if(name==='Dash Attack Leap')return seq(anticipation,air(raised));
 if(/^Dash Attack Antic/.test(name)||name==='Dash Attack Charge'){
   const from=profile==='Shaman'?raised:profile==='Warrior'?crouch:brake;
   const to=profile==='Dagger'?guard:profile==='Drill Lance'?coil:backLow;
   return total===1?to:all(from,to);
 }
 if(name==='Dash Attack'||name==='Dash Attack Slash'||/^Dash Attack [12]$/.test(name)){
   if(profile==='Scythe')return seq(point,twin,under,draw);
   if(profile==='Warrior')return seq(air(tear),punch,air(cross),jump);
   if(profile==='Shaman')return seq(air(raised),rise,punch,air(under),spring,endAir);
   if(profile==='Drill Lance')return seq(thrust,stab,setPose(stab,{dip:17,wind:28,lag:32}));
   if(profile==='Whip')return name.endsWith('1')?seq(tear,split,high):seq(twin,under);
   return seq(quickFar,stab,point);
 }
 if(name==='Dash Attack Recover')return count===1?draw:seq(draw,recover);
 if(name.startsWith('Wanderer Dash Attack'))return name.endsWith('Alt')?all(quickFar,counter,split,counter,hold):all(quick,point,under,draw,hold);
 if(name==='Wanderer DashRecoil')return all(air(recoil),air(guard),spring,endAir);
 if(name==='Wanderer RecoilStab')return seq(recoil,hold,quick,point,under,draw);
 if(name==='NeedleArt Dash')return seq(crouch,tear,point,counter,split,cross,under,backLow);
 if(name==='Sprint Followup'||name==='Revenge Slash')return seq(raised,tear,split);
 if(/^(DownSpike|v3 Down Slash) Antic$/.test(name))return seq(jump,anticipation,downPrep);
 if(name==='v3 Down Slash')return seq(punch,diag,dive,sweepDown,dropRight,dropLeft,spring,endAir);
 if(name==='DownSpike Charge')return seq(anticipation,downPrep,air(coil),air(guard),downPrep,air(guard),downPrep);
 if(name==='DownSpike'||name==='DownSpike Charged'||name.startsWith('Drill Grind')){
   if(profile==='Drill Lance')return setPose(tunnel,{roll:47+4*Math.sin(j*Math.PI/2),wind:18+4*Math.cos(j*Math.PI),kneeR:12+4*(j%2)});
   if(profile==='Scythe')return seq(diag,dive,sweepDown,dropRight,dropLeft,spring,endAir);
   if(profile==='Whip')return seq(punch,diag,sweepDown,dropLeft,air(split),spring);
   return seq(setPose(diag,{roll:19}),diag,setPose(diag,{roll:13,wind:21}),diag);
 }
 if(name==='DownSlash'||name==='DownSlashAlt'){
   if(profile==='Shaman')return seq(air(open),downPrep,dive,sweepDown,dropRight,spring,endAir);
   const p=name.endsWith('Alt')?dropLeft:dropRight;
   return seq(jump,downPrep,p,dive,p,spring,endAir);
 }
 if(name==='Downspike Followup')return seq(dropLeft,dive,dropRight,spring);
 if(/^Down[Ss]pike Recovery$/.test(name)){
   if(profile==='Scythe')return seq(spring,jump,endAir);
   return seq(sweepDown,spring,jump,endAir);
 }
 if(name.includes('SpinBall')){
   if(name.includes('Antic'))return seq(anticipation,air(coil));
   if(name.includes('Bounce'))return spring;
   if(name.includes('Launch'))return seq(air(crouch),air(twin));
   const cycle=name==='Dash SpinBall'?[0,72,144,264,384,504]:name.includes('Rebound')?[72,144,216,288]:null;
   const turn=cycle?cycle[j%cycle.length]:j*360/count;
   const rage=name.includes('Rage');
   return air(F([132,151,rage?-152:175],[58,22,-14],23,0,0,0,-8,18),{roll:turn,depthNear:.72,depthFar:.74,kneeL:30,kneeR:35,stepL:1,stepR:5});
 }
 if(profile==='Shaman'&&name.startsWith('BindCharge')){
   const power=F([126,155,180],[40,4,-58],-6,6,1,4,14,10);
   if(/Burst|End/.test(name))return all(open,raised,hold);
   const a=blend(hold,power,clamp(i/Math.max(1,c.loop||3)));
   const wave=3*Math.cos(2*Math.PI*(i-c.loop)/Math.max(1,total-c.loop));
   a.look+=wave;a.wind+=wave*2;
   if(name.endsWith('Land'))a.dip+=13*(1-t);
   return name.endsWith('Air')?air(a):a;
 }
 if(profile==='Warrior'&&name.startsWith('Rage Bind')){
   const burst=name.includes('Burst');
   const phase=Math.cos(2*Math.PI*(i-c.loop)/Math.max(1,total-c.loop)),compressed=setPose(crouch,{dip:24+2*phase,look:-9,lean:23,wind:16+phase*6});
   if(burst)return seq(compressed,back,open,split,backLow);
   const a=blend(hold,compressed,clamp(i/Math.max(1,c.loop||total-1)));
   return name.includes('Grounded')?a:air(a,{kneeL:28,kneeR:33,roll:phase*3});
 }
 if(name==='Rage Idle'||name==='Rage Idle End')return name.endsWith('End')?hold:setPose(crouch,{dip:17+3*Math.cos(t*2*Math.PI),wind:12});
 if(name==='Taunt'&&profile==='Warrior')return seq(hold,crouch,open,back,split);
 if(/^Parry Stance/.test(name))return seq(hold,guard,raised,guard,guard);
 if(name==='Parry Clash')return seq(guard,cross,recoil);
 if(name==='Parry Dash')return seq(backLow,stab,point,counter,under,draw);
 if(name==='Parry Recovery Skid')return seq(brake,backLow,hold);
 if(/^Parry Recover/.test(name))return seq(guard,draw,hold);
}
function combat(set,c,i){
 const k=strike(c,i);
 if(!k)return;
 const profile=crest(c)||'Knight',p=i/Math.max(1,c.frames.length-1);
 const fierce=profile==='Warrior'||/Charged|Rage|Revenge|Dash Upper/.test(c.name);
 let expression;
 if(fierce&&p>=.23&&p<=.65)expression='smile';
 else if(p<.32&&/Antic|Charge|SpinBall|Rage Bind/.test(c.name))expression='focus';
 const emphasis=k.wind>16&&k.lean>8;
 return perform(set,{...k,expression,lag:k.lag??(emphasis?k.wind*.58:k.wind),q:.06+.08*p},names[profile]+' · '+c.name);
}
module.exports={strike,combat,hold,backLow,brake,point,draw,jump,endAir,air,under,thrust,split,guard};
