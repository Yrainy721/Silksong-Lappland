'use strict';
const {pose,drawList,bounds}=require('./lappland.cjs');

// Key the ankle in the character's coordinate system, once per original
// sprite. Phase zero is a footstep event. The other leg trails by half a
// cycle. Only the trailing leg's TOES touch at takeoff, then both feet lift.
// Each row is [ankle forward, height, foot pitch]. The second half of the hip track
// compensates for the different heel heights on the front and back foot.
const run={
  ankle:[[24,15,7],[5,14,0],[-16,16,-8],[-34,21,-30],[-43,35,-52],
         [-42,47,-65],[-25,48,-57],[-1,42,-35],[23,36,-10],[33,30,10]],
  hip:[65,59,61,66,69,65,56,58,65,69], lift:[0,0,0,0,12], lean:15, swing:26
};
const sprint={
  ankle:[[32,16,10],[4,14,0],[-28,20,-28],[-48,37,-53],
         [-45,50,-66],[-14,49,-55],[18,42,-23],[39,32,11]],
  hip:[60,54,62,66,60,51,60,66],lift:[0,0,0,15],lean:25,swing:32
};
const walk={
  ankle:[[20,15,6],[12,14,1],[3,14,0],[-6,14,0],[-15,15,-4],
         [-22,20,-19],[-19,27,-31],[-6,29,-21],[11,26,-5],[21,21,8]],
  hip:[66,69,72,72,70,66,65,67,68,66],lift:[0,0,0,0,0],lean:3,swing:14
};
// Every duplicated sprite must yield the same pose even if the game plays
// it in another clip at a different speed, or as part of a shorter intro.
const presets={
 'Run':run,'Run Q':run,'Walk':walk,'Walk Q':walk,
 'Sprint':sprint,'Sprint Lv2':sprint,'Sprint Lv3':sprint,'Land to Sprint':sprint,
 'Idle To Run':run,'Idle To Run Short':run,'Land To Run':run,'Mantle Land To Run':run,
 'Sprint To Run':run,'Sprint Skid To Run':run,'Slash To Run':run,'Dash To Run':run
};
function isGait(name){return Object.hasOwn(presets,name)}
function runPose(set,c,i,finish){
 const {name}=c,rig=set.front,boc=set.id==='boc',anim='Idle',q=.06;
 const gait=presets[name];
 if(!gait)throw Error('未知步态 '+name);
 let frame=i-3,mix=1,dip=0;
 if(gait===sprint){
   const k=name==='Land to Sprint'?i-2:i;
   frame=Math.max(0,k);dip=k<0?-k*6:0;
 }else if(gait===run&&name!=='Run'&&name!=='Run Q'){
   if(name==='Sprint Skid To Run'||name==='Dash To Run'){
     frame=i+7-c.frames.length;
     dip=(c.frames.length-i)*2;
   }else{
     const k=name==='Mantle Land To Run'&&i<2?i+1:i+10-c.frames.length;
     frame=k-3;mix=Math.min(1,k/3);dip=[0,7,4][k]||0;
   }
 }
 const n=gait.ankle.length,half=n/2,phase=(frame+n)%n,beat=phase%half;
 const p=phase*2*Math.PI/n, pulse=Math.sin(2*p), follow=Math.cos(2*p-.6);
 const lean=mix*(gait.lean+1.7*pulse)+dip*.5;
 const lift=mix<1?0:gait.lift[beat];
 const sk=pose(rig,anim,q,z=>{
   const bone=k=>z.findBone(k), rot=(k,v)=>{const b=bone(k);if(b)b.rotation+=v};
   const hip=bone('F_Hip');
   hip.x+=(gait.hip[phase]-hip.x)*mix-dip;
   hip.y+=lean*.23;
   rot('F_Waist',-.72*lean);rot('F_Chest',-.28*lean);
   rot('F_Head',lean*.57-1.4*mix*follow);
   for(const side of ['L','R']){
     const left=side==='L',sign=left?1:-1;
     const leg=bone('Ik_F_'+side+'_Leg'),foot=bone('Ik_F_'+side+'_Foot');
     const [a,h,tilt]=gait.ankle[left?phase:(phase+half)%n];
     const angle=(mix<1?0:tilt)*Math.PI/180,co=Math.cos(angle),si=Math.sin(angle);
     // Keep the feet planted as the hips compress during the intro.
     const x=(mix<1?15:h)-hip.x;
     const correction=dip*(1-mix);
     const y=mix<1?-sign*10:-a-sign*3;
     // One outfit nests the ankle under the toe control. Inverse-rotate
     // that offset so that both outfits trace the same ground contacts.
     if(leg.parent===foot){
       foot.rotation+=tilt*(mix<1?0:1);
       foot.x+=mix*(x-leg.x*si-leg.y*co-foot.x)+correction;
       foot.y+=mix*(y+leg.x*co-leg.y*si-foot.y);
     }else{
       leg.x+=mix*(x-leg.x)+correction;leg.y+=mix*(y-leg.y);
       const dx=left?3:-1;
       foot.x+=mix*(x+dx*si-13*co-foot.x)+correction;
       foot.y+=mix*(y-dx*co-13*si-foot.y);
     }
     bone('F_'+side+'_Arm').y+=sign*mix*(gait===walk?3:6);
     const swing=-sign*gait.swing*Math.cos(p+.33)*mix;
     const elbow=mix*(gait===walk?7:21)+.5*swing;
     const arm=swing-.42*lean;
     rot('F_'+side+'_Arm',arm);rot('F_'+side+'_Shoulder',elbow);
     const carry=left?7:boc?22:8;
     const trail=left?-145:boc?-153:-125;
     // During the two anticipation frames the hands turn out of the plane,
     // foreshortening the props without sweeping them through the floor.
     let direction=gait===walk||mix===0?carry:trail;
     if(mix>0&&mix<1){
       direction=mix<.5?carry-6:trail+6;
       bone(left?'F_Weapon_A':'F_Weapon_B').scaleX*=.48;
     }
     rot(left?'bone5':'bone6',direction-arm-elbow+.9*lean+.11*swing);
   }
   rot('F_Tail',-.72*lean+6*follow*mix);
   rot('F_B_Hair',-.52*lean+3*follow*mix);
   rot('F_Hair_h',-.52*lean+3*follow*mix);
   rot('F_Hair_h2',4*pulse*mix);rot('bone29',4*pulse*mix);
   for(const k of ['F_L_Coat','F_R_Coat','F_Coat_b'])rot(k,-.24*lean+3*follow*mix);
   for(const k of ['F_Streamer','F_Coat_b2'])rot(k,5*pulse*mix);
 });
 let list=drawList(sk);
 if(finish){
   // Subsequent world updates solve leg IK a second time. Preserve the
   // original weighted leg meshes from this exact phase of the stride.
   const legs=new Map(list.filter(a=>/^F_[LR]_(Leg|Calf|Foot)/.test(a.name)).map(a=>[a.name,a]));
   finish(sk,{phase,beat,mix,lean,pulse,follow,lift,p});
   list=drawList(sk).map(a=>legs.get(a.name)||a);
 }
 const sole=bounds(list.filter(part=>/^F_[LR]_Foot/.test(part.name)))[3];
 if(!Number.isFinite(sole))throw Error('步态缺少足部 '+name);
 for(const part of list)for(let j=1;j<part.xy.length;j+=2)part.xy[j]+=99-sole-lift;
 return {list,rig,kind:lift>0?'air':'ground',info:gait===walk?'步行':gait===sprint?'疾跑':'跑步',anim,q};
}
module.exports={runPose,isGait};
