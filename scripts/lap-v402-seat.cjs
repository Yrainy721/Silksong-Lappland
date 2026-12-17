'use strict';
const {pose,bounds}=require('./lappland.cjs');
const {sit,act}=require('./lap-stage.cjs');
const {poseFor:previous}=require('./lap-v401-grip.cjs');
const {layer,move}=require('./lap-v402-layer.cjs');
const {clamp}=require('./lap-v4-pose.cjs');
const nap=new WeakMap();
const isBench=(c,i)=>{
 const n=c.name,f=c.frames[i],s=f.sprite||f.id;
 if(c.library==='Hornet Bar Anim'||/^Hornet Desk (Sit|Stand)$/.test(n))return true;
 if(c.library&&c.library!=='Knight'&&c.library!=='Hornet Cloakless Anim')return false;
 return /^(Sit(?: |Look|ting|$)|NeedolinSit |Map Update$|Get Off$|Charge Up Bench$|Wake To Sit$)/.test(n)
    ||/^(Wake|Respawn Wake)$/.test(n)&&/^hornet_sit_wake/i.test(s);
};
function eyesClosed(set,sk){
 if(!nap.has(set))nap.set(set,pose(set.home,'Sleep',.15));
 const source=nap.get(set);
 for(const joint of sk.bones)if(/^F_(?:Eye|Face|Mouth)/.test(joint.data.name)){
   const other=source.findBone(joint.data.name);
   for(const k of ['x','y','rotation','scaleX','scaleY','shearX','shearY'])joint[k]=other[k];
 }
 for(const slot of sk.slots){
   if(!/^F_(?:Eye|Face|Mouth)/.test(slot.data.name))continue;
   const other=source.findSlot(slot.data.name);
   slot.setAttachment(other.attachment);slot.color.setFromColor(other.color);
   slot.deform.length=0;
   for(const v of other.deform)slot.deform.push(v);
 }
}
// One physical seat line. The cloakless bench knees finish at y=70 and the
// hem of the regular sprite at ~66. The two home skeletons have unrelated
// pelvis attachments. Use the local sitting surface, never a swinging foot.
function contact(set,list){
 const boc=set.id==='boc',joint=boc?'F_Coat_g':'F_Hip';
 const support=list.filter(p=>p.name===joint);
 if(!support.length)throw Error('Seat marker missing '+joint);
 return bounds(support)[3]+(boc?.6:10.35);
}
function seated(set,c,i){
 if(!isBench(c,i))return;
 const n=c.name,frame=c.frames[i],s=frame.sprite||frame.id;
 const t=i/Math.max(1,c.frames.length-1);
 const wake=/^(?:Wake|Respawn Wake|Wake To Sit)$/.test(n),sleep=/Asleep/.test(n);
 const enter=n==='Sit'||n==='Sit Impact',getUp=n==='Get Off';
 let a;
 if(enter&&!i||getUp&&i){
   return act(set,c,i,{q:.16,drop:21,lean:21,head:-4,wind:7,stepL:8,stepR:-5,
     foreR:9,left:6,info:enter?'屈膝落座':'起身落脚'});
 }
 if(sleep||wake){
   const key=wake?clamp(Object.keys(c.sprites).indexOf(frame.id)/Math.min(3,Math.max(1,Object.keys(c.sprites).length-1))):0;
   const d=1-key;
   a=sit(set,c,i,{q:.1+.44*key,head:-18*d+4*Math.sin(Math.PI*key),lean:11*d,
      adjust:sk=>{if(d>.45)eyesClosed(set,sk)}});
 }else if(enter||getUp||n==='Sit Lean'){
   const lean=enter?[0,14,9,0][i]:16;
   a=sit(set,c,i,{q:.09*t,lean,head:enter?-lean*.57:3,wind:lean*.39});
 }else if(n==='Charge Up Bench'){
   const u=Number(s.slice(-1))/Math.max(1,Object.keys(c.sprites).length-1);
   a=sit(set,c,i,{q:.04+.25*u,lean:6*u,head:-13*u,wind:6*u,
     left:9*u,right:9*u,foreL:11*u,foreR:12*u,adjust:sk=>{if(u>.47)eyesClosed(set,sk)}});
 }else a=previous(set,c,i);
 if(a.kind!=='chair')return;
 // Move the entire layered result after the grip and the lyre have been
 // solved, including any shared clipping polygons exactly once.
 const smallChair=/^Hornet Desk/.test(n)||c.library==='Hornet Bar Anim';
 const y=smallChair?(c.library==='Hornet Bar Anim'?67:62):72;
 const target=y+(enter&&i===1?-5:enter&&i===2?1:getUp?-5:0);
 move(a.list,0,target-contact(set,a.list));
 const shade=layer('SeatContact',[-48,49,48,82],g=>{
   g.save();g.translate(-2,target-.2);g.scale(1,.116);
   const shadow=g.createRadialGradient(0,0,0,0,0,42);
   shadow.addColorStop(0,'#0c0917b2');shadow.addColorStop(.63,'#16162664');
   shadow.addColorStop(1,'#17172900');g.fillStyle=shadow;g.fillRect(-43,-43,86,86);g.restore();
 });
 if(target>=y)a.list.unshift(shade);
 return {...a,seatY:target,info:'固定坐姿 · '+n};
}
module.exports={isBench,seated,contact};
