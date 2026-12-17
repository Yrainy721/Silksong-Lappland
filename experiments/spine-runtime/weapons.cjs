'use strict';
// Toolmaster, Witch and Seafarer use the same player skeleton but separate
// body clocks and contact windows. One screen unit here is 1/64 world unit.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const from=require('node:module').createRequire(path.resolve(process.env.SILKSONG_MOTION_ROOT,'package.json'));
const {rebuild}=from('./scripts/lap-v510-motion.cjs');
const {play,blend,F}=from('./scripts/lap-v403-motion.cjs');
const {correct}=from('./scripts/lap-v509-grip.cjs');
const {layers}=from('./scripts/lap-v510-layers.cjs');
const {flourish}=from('./scripts/lap-v403-flourish.cjs');
const {groups,modes,names,reference,support}=require('./weapon-spec.cjs');
const none=null;
const rest={scale:[1,1],pos:[0,0]};
function choreography(id,profiles){
 const tip=(route,k=0,d=1,j=0)=>support(profiles[reference(id,route)],k,d,j);
 const reach=(route,arm,forearm)=>[...tip(route),1,arm,forearm];
 const high=tip(3,1,-1),wall=tip(6,0,-1);
 if(id===6||id===9||id===10){
   const dash=id===9?15:7,regular=id===10?4:13;
   const drill=(route,count)=>{
     const [x,y]=tip(route,1);
     // Keep the drive on one diagonal. The wrist rolls while the tip
     // stays planted; rotating the whole character looks like recoil.
     return [route,0,Array.from({length:count},(_,i)=>{
       const a=2*Math.PI*i/count;
       return [x,y,1,45+3*Math.sin(a),32+3*Math.cos(a)];
     })];
   };
   const thrust=(route,side)=>{
     const [x,y]=tip(route);
     const arm=side?20:17;
     return [route,side,[
       [124,32,0,50,16],[x*(side?.69:.90),y,.56,arm+9,0],[x,y,1,arm,-4],
       [x*.984,y+2,1,arm+1,-3],[175,28,.42,36,4],none]];
   };
   return {
    SlashAlt:thrust(1,0),Slash:thrust(2,1),'SlashAlt Old':thrust(1,0),'Slash Old':thrust(2,1),
    UpSlash:[3,0,[[116,-54,.15,30,-4],[61,-139,.55,17,-22],[...high,1,9,-31],
       [high[0]+4,high[1]+4,1,11,-29],[78,-112,.36,17,-23],none]],
    'Wall Slash':[6,1,[[-144,27,.29,43,7],[...wall,1,42,8],[wall[0]+6,38,.96,45,11],none]],
    'Dash Attack':[dash,0,[reach(dash,23,-4),reach(dash,25,-5),reach(dash,22,-2)]],
    DownSpike:drill(regular,3),'Drill Grind':drill(regular,2),
    'DownSpike Charged':drill(14,6),'Drill Grind Charged':drill(14,4),
    'DownSpike Recovery':[regular,0,[[119,138,.63,52,32],[115,106,.34,49,31],
       [108,75,.12,53,30],[140,43,0,63,28]]],
    Slash_Charged:[9,0,[none,[125,28,0,60,16],[114,25,0,59,8],[151,30,.05,48,6],
       [274,39,.49,28,0],reach(9,19,-5),[411,46,.92,23,-5],
       reach(9,19,-4),[340,40,.66,24,-4],[180,36,.18,34,6],none]]
   };
 }
 if(id===7||id===11){
   const down=id===11?4:13;
   const floor=tip(down,1),first=tip(9),second=tip(9,0,1,1);
   return {
    // The lash opens on cell 3 and contacts at 4. Alternate the
    // attacking wrist only between strikes, never during one stroke.
    SlashAlt:[1,0,[[106,39,0,56,22],[103,-69,.04,29,-12],[105,-118,.12,17,-27],
       [156,-66,.56,17,-18],reach(1,17,-12),[176,49,.31,43,10],[141,56,.06,62,25],none]],
    Slash:[2,1,[[109,56,0,52,19],[104,-41,.04,38,1],[106,-108,.12,14,-21],
       [146,-74,.6,19,-13],reach(2,24,-5),[185,53,.42,42,14],[144,58,.09,58,21],none]],
    UpSlash:[3,0,[[114,13,.04,40,4],[132,-26,.15,27,-9],[85,-84,.35,17,-17],
       [13,-158,.71,11,-29],[...high,1,8,-32],[128,-93,.45,16,-23],none]],
    'Wall Slash':[6,1,[[-124,39,.05,48,11],[-132,-12,.1,42,1],[-130,-76,.14,34,-7],
       [-176,-44,.53,30,-12],[...wall,1,37,-1],[-174,58,.41,55,24],none]],
    'Dash Attack 1':[7,1,[[143,-53,.26,31,-7],reach(7,20,-12),[208,51,.63,32,7]]],
    'Dash Attack 2':[8,0,[[161,50,.36,38,9],reach(8,15,-18)]],
    DownSpike:[down,1,[[121,-46,.19,29,-12],[146,82,.57,45,23],[...floor,1,72,66],
       [floor[0]+4,floor[1]-5,.96,74,63],[57,154,.52,74,55],[106,94,.12,68,37]]],
    'DownSpike Recovery':[down,1,[[91,135,.3,65,47],[116,99,.14,60,29],
       [113,78,.04,69,43],[115,74,.01,77,56]]],
    Slash_Charged:[9,1,[[115,36,.02,61,18],[113,-48,.12,29,-16],[147,-107,.44,12,-26],
       [...first,1,18,-12],[197,57,.63,39,15],[142,62,.26,49,15],[...second,1,24,-1],none]],
    Slash_Charged_Loop:[9,1,[[127,37,.06,55,13],[176,-79,.51,12,-16],
       [...first,1,16,-19],[...second,1,27,-4],[173,55,.36,38,12],[128,47,.05,55,16]]],
    'Revenge Slash':[16,1,[[111,32,0,46,12],[142,-42,.29,21,-16],[218,-83,.66,7,-31],
       [245,-31,.88,14,-17],reach(16,36,18),[165,75,.43,52,20],[140,23,.12,50,8]]]
   };
 }
 const down=tip(4,1),a=tip(1),b=tip(2),dash=tip(7),art=tip(9);
 const hook=(route,side,n)=>{
   const [x,y]=tip(route);
   const keys=[[x*.96,y,1,24,-7],[x*.85,y+4,.88,33,2],[x*.72,y+9,.64,40,11],
     [154,32,.39,46,12],[132,38,.17,54,16]];
   return [route,side,keys.slice(0,n)];
 };
 return {
   SlashAlt:[1,0,[[128,45,0,48,13],[121,-2,.08,33,-4],[165,-24,.42,19,-14],
      [...a,1,30,2],[218,27,.81,28,3],[146,26,.24,48,14]]],
   Slash:[2,1,[[110,48,0,59,22],[116,1,.05,38,-8],[157,46,.35,40,17],
      [...b,1,18,-13],[218,27,.78,27,-4],[142,53,.13,54,13]]],
   UpSlash:[3,0,[[127,23,0,43,8],[121,-14,.1,36,-4],[119,-78,.32,26,-17],
      [...high,1,7,-33],[23,-253,.9,10,-29],[37,-185,.61,14,-26],[127,-67,.24,28,-9],none]],
   'Wall Slash':[6,1,[[-133,42,0,49,15],[-144,21,.13,39,6],[-171,-13,.47,30,-2],
      [...wall,1,47,6],[-231,28,.85,48,12],[-174,48,.42,55,20],none,none]],
   Downstab:[4,0,[[...down,1,88,79],[down[0]-3,down[1]-3,1,88,81],[10,181,.64,92,96]]],
   'Dash Attack Slash':[7,1,[[...dash,1,36,13],[233,54,.85,32,9],[180,34,.44,42,8]]],
   'Slash Hook':hook(2,1,4),'SlashAlt Hook':hook(1,0,3),'Dash Attack Hook':hook(7,1,5),
   'UpSlash Hook':[3,0,[[...high,1,10,-28],[41,-225,.83,13,-25],
      [52,-178,.72,14,-23],[66,-126,.35,23,-24]]],
   'Downstab Hook':[4,0,[[...down,1,88,79],[25,208,.84,74,61],[68,149,.4,61,46]]],
   'Needle Art Attack':[9,0,[[147,27,.13,46,6],[212,-15,.35,24,-5],
      [279,-70,.7,23,-6],[...art,1,24,-2],[302,-83,.8,22,-7],[...art,1,25,1],
      [343,-94,.84,23,-2],[...art,1,24,-2],[231,-30,.33,25,-10],[145,40,.01,58,25]]]
 };
}

