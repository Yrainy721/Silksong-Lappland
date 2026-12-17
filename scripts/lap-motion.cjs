'use strict';
const {load,pose,drawList,bounds}=require('./lappland.cjs');
const {runPose,isGait}=require('./lap-run.cjs');
const TAU=2*Math.PI,clamp=t=>Math.max(0,Math.min(1,t));
const feet=list=>list.filter(p=>/^[FB]_[LR]_Foot/.test(p.name));
async function outfit(id){
 const [front,home,back]=await Promise.all(['front','home','back'].map(view=>load(id+'_'+view)));
 return {id,front,home,back};
}
// Everything here changes the pose of the supplied Spine artwork only.
// Never run a timer in-game. Each entry is baked to one named sprite.
function sample(set,c,i){
 if(isGait(c.name))return runPose(set,c,i);
 const n=c.frames.length, name=c.name, frame=c.frames[i].id;
 const t=i/Math.max(1,n-1), cycle=i/n, arc=Math.sin(Math.PI*t);
 const item=Object.keys(c.sprites).indexOf(frame);
 const s=item/Math.max(1,Object.keys(c.sprites).length-1);
 const boc=set.id==='boc';
 let rig=set.front, anim='Idle',q=cycle,kind='ground', angle=0, y=0, x=0, face=1;
 let bow=0,head=0,drop=0,span=0,kneeL=0,kneeR=0,stepL=0,stepR=0;
 let armL=0,armR=0,tipL=boc?6:7,tipR=boc?22:8, wave=0;
 let info='战斗待机';
 const take=(a,f)=>{anim=a;q=clamp(f);tipL=0;tipR=0;info='战斗 · '+a};
 const trail=()=>{tipL=-127;tipR=-130;armL=-15;armR=-21;wave=13};
 const crouch=v=>{drop=v*20;bow=v*26;span=7*v;head=v*9;};
 const toss=a=>{kind='air';angle=a;stepR=-19;kneeR=27;stepL=14;kneeL=11;bow=9;wave=8;tipL=17;tipR=-141};
 const charge=()=>{take('Combat',.19+t*.15);drop=6;wave=9};
 const recover=()=>{take('Combat',.64+t*.36);};
 const impact=()=>{take('Start',.28+.72*t);tipR=boc?18:6;tipL=6;};
 if(c.shot){
   const a=c.shot;
   take(a.anim,a.q);
   ({angle=0,kind='ground',armL=0,armR=0,tipL=0,tipR=0,bow=0,drop=0,head=0,wave=0,stepL=0,stepR=0,kneeL=0,kneeR=0,x=0,y=0}=a);
   info=a.info||info;
 }else switch(name){
  case 'Idle':break;
  case 'Turn':case 'Sprint Turn':case 'TurnToIdle':
   if(frame.startsWith('idle')){q=Number(frame.slice(-1))/6;break}
   {const a=name==='TurnToIdle'?clamp(i/2):t;face=a<.48?-1:1;crouch(.47*Math.sin(a*Math.PI));head+=3;wave=8*Math.sin(a*Math.PI);info='转向过渡'}break;
  case 'Run To Idle':case 'Run To Idle C':case 'Dash To Idle':
   {const p=clamp(i/5);q=frame.startsWith('idle')?Number(frame.slice(-1))/6:0;crouch(.75*(1-p));wave=12*(1-p);info='减速收步';}break;
  case 'Dash':case 'Air Dash':
   take('Combat',.5+item*.04);kind=name==='Dash'?'skid':'air';bow=13;angle=8+item*4;kneeR=23;stepR=-15;stepL=12;kneeL=9;wave=13;break;
  case 'Airborne':case 'Hop':case 'Fall':case 'Sprint Air':case 'Sprint Air Loop':case 'Sprint Air Short':
   {const u=name==='Fall'?.58+.42*t:t;
    kind='air';bow=(name.startsWith('Sprint')?24:13)-u*14;
    wave=10;stepL=6+10*u;stepR=-14; kneeL=13+10*u;kneeR=28-17*u;
    armL=13-u*17;armR=-26-u*24;tipR=-109;tipL=22+u*10;head=5-u*12;
    y=4*Math.sin(u*TAU);info='腾空姿势';}break;
  case 'Double Jump':toss(360*clamp(item/9));kneeL+=12*arc;kneeR+=10*arc;info='腾空翻身';break;
  case 'Land':case 'HardLand':case 'HardLand Quick':case 'Downspike Recovery Land':case 'Dash Down Land':impact();break;
  case 'Wall Slide':case 'Wall Cling':case 'Walljump Antic':case 'Wall Scramble':case 'Wallrun Antic':case 'Wallrun':
   kind='wall';bow=-6;head=-9;stepR=29;stepL=3;armL=93;armR=-22;tipL=71;tipR=-115;
   kneeL=24+5*Math.sin(cycle*TAU);kneeR=8;y=7*Math.sin(cycle*TAU);
   if(name==='Wallrun'||name==='Wall Scramble'){
     kneeL=22+16*Math.cos(TAU*cycle);kneeR=22-16*Math.cos(TAU*cycle);
     armL+=15*Math.sin(cycle*TAU);armR+=17*Math.cos(cycle*TAU)
   } info='贴墙姿势';break;
  case 'Walljump':case 'Sprint Bonk':toss(-28*(1-t));bow+=3;head=14*(1-t);info='蹬离侧壁';break;
  case 'Sprint Backflip':case 'Recoil Twirl':case 'Dash Down End':case 'DownSpikeBounce 1':case 'DownSpikeBounce 2':
   {const num=frame.match(/somersault(\d+)/);toss(num?-Number(num[1])*90:name==='DownSpikeBounce 1'?(item===0?168:0):180+180*t);
    kneeL=22;info='空中回正';}break;
  case 'Dash Down':toss(87+Math.cos(t*TAU)*3);trail();info='垂直下冲';break;
  case 'Slash':case 'Wall Slash':
   if(!boc&&item===1)take('Skill',.785);
   else take('Combat',[.35,.394,.51,.77,.95][Math.min(item,4)]);
   if(item===3)q=.82;
   if(name==='Wall Slash'){kind='air';kneeR=18}
   break;
  case 'SlashAlt':take('Attack',[.27,.456,.47,.69,.94][i]);tipL=boc?12:6;break;
  case 'UpSlash':
   if(!boc && (item===1||item===2)) {
     take('Skill',.79);armL=item===1?56:88;armR=item===1?41:74;
   } else if (boc&&item>0&&item<3)take('Combat',item===1?.384:.376);
   else take('Attack',[.30,.452,.48,.56,.9][item]);
   bow=-8;head=15;
   break;
  case 'Slash_Charged':
   if (!boc && (item===2||item===3))take('Skill',item===2?.77:.799);
   else take('Combat',[.21,.32,.39,.394,.53,.63,.78,.86,1][item]);break;
  case 'Slash Land Run':case 'Slash Land Run Alt':recover();break;
  case 'Dash Attack Antic':case 'Dash Attack Antic Long':case 'Dash Attack Antic Short':charge();break;
  case 'Dash Attack':
   if(boc)take('Combat',[.389,.394,.40][i]);
   else take('Skill',[.445,.79,.83][i]);wave=13;break;
  case 'Dash Attack Recover':recover();break;
  case 'DownSpike Antic':
   take('Combat',[.24,.33,.375][i]);kind='air';angle=-13;kneeL=25;kneeR=29;break;
  case 'DownSpike':
   if(boc)take('Combat',.395);else take('Skill',.783);
   kind='air';angle=[44,41,38,40][i];y=2;
   stepR=-8;kneeL=22;kneeR=23;wave=10;break;
  case 'Downspike Recovery':toss(44*(1-t));armL=31*(1-t);info='反弹收势';break;
  case 'Recoil':take('Die',.07+.22*s);kind='air';angle=-15*arc;kneeL=12;kneeR=11;break;
  case 'Idle Hurt':case 'Hurt To Idle':crouch(.4*(name==='Hurt To Idle'?1-t:1));head=-9;info='受伤姿势';break;
  case 'BindCharge Air':case 'BindCharge Ground':case 'BindBurst Air':case 'BindBurst Ground':
  case 'BindCancel Air':case 'BindCancel Ground':
   {let f=name.startsWith('BindCharge')?clamp((i+1)/6):name.startsWith('BindBurst')?1-t:.08;
    if(name.includes('Air')){kind='air';kneeL=kneeR=16}
    crouch(f*.5);head=-14*f;armL=34*f;armR=47*f;tipL+=14*f;tipR-=28*f;wave=4*Math.sin(TAU*cycle);info='缚丝姿势';}break;
  case 'LookUp':case 'LookUpEnd':case 'LookDown':case 'LookDownEnd':
   head=(name.startsWith('LookUp')?21:-17)*(name.endsWith('End')?(1-t)*.5:clamp((i+1)/3));info='视线调整';break;
  case 'Death':take('Die',s*.89);kind='floor';break;
  case 'Sit':case 'Sit Idle':case 'Get Off':case 'Sit Fall Asleep':case 'Sitting Asleep':
   if((name==='Sit'&&i===0)||(name==='Get Off'&&i===1)) {crouch(.5);break}
   rig=set.home;take('Sit',s*.91);kind='chair';y=name.includes('Asleep')?42:39;
   if(name.includes('Asleep'))head=-17;
   info='基建坐姿';break;
  case 'TurnToBG':case 'TurnFromBG':
   if((name==='TurnToBG')===(i===1))rig=set.back;
   info='正背面过渡';break;
  default:throw Error(name);
 }
 const sk=pose(rig,anim,q,z=>{
   const rot=(bone,r)=>{const node=z.findBone(bone);if(node)node.rotation+=r};
   if (rig===set.front){
     z.findBone('F_Hip').x-=drop;
     for(const side of ['L','R']) {
       const dx=(side==='L'?stepL+span:stepR-span),dy=side==='L'?kneeL:kneeR;
       for(const suffix of ['Foot','Leg']){
         const node=z.findBone('Ik_F_'+side+'_'+suffix);
         if(node.parent.data.name==='F_Hip'){node.x+=drop+dy;node.y-=dx}
       }
     }
     rot('F_Waist',-.72*bow);rot('F_Chest',-.28*bow);
     rot('F_L_Arm',armL);rot('F_R_Arm',armR);
     rot('bone5',tipL);rot('bone6',tipR);
     for(const k of ['F_B_Hair','F_Hair_a','F_Coat_b','F_Tail'])rot(k,-wave*.7);
   }
   rot('F_Head',head);
 });
 const list=drawList(sk);
 const sole=bounds(feet(list))[3], base=kind==='ground'?99-sole:kind==='floor'?98-bounds(list.filter(p=>!p.name.includes('Weapon')))[3]:kind==='chair'?0:96;
 const co=Math.cos(angle*Math.PI/180),si=Math.sin(angle*Math.PI/180);
 for(const p of list) {
   for(let j=0;j<p.xy.length;j+=2) {
     const a=p.xy[j],b=p.xy[j+1]+base-2;
     p.xy[j]=x+face*(a*co-b*si);
     p.xy[j+1]=y+2+a*si+b*co;
   }
 }
 if(kind==='skid'){
  const delta=99-bounds(feet(list))[3];
  for(const p of list)for(let j=1;j<p.xy.length;j+=2)p.xy[j]+=delta;
 }
 if(kind==='wall'){
  const right=bounds(list.filter(p=>!p.name.includes('Weapon')))[2];
  const dx=30-right;
  for(const p of list)for(let j=0;j<p.xy.length;j+=2)p.xy[j]+=dx;
 }
 if(!list.length || !bounds(list).every(Number.isFinite))throw Error(name+' 动作数据无效');
 return {list,rig,kind,info,anim,q};
}
module.exports={outfit,sample,feet};
