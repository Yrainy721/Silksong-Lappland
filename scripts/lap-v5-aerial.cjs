'use strict';
const {project,travel,between,at,lift,climb,sail,vault,falling,open,cresting,coil,streak}=require('./lap-v5-flight.cjs');
const {slots}=require('./lap-v403-motion.cjs');
const {clamp,blend}=require('./lap-v4-pose.cjs');
const old=require('./lap-v403.cjs');
const {crest}=old;
const tau=Math.PI*2;
const primary=c=>!c.library||c.library==='Knight'||c.library==='Hornet Cloakless Anim';
const swings=/^(Slash|SlashAlt|UpSlash|Slash_Charged|Slash_Charged_Loop)$/;
const mixed=/^(Parry Stance|Parry Recover|Parry Ready|Parry Clash|Parry Dash|ToolThrow M|ToolThrow Q|ToolThrowAlt Q|ToolThrow Up|Harpoon Antic|Harpoon Catch|Harpoon Catch Back|NeedleThrow Throwing|NeedleThrow Catch|BindCharge Witch( Long| Quick)?|Revenge Slash|Needle Art Antic)$/;
const combat=/^(DownSpike(?: Antic| Charge| Charged| Recovery| Antic Old| Old)?|Downspike (?:Recovery|Followup)|DownSlash(?:Alt)?|Downstab(?: Antic| Hook| Tear)?|v3 Down Slash(?: Antic)?|Drill Grind(?: Charged)?|Dash Upper(?: Recovery)?|Dash Attack (?:Leap|Slash|Hook|Tear|Tear Antic)|Needle Art Attack|(?:Slash|UpSlash|SlashAlt) (?:Hook|Tear|Tear Antic)|Hook Cancel|SpinBall (?:Launch|Bounce|Antic))$/;
const cast=/^((?:Reserve )?Bind(?:Charge|Burst|Cancel)(?: Twirl)? Air(?: Alt)?|Charge Up Air|Rage Bind(?: Long| Quick)?|Quick Craft Air)$/;
const items=/^(?:NeedleThrow AnticA|Harpoon Throw|Harpoon Dash|AirSphere (?:Antic|RepeatAntic|Attack|End))$/;
function typeOf(c){
 if(c.guard)return;
 if(c.library==='Tools Anim')return /\bAir\b|^Snare Set Fall$/.test(c.name)?'item':undefined;
 if(!primary(c)&&!crest(c))return;
 if(swings.test(c.name)||mixed.test(c.name))return 'switch';
 if(combat.test(c.name))return 'attack';
 if(cast.test(c.name))return 'focus';
 if(items.test(c.name))return 'item';
 if(primary(c)&&travel(c,0))return 'flight';
}
const crossleg=[26,7,113,-40,21,129],long=[36,3,95,-54,20,143],dive=[5,25,120,-56,4,144];
const reserve=lift([86,14,-25],[58,8,9],6,-9,-4,23,crossleg,15,{depthNear:.64,depthFar:.64,expression:'focus'});
const ready=lift([132,154,165],[59,20,-15],4,7,-7,20,[29,12,97,-43,28,125],14,{depthNear:.76});
const sweep=lift([40,7,-6],[144,157,167],11,4,7,24,[24,15,110,-53,6,147],18,{reachR:6});
const gather=lift([82,43,11],[56,18,-14],12,-6,-7,18,[13,14,116,-30,8,127],10,{depthNear:.65,depthFar:.69});
const circle=lift([150,172,168],[8,2,2],0,6,0,20,[22,12,108,-48,26,135],17,{reachR:3,reachL:5});
function airCast(c,i,h){
 const {j,count:m,u,n}=slots(c,i);
 let phase=tau*j/3;
 const hold=c.wrap===1?Object.keys(c.sprites).indexOf(c.frames[c.loop]?.id):m;
 const t=clamp(j/Math.max(1,hold));
 if(m>hold)phase=tau*(j-hold)/(m-hold);
 if(h?.phase!=null)phase=h.phase;
 const s=Math.sin(phase),z=Math.cos(phase);
 const end={...reserve,legs:[20+2*z,8+2*s,114,-36+4*s,14+3*z,142],stream:20+4*s,roll:-6+2*z,lag:24+4*z,look:-8+3*s,tail:-9*z};
 if(h)return {...h,air:true,dip:1,shift:0,legs:end.legs,roll:end.roll,wind:18+4*z,stream:end.stream,tail:end.tail};
 if(n.includes('Burst'))return between({...circle,roll:-9,look:15,extra:'bloom',phase:0},open,u);
 if(n.includes('Cancel'))return open;
 if(n.includes('Twirl'))return {...between(circle,end,t),roll:j<hold?360*t:0,center:[0,0]};
 if(n==='Quick Craft Air')return {...at(u,[0,ready],[.25,gather],[.83,end],[1,open]),look:-14+4*s,
   near:[91,29+15*s,-17+12*s],far:[64,8-8*s,12-8*s],depthNear:.46,depthFar:.47};
 if(n==='Charge Up Air')return at(u,[0,ready],[.35,coil],[.66,end],[.9,gather],[1,ready]);
 return t>=1?end:at(t,[0,ready],[.53,gather],[1,end]);
}
function itemPose(c,i){
 const {n,j,u}=slots(c,i),p=j*1.2;
 if(n.includes('AirSphere')){
  if(n.endsWith('Antic'))return between(ready,gather,u);
  if(n.endsWith('End'))return between(circle,open,u);
  return {...between(gather,circle,u),roll:-12+25*u,legs:[25+9*u,6+8*u,110,-44-9*u,24-20*u,146],lag:23+4*Math.sin(p)};
 }
 if(n==='Harpoon Dash')return {...streak,far:[18,-10,-18],reachL:7};
 if(n.endsWith('Catch')||n.endsWith('Catch Back')||n.endsWith('Cancel')||n.endsWith('Fall'))
   return between(gather,open,u);
 if(/Antic|Charge|Extractor|Snare|Linecaster|Pt1/.test(n)){
   const windup={...climb,near:[151,176,184],far:[38,-9,-25],roll:-13,legs:[36,4,105,-32,23,132],depthNear:.82};
   return between(ready,/Extractor|Snare/.test(n)?gather:windup,u);
 }
 if(n.includes('Turn'))return {...between(ready,circle,u),face:u<.5?1:-1,depthNear:.8-.42*Math.sin(Math.PI*u)};
 if(n.includes('Up'))return at(u,[0,gather],[.4,{...climb,far:[1,-45,-78],roll:-12}],[1,open]);
 const left=n.includes('Alt')||n.includes('Harpoon');
 const launch=left?{...sweep,near:[152,165,179],far:[25,-12,-14],reachL:7}:sweep;
 return at(u,[0,ready],[.34,launch],[.67,{...launch,roll:10,stream:23}],[1,open]);
}
function airStrike(c,i,h){
 const {u,n,j,count:m}=slots(c,i),lib=crest(c)||'Knight';
 const rise=n.startsWith('Up')||n.startsWith('Dash Upper');
 const alt=n.includes('Alt');
 const hit=n==='UpSlash'?(lib==='Scythe'?.78:.51):lib==='Dagger'?.29:lib==='Whip'?.48:lib==='Scythe'?.61:.39;
 const t=clamp(u<hit?u/hit:(1-u)/(1-hit)),f=Math.sin(t*Math.PI/2);
 const prep=rise?gather:alt?{...ready,legs:[19,31,108,-37,4,141]}:ready;
 const force=rise?{...climb,roll:-19,legs:[31,4,112,-44,34,136]}:alt?{...vault,roll:-10,legs:[17,42,96,-40,2,148]}:
  {...sweep,roll:lib==='Warrior'?17:lib==='Drill Lance'?2:10,legs:lib==='Drill Lance'?[8,25,122,-60,3,158]:[32,3,103,-54,15,144]};
 const release=rise?cresting:open;
 const k=between(u<hit?prep:release,force,f);
 if(!h)return k;
 const near=h.near.slice(),far=h.far.slice(),support=rise||alt?near:far;
 if(!h.extra&&swings.test(n)&&!n.includes('Charged')&&lib!=='Drill Lance'){
   if(rise){
     near[0]+=23*f;near[1]+=33*f;near[2]+=14*f;
   }else if(!alt&&lib!=='Scythe'){
     far[0]+=14*f;far[1]+=23*f;
   }else if(alt)near[0]+=11*f;
 }
 return {...h,near,far,air:true,legs:k.legs,dip:0,shift:0,roll:k.roll,stream:12+10*u,tail:-8-7*f,
   wind:19+7*f,lag:17+12*u,lean:(h.lean||0)*.63+(rise?-4:2),look:(h.look||0)+k.roll*.32,ears:4*f,
   expression:lib==='Warrior'&&f>.6?'smile':h.expression};
}
function dedicated(c,i,h){
 const {n,u,j,count:m}=slots(c,i),p=tau*j/m;
 if(!h){
   const thrust={...sweep,near:[53,45,52],far:[47,35,47],legs:dive,roll:20};
   return n.includes('Antic')?between(ready,gather,u):between(gather,thrust,clamp(u*1.5));
 }
 const attack=/Down|Grind/.test(n),torque=/Drill/.test(crest(c)||'')?4:12;
 const hang=n.includes('Antic')||n.endsWith('Charge');
 const recovery=/Recovery|Cancel/.test(n);
 const w=hang?u:recovery?1-u:Math.sin(.25+u*2.5);
 const fold=attack?{...gather,legs:[18,6,103,-36,11,139]}:ready;
 const hit=attack?{...vault,legs:dive,roll:torque}:vault;
 const key=recovery?between(falling,hit,w):hang?between(open,fold,u):between(fold,hit,w);
 const vel=n.includes('Grind')?Math.sin(p)*3:0;
 const legs=key.legs.slice();legs[1]+=vel;legs[4]-=vel;
 return {...h,air:true,dip:0,shift:0,legs,roll:(h.roll||0)+(attack?2:0)+vel,stream:13+8*w,
  wind:(h.wind||0)*.64+10,lag:(h.lag||0)*.66+8,tail:-6-6*w};
}
function aerial(set,c,i,type=typeOf(c),prior){
 if(!type)return;
 const k=type==='flight'?travel(c,i):type==='item'?itemPose(c,i):null;
 let key=k;
 if(!k){
   const p=prior||old.poseFor(set,c,i),h=p.hands;
   if(type==='switch'){
    if(c.name.startsWith('BindCharge'))key=airCast(c,i,h);
    else if(!h)key=itemPose(c,i);
    else key=airStrike(c,i,h);
   }else if(type==='focus')key=airCast(c,i,h);
   else if(type==='attack')key=dedicated(c,i,h);
 }
 if(!key)throw Error('No aerial pose for '+c.name+' / '+i);
 const a=project(set,key,c.name);
 a.group=type;
 return a;
}
module.exports={aerial,typeOf,swings,primary};