// Preserve handedness through a hook, the pull and the release. The effect
// itself can travel through the target and is rendered by the game.
const supportArm={
 '6/Slash':[[25,8],[40,52],[48,60],[56,60],[63,60]],
 '6/Slash Old':[[32,8],[48,52],[56,60],[63,60],[63,60]],
 '7/Slash':[[25,-18],[18,-28],[48,16],[56,32],[56,32],[25,1],[32,8]],
 '7/Slash_Charged':[[32,8],[56,42],[63,52],[70,60],[77,68],[84,74],[77,68]],
 '7/DownSpike':[[84,-12],[77,8],[77,24],[77,32],[77,42],[77,42]],
 '7/DownSpike Recovery':[[40,42],[32,42],[40,42],[40,42]],
 '7/Slash_Charged_Loop':[[40,8],[56,32],[56,42],[48,42],[25,1],[32,8]],
 '8/Slash':[[32,24],[56,52],[70,74],[63,52],[56,32],[40,8]],
 '8/Slash Hook':[[70,60],[70,60],[70,60],[32,8]],
 '8/Dash Attack Hook':[[70,68],[70,68],[70,68],[63,68],[32,16]]
};
function offHand(id,name,i,side){
 const assist=supportArm[(id===11?7:id)+'/'+name]?.[i];
 if(assist)return [...assist,12,.63];
 if(name==='Wall Slash')return;
 if((id===6||id===10)&&/^(DownSpike$|DownSpike Charged|Drill Grind)/.test(name)){
   const z=[-1,0,1,0][i%4];
   return [86+2*z,62+4*z,44-z*4,.81];
 }
 if(id===8&&name.startsWith('Downstab'))return [168,157,123,.61];
 if(side){
   if(name==='Revenge Slash')return [70,83,15,.62];
   return [74,85,10,.58];
 }
 if(name==='DownSpike Recovery')return [117,91,16,.63];
 if(name==='UpSlash'||name==='UpSlash Hook')return [119,95,18,.69];
 return [109,81,13,.68];
}
function dressed(set,c,i,k,base){
 const p=base?rebuild(set,c,base,k):play(set,c,k,'Seafarer');
 p.hands=k;
 correct(set,p);layers(set,c,i,p);
 if(k.extra&&!p.list.some(t=>t.name.startsWith('Motion_')))flourish(set,p);
 return p;
}
function seaBind(set,c,i){
 // The legacy ground cast used a different dorm rig. Work on the same
 // combat skeleton as the air cast so landing cannot swap proportions.
 const burst=c.name==='BindBurst Ground Alt',twirl=c.name.includes('Twirl');
 const w=(i-c.loop)*Math.PI*2/3,x=Math.sin(w),y=Math.cos(w);
 const ready=F([103,78,15],[68,35,-4],6,9,1,6,1,9,{lag:15});
 const hold=F([86+3*x,14-3*y,-25+5*x],[58-3*x,8-3*y,9-4*x],6+x,13+y,0,8,-10+2*x,19+4*y,
    {depthNear:.64,depthFar:.64,tail:-5*y,ears:3+3*x,expression:'focus',lag:17-3*y});
 const wide=F([85,21,-31],[36,-18,-49],-7,8,2,6,11,19,{lag:22,tail:6,ears:4});
 let k=hold;
 if(burst)k=[{...hold,extra:'bloom',phase:0},{...wide,extra:'bloom',phase:1},ready][i];
 else if(i<c.loop){
   if(twirl){
     const t=i/c.loop;
     k=blend(ready,hold,t);
     const s=Math.sin(t*Math.PI),d=Math.sin(t*Math.PI*2);
     k={...k,dip:10+9*s,shift:4*d,lean:6-11*d,lag:14+10*s,wind:12+16*s,tail:13*d,ears:4*s,
       near:[96-34*s,67-59*s,-7-56*s],far:[73-28*s,22-33*s,-8-25*d],
       depthNear:.78-.21*s,depthFar:.78-.17*s,expression:'focus',extra:'thread',phase:t*2*Math.PI};
   }else k=blend(ready,hold,(i+1)/3);
 }
 return dressed(set,c,i,k);
}
function pull(set,c,i,base){
 // Match the direction of the incoming hook, load the torso against the
 // line, then let the hand fold back to guard without reversing the root.
 const k=base.hands;
 let rolls;
 switch(c.name){
   case 'UpSlash Tear':rolls=[-43,-81,-103,-78,-29,0];break;
   case 'Dash Attack Tear':rolls=[-8,-48,-87,-67,-29,-5,0];break;
   case 'Downstab Tear':rolls=[25,8,-14,-6,0,2];break;
   case 'Downstab Antic':rolls=[2,24,57];break;
   case 'Slash Tear':rolls=[0,-14,-24,-12,-3,0];break;
   case 'SlashAlt Tear':rolls=[2,-13,-19,-7,-2,0];break;
   default:return base;
 }
 const a={...k,roll:rolls[i],near:k.near.slice(),far:k.far.slice()};
 // Keep side-specific grips while using the player's own rend effect.
 if(i<3){
   if(c.name==='UpSlash Tear'){
     a.far=[31,0,-32+i*14];a.near=[106,84,4];
   }else if(c.name==='Dash Attack Tear'){
     a.near=[43,12,-5];a.far=[92,82,14];
   }else if(c.name==='Downstab Antic'){
     a.far=[59,35,21+i*4];a.near=[96,74,0];
   }
 }
 return dressed(set,c,i,a,base);
}
function libraryFor(id,v,data){
 const owner=id===9||id===10?6:id===11?7:id;
 const lib='Hornet CrestWeapon '+names[owner]+' Anim';
 let library=v.data.clips.filter(c=>c.library===lib&&!c.name.includes('Effect'));
 if(id===7)for(const name of ['UpSlash','Wall Slash','BindCharge Witch','BindCharge Witch Long','BindCharge Witch Quick']){
   const common=v.data.clips.find(c=>(c.library||'Knight')==='Knight'&&c.name===name);
   assert(common,name);library.push(common);
 }
 if(id===9)library=library.filter(c=>c.name==='Dash Attack');
 if(id===10)library=library.filter(c=>['DownSpike','Drill Grind'].includes(c.name));
 if(id===11)library=library.filter(c=>c.name==='DownSpike');
 return library.map(c=>{
   if(c.name!=='Revenge Slash')return c;
   const frames=data.Witch.Revenge.bodyIDs.map((spriteId,i)=>
      c.frames.find(f=>f.index===i)||{index:i,blank:spriteId});
   assert.equal(frames.length,7);
   return {...c,frames,source:c};
 });
}
function makeWeapons(set,v,frame,dest,solve){
 const data=JSON.parse(fs.readFileSync(path.join(dest,'..','ranges.json'),'utf8'));
 const tracks=[],trace=[];
 for(const id of [6,7,8,9,10,11]){
   const profiles=data[groups[id]],plan=choreography(id,profiles);
   for(const c of libraryFor(id,v,data)){
     const name=c.name,[route,side,keys]=plan[name]||[0];
     const ref=reference(id,route),p=route?profiles[ref]:rest;
     if(keys)assert.equal(keys.length,c.frames.length,modes[id]+' '+name);
     const profile=route===9?{...p,angle:0,pos:[0,0],scale:[1,1]}:p;
     const aiming=p.pivot?{...p,pos:p.pivot}:profile;
     const charge=route===9?[support(p)[0],p.parts.length>1?support(p,0,1,1)[0]:0]:[0,0];
     const ratio=Array.isArray(p.long)?p.long.map((x,j)=>x/p.scale[j]):[0,0];
     const slots=c.frames.map((f,i)=>{
       const landing=id===8&&name.includes('Ground Alt');
       const a=landing?{normal:seaBind(set,c,i)}:
         c.source?v.variants(set,c.source,i>=5?1:0):v.variants(set,c,i);
       const alternatives=new Map();
       for(const [phase,body] of [[-1,a.normal],[3,a.air]]){
         if(!body)continue;
         const tag=[modes[id],name,i,phase===3?'air':'main'].join('/');
         try{
           const pose=keys?solve(set,c,i,body,side,keys[i],aiming,tag,trace,offHand(id,name,i,side)):
             id===8&&!landing?pull(set,c,i,body):body;
           // Place the virtual scene origin at the centre of the turning
           // figure. The whole pose rotates about it between adjacent keys.
           if(name==='BindCharge Twirl Air Alt')pose.turn=pose.hands.roll*Math.PI/180;
           alternatives.set(phase,frame(pose));
         }catch(e){throw Error(tag+' '+e.stack)}
       }
       return {name:f.blank!=null?'@'+f.blank:(f.sprite||f.id)+'#'+name,keys:alternatives};
     });
     tracks.push({id,c,route,ref,slots,charge,ratio,profile});
   }
 }
 fs.writeFileSync(path.join(dest,'..','weapons.json'),JSON.stringify(trace,null,1));
 return tracks;
}
module.exports={makeWeapons};
