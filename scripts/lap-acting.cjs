'use strict';
const {timing,act,kneel,sleep,sit,clamp}=require('./lap-stage.cjs');
const {isMusic,musicPose}=require('./lap-music.cjs');
const TAU=Math.PI*2;
function aquatic(set,c,i){
 const n=c.name,{t,p,w,box}=timing(c,i),spa=n.startsWith('Spa ');
 const spin=n.includes('Tumble'),entry=/Surface In$/.test(n),dash=n.startsWith('Swim Dash');
 const swim=/ToSwim|Dash/.test(n),turn=n.includes('Turn')&&i<3;
 const bob=entry?Math.max(0,96-box[3]):3*w;
 const a=act(set,c,i,{kind:'water',y:bob,center:spin||n.includes('In Recover')?box:null,
   angle:spin?360*Math.max(0,i-2)/5:dash?30:swim?12:2,face:turn?-1:1,
   lean:swim?12:3,head:swim?12:6,wind:swim?17:5,stepL:9,stepR:-8,kneeL:14+9*w,kneeR:14-9*w,
   left:swim?22+47*w:24+9*w,right:swim?16-46*w:-16-7*w,foreL:17,foreR:23,info:spa?'温泉 · 水面姿势':'水面动作'});
 if(spa){
   // The spa atlas contains only the part above water. The supplied
   // character has no clothing changes. Clip at the original waterline.
   const line=-box[1]+1;
   const clip=[-256,-350,256,-350,256,line,-256,line];
   for(const part of a.list)part.clip=clip;
 }
 return a;
}
function weakWalk(set,c,i){
 const {t}=timing(c,i),n=c.name;
 let u=c.frames.findIndex(f=>f.step),v=c.frames.findIndex((f,j)=>j>u&&f.step);
 if(u<0||v<0){u=2;v=8}
 const phase=i<u?0:i<v?(i-u)/Math.max(1,v-u):1+(i-v)/Math.max(1,c.frames.length-v);
 const p=phase*Math.PI,d=Math.cos(p),s=Math.sin(p),mix=i<u?(i+1)/u:1;
 return act(set,c,i,{lean:15+3*s,head:-9+3*d,drop:9+2*Math.cos(2*p),wind:3,
   stepL:mix*(17*d-15),stepR:mix*(-17*d+22),kneeL:mix*Math.max(0,-s)*10,kneeR:mix*Math.max(0,s)*7,
   left:-10*d-5,right:7*d+18,foreR:55,foreL:10,info:'虚弱步态'});
}
function stagePose(set,c,i){
 const n=c.name,{t,w,p,s,phase,f,box,sprite}=timing(c,i),play=o=>act(set,c,i,o);
 const hurt=/Hurt|Weak|Wound/.test(n),talk=/Talk|Listen/.test(n),wind=n.includes('Windy')?19:4;
 const hold=c.wrap===1&&i>=c.loop,up=/Up|LookUp/.test(n),down=/Down/.test(n);
 if(isMusic(n))return musicPose(set,c,i);
 if(/^(?:Spa )?Surface |^Swim Dash/.test(n))return aquatic(set,c,i);
 if(/^Weak Walk(?: Faster)?$|^Idle To Run Weak$/.test(n))return weakWalk(set,c,i);
 if(n==='Weak Fall')return play({kind:'air',angle:12*w,head:-11,lean:16,kneeL:22,kneeR:16,left:26,right:-36,wind:12});
 if(n==='Weak TryJumpAntic')return kneel(set,c,i,.25+.26*t);
 if(n==='Ring Look Down')return play({kind:'air',head:-19,lean:8,left:110,right:96,foreL:16,foreR:31,stepL:10*w,kneeR:9});
 if(/^Sit Look Left/.test(n))return sit(set,c,i,{face:n.endsWith('Idle')||i>0?-1:1,head:4*w,lean:4});
 if(n==='Weaver Pray Prepare'||n==='Weaver Pray Prepare Front')
   return play({back:n.endsWith('Prepare')&&t<.4,head:-13*t,lean:7*t,left:7*t,right:31*t,foreL:84*t,foreR:89*t});
 if(n==='Weaver Pray'||n==='Weaver Pray End'||n==='Crest Shrine Powerup Loop'){
   const f=n.endsWith('End')?1-t:hold?1:clamp((i+1)/3);
   return play({lean:-6*f,head:20*f+2*w,left:67*f+4*w,right:45*f,foreL:64,foreR:79,wind:13*f,info:'仪式 · 举手祈愿'});
 }
 if(/^Abyss Kneel|^Kneel Front|^Kneeling$|^Kneel To Challenge/.test(n)){
   const end=/to Stand|Front End|To Challenge/.test(n);
   const enter=/^Abyss Kneel$|^Kneel Front( Hurt)?$/.test(n);
   const a=end?1-t:enter?clamp(i/Math.max(1,(c.loop||7)-1)):1;
   const back=n.includes('Back')||n.endsWith('TurnToIdle')&&i===0;
   return kneel(set,c,i,a,{back,head:talk?5+3*w:-12*a+2*w,lean:a*(hurt?24:13),left:talk?19+10*w:12*a,wind:3});
 }
 if(/^Prostrate|^Wake Up Ground|^FallToProstrate|^Kneel To Prostrate|^DropToWounded|^CollectToWound/.test(n)){
   const lying=/lie_to_kneel.*0000|intro_sequence0000/i.test(sprite)||/^Prostrate( NoNeedle)?$/.test(n);
   if(lying)return sleep(set,c,i);
   const rise=/ToKneel|ToWound|NoNeedle/.test(n),lower=/^Fall|^Kneel|ToWound|ToWounded/.test(n);
   const a=rise?1:lower?t:1-t;
   if(lower&&t===1&&!hurt)return sleep(set,c,i);
   return kneel(set,c,i,a,{lean:15*a+(/lie_to_kneel/.test(sprite)?26:0),head:-9*a});
 }
 if(/^Caged/.test(n)){
   const shake=n.endsWith('Shake'),lean=n.endsWith(' L')?-1:n.endsWith(' R')?1:0;
   if(n==='Caged Fall')return play({kind:'air',center:box,angle:74-15*t,lean:21,kneeL:26,kneeR:21,left:12,right:-16});
   return play({kind:'cage',center:box,angle:lean*16+Number(shake)*5*w,head:-9+4*w,drop:23,lean:19,
     stepL:-6,stepR:10,left:11,foreL:58+8*w,right:28,foreR:63-5*w,wind:6});
 }
 if(/^Collect (Heart Piece|Memory Orb|Silk Heart)|^Blue Health Over Burst|^Wound Double Strike/.test(n)){
   const a=n.endsWith('End')?1-t:clamp(i/4);
   return play({head:15*a,lean:-6*a,left:12+39*a,right:23+34*a,foreL:36+42*a,foreR:29+46*a,wind:13*a});
 }
 if(n==='Dress Flourish'||n.startsWith('Give Dress'))return play({head:4*w,lean:6*s,left:38+25*s,right:31*s,foreR:26,wind:16*s});
 if(n==='Thwip To Idle')return kneel(set,c,i,.55*(1-t));
 if(/^Turn(To|From)BG|^Idle BG|^Turn Back Three Quarter|^(Enter|Exit)$/.test(n)){
   const from=/From|End|Exit/.test(n),back=n==='Idle BG'||(from?t<.21:t>=.22);
   return play({back,head:3*w,lean:3*s,wind:6,stepL:7*w,stepR:-7*w,kneeL:Math.max(0,w*8),kneeR:Math.max(0,-w*8)});
 }
 if(n==='Bellway Call'||n==='Into Steer'||n==='Taunt Rings')
   return play({head:6+4*s,left:23+67*s,right:27+11*w,foreR:43,foreL:15+31*s,wind:6,back:n==='Into Steer'&&t>.35});
 if(n==='Fast Travel Leap'||n==='Bay Ship Escape')
   return play({kind:'air',angle:-18*s,kneeL:19+9*s,kneeR:12,head:9,stepR:-15,stepL:9,wind:13,left:13+112*s,right:-23});
 if(n==='Bay Ship Escape Land')return kneel(set,c,i,.22+.45*(1-t),{lean:23-7*t,wind:15});
 if(/^Taunt Collapse/.test(n)){
   if(n.endsWith('2')&&t>.73)return sleep(set,c,i);
   const a=n.endsWith('1')?.48*t:.48+.52*t;
   return kneel(set,c,i,a,{lean:38*a,head:-14*a});
 }
 if(n.startsWith('Taunt Back')||n.startsWith('Taunt Straight Back'))
   return play({back:!n.endsWith('End')||t<.48,head:up?17:5*w,left:15+32*s,right:51+14*w,foreR:21,wind:5});
 if(/^Idle Slap|^Roar To LookUp|^Spike Death Antic/.test(n))
   return play({anim:'Interact',q:t,lean:n==='Idle Slap'?2:9*w,head:n==='Roar To LookUp'?18*t:-6*s,left:27*s});
 if(/^Get Parry/.test(n)){
   if(n.endsWith('Dash'))return play({combat:true,armed:true,anim:'Combat',q:.32+.4*t,lean:15*s,wind:14});
   if(n.endsWith('End'))return play({kind:'air',angle:240+120*t,wind:15,kneeL:24,kneeR:20});
   return kneel(set,c,i,.44*t,{left:22+33*s,foreL:38});
 }
 if(/Challenge/.test(n)){
   const a=n.startsWith('Turn')?clamp(t*3):n.endsWith('ToIdle')?1-t:1;
   return play({combat:true,armed:true,anim:'Attack',q:.23*a+.045*w,head:6*a+3*w,lean:4*a,left:6*s,wind:8});
 }
 if(hurt||talk||n.startsWith('Look Up Half')||n.startsWith('Turn Head')||n==='Idle Backward'){
   const facing=n.endsWith('Backward')||n.endsWith('Forward')&&t<.5;
   const bow=hurt?12:0,lift=up?15:down?-15:0;
   const glance=n.endsWith('End')||n.endsWith('ToIdle')?1-t:1;
   return play({face:facing?-1:1,head:lift*glance-(hurt?8:0)+(talk?3:1)*w,lean:bow+(talk?2*w:0),
      drop:hurt?8+2*w:0,foreL:hurt?56:talk?24+7*w:6,left:hurt?9:talk?5+5*w:0,right:hurt?22:3,foreR:hurt?49:6,wind,
      info:hurt?'虚弱 · 反应':'对话与视线'});
 }
}
module.exports={stagePose};
