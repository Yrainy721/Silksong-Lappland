'use strict';
const {data,poseFor:prior}=require('./lap-v402.cjs');
const {frame:F,perform}=require('./lap-v4-pose.cjs');
const idle=data.clips.find(c=>c.name==='Idle'&&!c.library);
const clips=new Set(['Skid End 1','Skid End 2','Dash To Idle','Run To Idle','Run To Idle C']);
function isStop(c){return clips.has(c.name)&&(!c.library||c.library==='Knight'||c.library==='Hornet Cloakless Anim')}
// Ground sprint -> skid 1 -> skid 2 -> FinishedSprint(true).
// The controller can append Dash To Idle or resume a running gait here.
// Keep the knees loaded and both hands trailing until that decision.
// A single contact, then progressively unwind, even if skid 2 is skipped.
const skid=[
 F([146,158,-166],[122,149,-175],24,16,-1,10,3,27,{stepL:4,stepR:-4,kneeR:6,footR:-14,lag:20}),
 F([146,161,-167],[132,153,-174],25,20,0,12,4,25,{stepL:2,stepR:-2,kneeR:2,footR:-7,lag:25}),
 F([145,161,-168],[134,155,-175],24,19,.5,12,4,23,{stepL:2,stepR:-2,lag:27}),
 F([143,158,-169],[133,151,-177],22,17,.8,11,3,22,{stepL:3,stepR:-3,lag:26}),
 F([141,154,-170],[131,145,-179],20,15,1,10,3,21,{stepL:4,stepR:-3,lag:24})
];
// Both real L dashes and skids enter this same clip. Bring the far
// wrist through first, then turn the near hilt out of the picture plane.
// The tips never swing down through the floor or snap back at rest.
function settle(set,n){
 const boc=set.id==='boc',run=n!=='Dash To Idle';
 return [
  run?F([123,116,29],[110,86,12],12,9,1,6,2,13,{stepL:1,stepR:-1,lag:15,depthNear:.34,depthFar:.5,q:.05}):
  F([139,150,-172],[128,138,177],18,13,1,10,3,20,{stepL:3,stepR:-2,lag:22,depthFar:.76,depthNear:.95,q:.05}),
  run?F([116,102,26],[103,78,boc?9:14],9,7,.5,5,1,10,{stepL:1,lag:14,depthNear:.56,depthFar:.72,q:.04}):
  F([133,140,171],[116,119,31],13,10,.5,8,2,15,{stepL:3,lag:17,depthNear:.54,depthFar:.33,q:.04}),
  run?F([112,98,boc?12:18],[101,79,boc?8:17],6,5,0,3,1,9,{stepL:2,lag:12,depthNear:.76,depthFar:.9,q:.03}):
  F([124,126,34],[104,92,boc?11:18],8,7,0,5,1,9,{stepL:2,lag:14,depthNear:.38,depthFar:.77,q:.03}),
  F([116,108,boc?12:21],[103,86,boc?8:19],run?3.5:4.5,run?3:4,0,2,0,5,{stepL:1,lag:10,depthNear:run?.89:.78,depthFar:.94,q:.02}),
  F([116,108,boc?13:26],[109,97,boc?12:25],1.5,1.5,0,1,0,2,{lag:5,depthNear:.97,q:.01})
 ];
}
function stop(set,c,i){
 if(!isStop(c))return;
 const f=c.frames[i],sprite=f.sprite||f.id,n=c.name;
 // The two-frame cloakless outro loops six distinct idle sprites in
 // Run To Idle C. Read their own indices instead of braking a second time.
 const breath=sprite.match(/^(?:idle|Hornet_idle_cloakless)0*(\d)$/i);
 const rest=frame=>({...prior(set,idle,frame),info:'停步 · 待机',group:'stop'});
 if(breath)return rest(+breath[1]);
 let k;
 if(n==='Skid End 1')k=skid[i];
 else if(n==='Skid End 2')k=skid[4];
 else{
   const poses=settle(set,n);
   if(c.library==='Hornet Cloakless Anim'){
     k=i===0?{...poses[1],lean:13,dip:10,near:[126,130,23],depthNear:.58,depthFar:.68}:
        {...poses[3],lean:5,dip:4.5};
   }else{
     if(i===5)return rest(0);
     k=poses[i];
   }
 }
 if(!k)throw Error('Missing stop frame '+c.name+' '+i);
 return {...perform(set,k,n.startsWith('Skid')?'疾跑 · 滑步':'停步 · 回正'),hands:k,group:'stop'};
}
module.exports={isStop,stop};
