'use strict';
const {fit,local,lerp,metrics,parity,bind,split,curls}=require('./lap-v508-grip.cjs');
const {bounds}=require('./rig.cjs');
// The near hand is the dorsal view of the fist. In the two Spine files
// *different* slot letters identify that arm. Keep its own UVs, winding
// and articulation. Only the far hand has a separate curled-fingers slot.
const nearParts={
 base:{gloves:['F_R_Hand','F_R_Hand_B'],sleeve:'F_R_Shoulder',top:'F_R_Shoulder',seam:5.9,width:.85},
 boc:{gloves:['F_L_Hand'],sleeve:'F_L_Forearm_a',top:'F_L_Arm',seam:5.6,width:.86}
};
// During a few windups the rig squashes a whole arm into depth. Keep
// the rotation and handedness of its local UV basis; limit only the
// inherited shear so the knuckles cannot turn into a pointed triangle.
function gloveBasis(hand,pivot,center){
 const [u,v]=pivot,[x,y]=center;
 const p=local(hand,[u+1,v]),q=local(hand,[u,v+1]);
 const a=p[0]-x,b=q[0]-x,c=p[1]-y,d=q[1]-y;
 const sign=Math.sign(a*d-b*c);
 const angle=Math.atan2(c-sign*b,a+sign*d);
 const skew=Math.hypot(a-sign*d,c+sign*b)/Math.hypot(a+sign*d,c-sign*b);
 const w=Math.max(0,Math.min(.90,(skew-.055)*3));
 if(!sign||!Number.isFinite(w))throw Error('Collapsed glove '+hand.name);
 if(w===0)return hand.xy.slice();
 const co=Math.cos(angle),si=Math.sin(angle),xy=hand.xy.slice();
 for(let j=0;j<xy.length;j+=2){
   const du=hand.uv[j]-u,dv=sign*(hand.uv[j+1]-v);
   xy[j]+=w*(x+du*co-dv*si-xy[j]);
   xy[j+1]+=w*(y+du*si+dv*co-xy[j+1]);
 }
 return xy;
}
function dorsal(m,joint,parts,sleeve,slot){
 const {hand,center:[x,y]}=m;
 if(!parts.gloves.includes(hand.name)||hand.region.name!==hand.name||hand.clip)throw Error('Wrong near glove '+hand.name);
 const [l,t,r,b]=bounds([sleeve]),dx=(l+r)/2-x,dy=(t+b)/2-y,len=Math.hypot(dx,dy);
 if(!(len>4))throw Error('No wrist direction '+hand.name);
 const {cos,sin}=joint;
 // Keep the palm pinned to its original bone. A slight compression along
 // the handle leaves room for the guard without turning the hand inside out.
 const xy=gloveBasis(hand,hand.name===slot.palm?slot.wrist:[14,15],m.center);
 for(let i=0;i<xy.length;i+=2){
   const a=xy[i]-x,b=xy[i+1]-y,s=(a*cos+b*sin)*(.96-parts.width);
   xy[i]=x+.96*a-s*cos;xy[i+1]=y+.96*b-s*sin;
 }
 // The wrist and knuckles partition one continuous UV mesh. No borrowed
 // fingertips, duplicate silhouettes or clipping against the opposite arm.
 const full={...hand,xy},cut=(u,v)=>((u-x)*dx+(v-y)*dy)/len-parts.seam;
 const [face,wrist]=split(full,cut);
 if(!face.tri.length||!wrist.tri.length)throw Error('Wrist cut missed the hand');
 wrist.name=hand.name+'_wrist';
 return {face,wrist,full};
}
function correct(set,a,check){
 if(!a||a.rig!==set.front)return 0;
 const list=a.list,alt=set.id==='boc',parts=nearParts[set.id],pick=n=>list.find(p=>p.name===n);
 const index=p=>{const n=list.indexOf(p);if(n<0)throw Error('Required grip layer missing');return n};
 const remove=p=>list.splice(index(p),1);
 let count=0;
 for(const slot of fit[set.id]){
   const m=metrics(list,slot);if(!m)continue;
   const {blade,hand,edge}=m;
   const near=slot.side==='near',behind=near&&index(blade)<index(pick('F_Chest'));
   const joint=bind(m,slot,behind);
   let face,wrist,full,top;
   if(near){
     ({face,wrist,full}=dorsal(m,joint,parts,pick(parts.sleeve),slot));
     top=pick(parts.top);
     list[index(hand)]=wrist;
     const ribbon=pick('F_Streamer');
     if(ribbon){remove(ribbon);list.splice(index(wrist),0,ribbon)}
   }else{
     face=curls(edge,m,joint,false,alt);wrist=full=hand;
     top=pick(alt?'F_R_Arm':'F_L_Shoulder');
     remove(edge);
   }
   if(behind)list[index(blade)]=joint.rear;else remove(blade);
   list.splice(index(top)+1,0,joint.front,face);
   if(check)check({slot,m,joint,fingers:face,wrist,full,list,behind,near});
   count++;
 }
 return count;
}
module.exports={fit,local,metrics,lerp,correct,parity,bind,nearParts,dorsal};
