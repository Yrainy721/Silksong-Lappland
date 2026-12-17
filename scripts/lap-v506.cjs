'use strict';
const prior=require('./lap-v504.cjs');
const {frame:F,perform,blend}=require('./lap-v4-pose.cjs');
const {act}=require('./lap-stage.cjs');
const {project,lift,at,between}=require('./lap-v5-flight.cjs');
const {bounds}=require('./lappland.cjs');
const {move}=require('./lap-v402-layer.cjs');
const reference=require('../data/Lappland/lace056.json');
const diveKeys=Object.keys(reference.metrics);
const canvas={w:reference.width,h:reference.height,px:reference.width/2,py:reference.height/2,mirror:reference.localScaleX};
const tau=Math.PI*2;
const strip=a=>({...a,list:a.list.filter(p=>!/Weapon/i.test(p.name))});
function tuck(set,i){
 // Only the first four cels have foot contact. The jump arc and depth are
 // supplied by the game's surface Animator, not baked into these positions.
 const start=[
  F([112,104,22],[98,79,14],7,9,0,5,-5,3,{depthNear:.86,depthFar:.83,q:.02}),
  F([115,83,3],[93,50,1],20,24,-4,10,0,6,{depthNear:.52,depthFar:.45,lag:2}),
  F([143,141,-9],[117,98,1],32,36,-7,16,-4,11,{depthNear:.2,depthFar:.17,lag:6}),
  F([156,167,-8],[130,139,5],34,34,-6,15,3,17,{lag:12})
 ];
 const k=start[i];
 return strip(perform(set,k,'深渊 · 蓄势'));
}
const air=(n,f,lean,look,roll,wind,legs,stream,center,extras={})=>
 lift([...n,0],[...f,0],lean,look,roll,wind,legs,stream,{center,q:.055,...extras});
