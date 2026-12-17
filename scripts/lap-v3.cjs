'use strict';
const assert=require('node:assert/strict');
const {data:previous,poseFor:prior,crest}=require('./lap-extra.cjs');
const full=require('../data/Lappland/extra.json'),scenes=require('../data/Lappland/scenes.json');
const {timing,act,kneel,sit,sleep,clamp}=require('./lap-stage.cjs');
const {stagePose}=require('./lap-acting.cjs');
const {musicPose,isMusic}=require('./lap-music.cjs');
const {isGait}=require('./lap-run.cjs');
const old=new Map(previous.clips.filter(c=>!crest(c)).map(c=>[c.name,c]));
const effect=/Effect|^(?:Needle (?:Fall|Land)|Bind Silk(?: FirstWeaver| Quick| Loop)?|Bind Flash|Parry Stance Flash(?: Q)?|Parry DashBurst|(?:Parry|Harpoon|Taunt|Needolin|NeedleThrow) Thread|Super Jump Thread(?: Loop)?|NeedleThrow (?:Burst|Return(?: Short)?|Out|Thunk)|Double Jump Wings 2|Flash|Charge Up Burst|Fast Travel Child Arrive|Clear|(?:Quick Craft|Sit Craft|Charge Up Bench) Silk|Ring Harpoon Connect|Walljump Puff|Taunt Rings Flash|Harpoon Needle(?: Wall Hit| Return)?|DownSpike Burst|Attack Flash|AirSphere(?: Dissipate)?|Quick Charged)$/;
assert.equal(previous.gameVersion,scenes.gameVersion);
const skipped=full.clips.filter(c=>c.library==='Knight'&&effect.test(c.name));
assert.equal(skipped.length,58);assert(!skipped.some(c=>old.has(c.name)));
const newMain=full.clips.filter(c=>c.library==='Knight'&&!effect.test(c.name)&&!old.has(c.name));
const additions=[...newMain,...scenes.clips];
for(const c of additions){
 const prefix=c.library==='Knight'?'剧情':c.library==='Tools Anim'?'工具':c.library==='Hornet Cloakless Anim'?'无披风':'场景';
 c.label=prefix+' · '+(old.get(c.name)?.label||c.name);
}
const data={...previous,clips:[...previous.clips,...additions]};
const normal=n=>{const x=old.get(n);assert(x,'没有基础动作 '+n);return x};
function reference(set,n,t){
 const oldClip=normal(n);
 const end=n==='Slash'?3:oldClip.frames.length-1;
 return prior(set,oldClip,Math.round(clamp(t)*end));
}
function cloakless(set,c,i){
 const {t,sprite}=timing(c,i),n=c.name;
 const special=stagePose(set,c,i);
 if(special)return special;
 if(isGait(n)){
   if(n.startsWith('Walk'))return prior(set,normal(n),Math.max(0,i-c.loop));
   if(/^(Idle To Run|Land To Run)/.test(n)){
     const k=Number(sprite.slice(-1));
     return prior(set,normal('Idle To Run'),[0,1,2,2,3,4][k]??3);
   }
   return prior(set,c,i);
 }
 const flip=sprite.match(/somersault_cloakless(\d+)/i);
 if(flip)return act(set,c,i,{combat:true,armed:true,kind:'air',angle:-90*Number(flip[1]),kneeL:24,kneeR:28,lean:13,wind:10});
 if(n.startsWith('Copy of '))return reference(set,'Walljump Somersault',t);
 if(n==='Slash'||n==='SlashAlt')return reference(set,n,clamp(t*1.24));
 if(n==='Sit Idle'||n.startsWith('SitLook'))return sit(set,c,i,{head:n==='Sit Idle'?0:7});
 return reference(set,n,t);
}
// A simple bent fishing rod follows the hand through casts and retrieval.
const rods=new Map();
function rod(set,angle,bend){
 return (sk,list)=>{
   const level=Math.round(bend*4),key=set.id+level;
   if(!rods.has(key)){
     const cv=require('@napi-rs/canvas').createCanvas(320,120),g=cv.getContext('2d');
     g.scale(2,2);g.lineCap='round';
     for(const [width,col] of [[5,'#16161e'],[2,set.id==='boc'?'#d2ab81':'#bcc7d4']]){
       g.beginPath();g.moveTo(5,40);g.quadraticCurveTo(102,39-level*11,151,40);g.strokeStyle=col;g.lineWidth=width;g.stroke();
     }
     for(const [r,col]of [[8,'#171522'],[6,'#959aab'],[4,'#404052']]){
       g.beginPath();g.arc(29,46,r,0,2*Math.PI);g.fillStyle=col;g.fill();
     }
     rods.set(key,{w:320,h:120,pixels:g.getImageData(0,0,320,120).data});
   }
   const hand=sk.findBone('F_L_Hand'),xy=[],si=Math.sin(angle),co=Math.cos(angle);
   for(const [x,y]of [[-19,-40],[-19,20],[141,20],[141,-40]])xy.push(hand.worldX+x*co-y*si,hand.worldY+x*si+y*co);
   const idx=list.findIndex(a=>a.name.startsWith('F_L_Hand'));
   list.splice(idx<0?list.length:idx,0,{name:'Rod',xy,tri:[0,1,2,2,3,0],uv:[0,0,0,120,320,120,320,0],rgba:[1,1,1,1],
      region:{x:0,y:0,width:320,height:120,rotate:false},texture:rods.get(key)});
 };
}
function toolPose(set,c,i){
 const n=c.name,{t,w,s,phase}=timing(c,i);
 const air=/ Air|Fall/.test(n);
 const play=o=>act(set,c,i,{kind:air?'air':'ground',kneeL:air?19:0,kneeR:air?15:0,wind:9,...o});
 if(n.startsWith('Linecaster')){
    const pull=/Reel|Yank|Catch|Attack|Tension/.test(n),cast=n.endsWith('Throw');
    const lean=pull?-11-8*s:cast?15*s:3+2*w;
    return play({lean,left:41+(cast?56*(1-t):pull?27*s:5*w),foreL:24,right:58,foreR:28,
      head:pull?4:-9,drop:pull?8:3,decorate:rod(set,cast?-1.5+1.7*t:pull?-.5-.65*s:-.31+.06*w,pull?.5+.5*s:.25),info:'钓线 · '+(cast?'抛投':pull?'收线':'持线')});
 }
 if(n.startsWith('Snare Set'))return air?reference(set,'Airborne',t):kneel(set,c,i,n.endsWith('End')?1-t:.6+.32*s,{head:-12,lean:26});
 if(n.startsWith('Screw Attack'))return play({kind:'air',lean:14,angle:78+9*w,stepL:8,kneeR:19,wind:19,left:70,right:93});
 if(n.startsWith('Flint Strike'))return play({combat:true,armed:true,anim:'Combat',q:n.endsWith('1')?.2+.18*t:.39+.55*t});
 if(n.startsWith('Lightning Rod'))return play({left:142-109*t,foreL:20,lean:15*s,right:-23*s,head:14-19*t});
 if(/Syringe/.test(n))return play({left:9+s*17,foreL:81,right:23,foreR:64,head:-14+8*w,drop:7});
 if(n.endsWith('Land'))return reference(set,'Land',t);
 if(/Turn/.test(n))return reference(set,'Turn',t);
 const ready=/Charge|Antic/.test(n),release=/Shoot|Fire|Stab/.test(n);
 return play({lean:ready?3:release?12-19*s:9,head:ready?-5:2,left:54+(release?14*s:4*w),
   right:64,foreL:ready?28:14,foreR:22,drop:ready?7:10,stepL:7,stepR:-5,info:'工具 · '+n});
}
function specialScene(set,c,i){
 const n=c.name,l=c.library,{t,s,w,box}=timing(c,i),play=o=>act(set,c,i,o);
 if(isMusic(n))return musicPose(set,c,i);
 if(/^Hornet (Tied Up|Strung Up)/.test(l)){
   const struggle=/Struggle|Wiggle/.test(n);
   if(n==='Web Cut')return reference(set,'Slash',t);
   return play({kind:'tied',center:box,angle:7*w*(struggle?1:.23),head:/Sleep/.test(n)?-21:-9+5*w,
       left:12,right:29,foreL:54,foreR:63,stepL:-11,stepR:14,kneeR:8,wind:6,face:n.includes('Left')?-1:1});
 }
 if(/Dice Game/.test(l)){
   const start=/Start/.test(n),end=/End/.test(n),roll=/Roll|Throw|Pickup/.test(n);
   return kneel(set,c,i,start?t:end?1-t:1,{left:15+(roll?24+23*w:0),foreL:33+9*w,head:-9+3*w,
     lean:13+(roll?11*s:0),kind:'scene',center:box,info:'骰子 · '+n});
 }
 if(n==='Hornet Sleep'||n.includes('Lay Map'))return sleep(set,c,i,{kind:'scene',center:box});
 if(/Wake From Sleep|Lay Down|Sit Up/.test(n)){
   const up=n.endsWith('Down')?1-t:t;
   if(up<.45)return sleep(set,c,i,{kind:'scene',center:box});
   if(up<.8)return sit(set,c,i,{head:-12+12*t,kind:'scene',center:box});
   return kneel(set,c,i,(1-up)*2);
 }
 if(l==='Hornet Bar Anim'||n.startsWith('Hornet Desk')){
   const facing=n.includes('Turn')&&(n.endsWith('Back')?t<.5:t>.5);
   if(n.endsWith('Stand')&&t>.36)return kneel(set,c,i,.42*(1-t));
   if(n.endsWith('Desk Sit')&&t<.5)return kneel(set,c,i,t);
   return sit(set,c,i,{face:facing?-1:1,head:/Map/.test(n)?-16:3*w,left:8+18*s,foreL:22*s});
 }
 if(l==='Crest Get Anim'){
   if(/Land|To Idle/.test(n))return reference(set,'Land',t);
   if(/Idle|Return End/.test(n))return play({head:9+5*w,left:24,foreL:54,right:22,foreR:67,wind:8});
   if(n==='Leap Up')return reference(set,'Airborne',t*.65);
   if(n==='Stab')return reference(set,'DownSpike',t);
   if(n.endsWith('Down'))return reference(set,'Fall',t);
   return kneel(set,c,i,.36+.24*s);
 }
 if(n.includes('Land')&&!l.includes('Silk Boss'))return reference(set,'Land',t);
 if(/Hornet Attack|Hornet Dash/.test(n))return reference(set,'Dash Attack',t);
 if(n.includes('Look'))return play({back:n.endsWith('Back')?t>.5:t<.5,head:13*s});
 if(n.includes('Superjump'))return reference(set,'Super Jump Loop',t);
 const reach=/Grab|Yank|Attach|Pull|Catch|Struggle|Snap/.test(n);
 const fallen=/Land|Kickback|Prepare|End|Recover/.test(n);
 if(fallen)return kneel(set,c,i,/End|Recover/.test(n)?1-t:.75,{kind:'scene',center:box});
 return play({kind:'scene',center:box,lean:12+7*s,head:reach?-6:9,kneeL:26,kneeR:11,
      left:reach?64+12*w:27,right:reach?54+9*w:-38,foreL:reach?31:14,wind:18,
      angle:/Fling/.test(n)?270*t:/Dash/.test(n)?29:11*w});
}
function poseFor(set,c,i){
 const l=c.library||'Knight';
 if(crest(c))return prior(set,c,i);
 if(l==='Hornet Cloakless Anim')return cloakless(set,c,i);
 if(l==='Tools Anim')return toolPose(set,c,i);
 if(l!=='Knight')return specialScene(set,c,i);
 const special=stagePose(set,c,i);
 if(special)return special;
 return prior(set,normal(c.name),i);
}
module.exports={data,poseFor,crest,skipped};
