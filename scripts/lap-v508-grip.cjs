'use strict';
// Measurements on the user's unrotated Spine attachments, in local texels.
// Each straight handle segment starts at its pommel and ends at the guard.
const fit={
 base:[
   {side:'far',weapon:'F_Weapon_A',palm:'F_L_Hand',front:'F_L_Finger',wrist:[12,13],fingers:[11.0,11.5],end:[153,5.6],guard:[117.7,32.6],reach:.54,tip:[2,108]},
   {side:'near',weapon:'F_Weapon_B',palm:'F_R_Hand',wrist:[13.1,15.7],end:[126.4,5.5],guard:[97.8,38.4],reach:.54,tip:[2,137]}
 ],
 boc:[
   {side:'far',weapon:'F_Weapon_b',palm:'F_R_Hand_b',front:'F_R_Hand_a',wrist:[11,12],fingers:[10,10.5],end:[27.2,1.5],guard:[27.2,29],reach:.50,tip:[29.5,161.4]},
   {side:'near',weapon:'F_Weapon_a',palm:'F_L_Hand',wrist:[11.5,12.5],end:[27.2,1.5],guard:[27.2,29],reach:.50,tip:[29.5,161.4]}
 ]
};
// Interpolate through the same triangles as render.cjs. Bone origins and
// axis-aligned bounding boxes do not track a rotated or weighted hand.
function local({uv,tri,xy,name},[x,y]){
 let best=Infinity,v;
 for(let j=0;j<tri.length;j+=3){
   const a=tri[j]*2,b=tri[j+1]*2,c=tri[j+2]*2;
   const ax=uv[a]-uv[c],ay=uv[a+1]-uv[c+1],bx=uv[b]-uv[c],by=uv[b+1]-uv[c+1];
   const den=ax*by-ay*bx;if(Math.abs(den)<1e-6)continue;
   const dx=x-uv[c],dy=y-uv[c+1],s=(dx*by-dy*bx)/den,t=(ax*dy-ay*dx)/den,r=1-s-t;
   const miss=Math.max(0,-s,-t,-r);
   if(miss<best){best=miss;v=[s*xy[a]+t*xy[b]+r*xy[c],s*xy[a+1]+t*xy[b+1]+r*xy[c+1]]}
   if(best===0)break;
 }
 if(best>.03||!v)throw Error('Out of mesh '+name+' at '+x+','+y+' '+best);
 return v;
}
const lerp=([x,y],[u,v],s)=>[x+(u-x)*s,y+(v-y)*s];
function metrics(list,slot){
 const pick=name=>list.find(o=>o.name===name);
 const blade=pick(slot.weapon);if(!blade)return;
 const hand=pick(slot.palm)||(slot.palm==='F_R_Hand'&&pick('F_R_Hand_B'));if(!hand)throw Error('Missing hand '+slot.palm);
 const edge=pick(slot.front),end=local(blade,slot.end),guard=local(blade,slot.guard);
 const pivot=local(blade,lerp(slot.end,slot.guard,slot.reach));
 const palm=local(hand,hand.name===slot.palm?slot.wrist:[14,15]),center=edge?lerp(palm,local(edge,slot.fingers),.68):palm;
 const dx=center[0]-pivot[0],dy=center[1]-pivot[1],d=Math.hypot(dx,dy);
 const axis=Math.atan2(guard[1]-end[1],guard[0]-end[0]),len=Math.hypot(guard[1]-end[1],guard[0]-end[0]);
 return {blade,hand,edge,center,pivot,end,guard,dx,dy,d,axis,len};
}
// Split only triangles which intersect the guard. Both sides sample the
// same interpolated XY and UV on the seam, even for a rotated atlas entry.
function split(part,distance){
 const {uv,tri,xy}=part;
 const out=[0,1].map(()=>({...part,uv:[],tri:[],xy:[]}));
 for(let j=0;j<tri.length;j+=3){
   const v=[0,1,2].map(q=>{
     const i=2*tri[j+q];return [xy[i],xy[i+1],uv[i],uv[i+1],distance(xy[i],xy[i+1])];
   });
   for(let z=0;z<2;z++){
     const list=[],sign=z?1:-1;
     for(let i=0;i<3;i++){
       const a=v[i],b=v[(i+1)%3];
       if(a[4]*sign>=0)list.push(a);
       if(a[4]*b[4]<0){
         const t=a[4]/(a[4]-b[4]);
         list.push(a.map((x,k)=>x+t*(b[k]-x)));
       }
     }
     const p=out[z],n=p.uv.length/2;if(list.length<3)continue;
     for(const [x,y,u,w]of list){p.xy.push(x,y);p.uv.push(u,w)}
     for(let q=1;q+1<list.length;q++)p.tri.push(n,n+q,n+q+1);
   }
 }
 return out;
}
function parity(part){
 const [a,b,c]=Array.from(part.tri.slice(0,3),n=>n*2);
 const cross=v=>(v[b]-v[a])*(v[c+1]-v[a+1])-(v[b+1]-v[a+1])*(v[c]-v[a]);
 return -Math.sign(cross(part.xy)*cross(part.uv));
}
function bind(m,slot,behind){
 const {blade,pivot:[x,y],center:[X,Y],guard}=m;
 const tip=local(blade,slot.tip),d=Math.hypot(tip[0]-x,tip[1]-y),D=Math.hypot(tip[0]-X,tip[1]-Y);
 const a=(tip[0]-x)/d,b=(tip[1]-y)/d,A=(tip[0]-X)/D,B=(tip[1]-Y)/D;
 const along=(u,v)=>(u-x)*a+(v-y)*b;
 const h=along(...guard);
 // A foreshortened hilt still needs room for the fingers. Redistribute
 // length only along the blade. Preserve the tip, width and arm motion.
 const H=Math.max(h*D/d,Math.min(11.8,D*.36));
 if(!(h>1&&H<D&&d>h))throw Error('Invalid sword projection '+blade.name);
 const cut=behind||H>h*D/d+1e-6;
 const parts=cut?split(blade,(u,v)=>along(u,v)-h):[{...blade,xy:blade.xy.slice()}];
 for(let p of parts)for(let j=0;j<p.xy.length;j+=2){
   const u=p.xy[j],v=p.xy[j+1],s=along(u,v),t=(v-y)*a-(u-x)*b;
   const S=s<h?s*H/h:H+(s-h)*(D-H)/(d-h);
   p.xy[j]=X+S*A-t*B;p.xy[j+1]=Y+S*B+t*A;
 }
 const front=parts[0],rear=behind?parts[1]:null;
 if(behind){rear.name=blade.name+'_back';front.name=blade.name}
 else if(cut){
   const n=front.uv.length/2,body=parts[1];
   front.uv.push(...body.uv);front.xy.push(...body.xy);front.tri.push(...body.tri.map(q=>q+n));
 }
 const end=local(front,slot.end),cos=(X-end[0])/Math.hypot(X-end[0],Y-end[1]),sin=(Y-end[1])/Math.hypot(X-end[0],Y-end[1]);
 return {front,rear,cos,sin,parity:parity(blade),tip};
}
function curls(template,m,joint,near,alt){
 const xy=template.xy.slice(),[x,y]=m.center,{cos,sin}=joint;
 for(let j=0;j<xy.length;j+=2){
   let u=template.uv[j]-(alt?10:10.8),v=template.uv[j+1]-(alt?10.5:11.7);
   if(alt){
     [u,v]=[(.86*u-.51*v)*.94,(.51*u+.86*v)*.94];
   }else{
     u*=.96;v*=near?.94:.93;v-=.48;
     u-=(near?.06:.17)*v;
   }
   if(near)u=-u;
   v*=joint.parity;
   xy[j]=x+u*cos-v*sin;xy[j+1]=y+u*sin+v*cos;
 }
 return {...template,xy,name:near?'Grip_Near':'Grip_Far'};
}
function correct(set,a,check){
 if(!a||a.rig!==set.front)return 0;
 const list=a.list,alt=set.id==='boc',pick=n=>list.find(p=>p.name===n);
 const template=pick(alt?'F_R_Hand_a':'F_L_Finger');
 const remove=p=>{const i=list.indexOf(p);if(i<0)throw Error('Missing layer');list.splice(i,1)};
 const after=(p,...items)=>{const i=list.indexOf(p);if(i<0)throw Error('No arm');list.splice(i+1,0,...items)};
 let count=0;
 for(const slot of fit[set.id]){
   const m=metrics(list,slot);if(!m)continue;
   const {blade,hand,edge,center}=m;
   const near=slot.side==='near',behind=near&&list.indexOf(blade)<list.indexOf(pick('F_Chest'));
   const joint=bind(m,slot,behind);
   const fingers=curls(template,m,joint,near,alt);
   const cuff=pick(alt?(near?'F_L_Arm':'F_R_Arm'):(near?'F_R_Shoulder':'F_L_Shoulder'));
   if(near){
     // The source renders the back of the near glove and fingertips as
     // one piece. Retain its wrist, tuck its flat end under the curled fist.
     const xy=hand.xy.map((q,k)=>center[k%2]+(q-center[k%2])*(alt?.91:.79));
     const replacement={...hand,xy};list[list.indexOf(hand)]=replacement;
     const ribbon=pick('F_Streamer');
     if(ribbon){remove(ribbon);list.splice(list.indexOf(replacement),0,ribbon)}
   }else remove(edge);
   if(behind)list[list.indexOf(blade)]=joint.rear;else remove(blade);
   // A back swing can pass behind the face. Only the handle comes
   // through the palm. The sleeve and ribbon never cover the knuckles.
   after(cuff,joint.front,fingers);
   if(check)check({slot,m,joint,fingers,list,behind,near});
   count++;
 }
 return count;
}
module.exports={fit,local,metrics,lerp,correct,parity,bind,split,curls};