const takeOff=air([153,165],[57,24],22,12,16,25,[28,10,101,-37,46,132],7,[-14,10]);
const stretch=air([125,138],[16,-23],15,14,20,28,[32,20,83,-34,52,126],3,[-14,12]);
const spring=air([60,22],[-35,-64],7,9,10,24,[18,36,96,-29,54,115],0,[-9,8]);
const rise=air([37,-14],[8,-29],-2,5,-2,17,[18,51,94,-17,57,106],-5,[-3,0]);
const arch=air([58,-23],[24,-26],-7,-6,-10,9,[18,29,103,-18,53,113],-7,[1,1]);
const apex=air([77,-27],[41,-23],11,-16,8,11,[14,26,118,-24,43,130],1,[2,-3]);
const pitch=air([75,-30],[55,-28],24,-24,56,17,[19,10,118,-23,24,146],10,[3,0],{expression:'focus'});
const fold=air([73,-38],[76,-27],16,-11,117,15,[12,30,117,-17,42,120],0,[6,0],{expression:'focus'});
const sink=air([75,-43],[95,-26],3,0,174,6,[10,56,91,-11,57,103],-7,[4,1],{ears:-5});
const water=air([75,-40],[91,-24],6,-3,164,8,[13,48,88,-17,53,105],-8,[4,3]);
const bend=air([64,-20],[48,-35],17,-14,126,13,[25,14,114,-13,39,124],2,[5,6]);
const curl=air([55,14],[32,-36],22,-23,77,16,[18,6,115,-19,23,142],13,[6,8]);
const drift=air([92,59],[29,-4],13,-14,31,16,[19,21,112,-29,29,135],25,[4,12]);
const surface=air([133,153],[33,6],3,-6,4,16,[14,45,91,-22,38,112],32,[2,11],{tail:-4,ears:-3});
const flinch=air([89,17],[38,-11],12,-16,8,17,[19,28,100,-25,33,136],35,[1,14],{tail:-5,ears:-9,expression:'focus'});
function interpolate(t,...keys){
 const k=at(t,...keys);
 for(let j=1;j<keys.length;j++)if(t<=keys[j][0]){
  const [u,a]=keys[j-1],[v,b]=keys[j],f=(t-u)/(v-u);
  k.center=a.center.map((x,i)=>x+(b.center[i]-x)*f);break;
 }
 return k;
}
function divePose(i){
 // 11–14 repeat once at the apex. 17–20 recur in both underwater cuts.
 // Hold the trunk and the flower-side forearm steady through short loops.
 if(i<11)return interpolate(i,[4,takeOff],[5,stretch],[6,spring],[7,rise],[9,arch],[11,apex]);
 if(i<15){
  const p=(i-11)*tau/4,s=Math.sin(p),c=Math.cos(p);
  return {...apex,roll:8+s,lag:12+3*c,wind:11+1.5*s,tail:-3*c,legs:[14,26+2*s,118,-24,43-2*s,130+3*c]};
 }
 if(i===15)return pitch;
 if(i===16)return fold;
 if(i<=20||i>=38){
  const kick=i>=38,p=(i-(kick?38:17))*tau/4,s=Math.sin(p),c=Math.cos(p);
  const k=kick?{...sink,center:[4,4],roll:171,look:-3}:sink;
  const split=kick?9:3;
  return {...k,wind:5+2*s,lag:4+3*c,stream:-7+1.8*s,tail:4*c,ears:-4+1.5*s,
    legs:[10+split*c,55-split*.6*s,92+split*s,-11-split*c,56+split*.6*s,105-split*s]};
 }
 if(i<=28)return interpolate(i,[21,water],[22,between(water,bend,.32)],[23,bend],[24,curl],[26,drift],[28,surface]);
 if(i<=34){
   const p=tau*(i-29)/6,s=Math.sin(p),c=Math.cos(p);
   return {...surface,stream:32+2*s,lag:16+3*c,wind:16+1.8*s,tail:-4+3*c,ears:-3+s,
      legs:[14+2*s,45+2*c,91+4*s,-22-2*s,38-2*c,112-4*s]};
 }
 return interpolate(i,[34,surface],[35,between(surface,flinch,.6)],[36,flinch],[37,between(surface,flinch,.42)]);
}
// A 3–4 Hz kick changes the two-ankle bounding box. Use the torso of
// the reference cel as the registration point, not this frame's feet.
function underwater(set,i){
 const k=divePose(i),a=strip(project(set,k,'深渊 · 纵身入水'));
 const anchor=i>=38?38:i>=29&&i<=34?29:i>=17&&i<=20?17:i>=11&&i<=14?11:null;
 if(anchor!==null){
    const ref=anchor===11?apex:anchor===17?sink:anchor===29?surface:
        {...sink,center:[4,4],roll:171,look:-3};
    const chest=pose=>{
       const [l,t,r,b]=bounds(pose.list.filter(p=>p.name==='F_Chest'));
       return [(l+r)/2,(t+b)/2];
    };
    const [x,y]=chest(a),[rx,ry]=chest(project(set,ref,'深渊 · 躯干定位'));
    move(a.list,rx-x,ry-y);
 }
 return a;
}
function dive(set,key){
 const i=diveKeys.indexOf(key);
 if(i<0)throw Error('Unknown Last Dive cel '+key);
 const a=i<4?tuck(set,i):underwater(set,i);
 return {...a,geometry:canvas,key};
}
function arrival(set,i){
 const p=tau*i/4,s=Math.sin(p),c=Math.cos(p);
 const k={...surface,roll:4,center:[-3,13],legs:[12,53,95,-18,47,116],stream:35+1.5*s,
   lag:17+2*c,wind:17+s,tail:3*c,near:[132,135,0],far:[58,36,0]};
 return strip(project(set,k,'深渊 · 入场降落'));
}
// Boss introduction. Both entry routes have a five-cel loop at index 5.
// Cuff and coat motion is secondary; the sword hand never replays an attack.
function guard(set){
 return F([128,127,12],[43,-4,-20],8,11,0,11,5,17,{lag:19,depthNear:.91,depthFar:.94,q:.053});
}
function relax(set){
 const alt=set.id==='boc';
 return F([116,108,alt?13:26],[109,97,alt?12:25],1.5,1.5,0,1,0,2,{lag:5,depthNear:.97,q:.01});
}
function challenge(set,c,i){
 const g=guard(set),r=relax(set);
 if(c.name==='ChallengeStrongToIdle'){
  if(i===3)return prior.poseFor(set,prior.data.clips.find(x=>x.name==='Idle'&&!x.library),0);
  const k=blend(g,r,[.14,.55,.89][i]);k.lag=[19,17,11][i];
  return perform(set,k,'迎战 · 收势');
 }
 if(i>=5){
  const p=(i-5)*tau/5;
  return perform(set,{...g,wind:17+2.8*Math.sin(p),lag:19+4*Math.sin(p-1.2)},'迎战 · 架刀');
 }
 if(i===0&&c.name==='TurnToChallengeStrong')return watch(set,prior.data.clips.find(x=>x.library==='Knight'&&x.name==='Taunt Back'),6);
 const keys=[r,F([113,100,19],[86,59,9],6,8,0,6,2,4,{lag:2,depthNear:.89}),
    F([120,105,7],[57,2,-26],13,16,1,10,3,12,{lag:7,depthNear:.85,expression:'smile'}),
    F([136,138,4],[30,-12,-32],12,15,2,12,5,21,{lag:16,expression:'smile',depthNear:.91}),
    F([132,132,8],[38,-8,-24],9,12,.5,11,6,20,{lag:23,depthNear:.89,depthFar:.93})];
 return perform(set,keys[i],'迎战 · 拔刀');
}
function watch(set,c,i){
 return act(set,c,i,{back:true,q:.43,head:2,left:16,right:49,foreR:21,wind:6,info:'迎战 · 凝视'});
}
function variants(set,c,i){
 let normal,change;
 if(c.library==='Knight' && /^(TurnToChallengeStrong|Challenge Strong|ChallengeStrongToIdle)$/.test(c.name)){
   normal=challenge(set,c,i);change='stance';
 }else if(c.library==='Knight'&&c.name==='Taunt Back'&&i>=6){
   normal=watch(set,c,i);change='watch';
 }else if(c.library==='Lost Lace Anim' && c.name==='Hornet Entry Fall'){
   normal=arrival(set,i);change='arrival';
 }else return {};
 return {normal,change,group:prior.groupOf(c)};
}
function poseFor(set,c,i){
 return variants(set,c,i).normal||prior.poseFor(set,c,i);
}
module.exports={...prior,variants,poseFor,dive,divePose,reference,diveKeys,canvas,challenge,guard,arrival};
