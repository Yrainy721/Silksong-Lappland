'use strict';
const {rightRail}=require('./lap-music.cjs');
const {isMusic,elegantMusic,handLayers}=require('./lap-v4-music.cjs');
const {data,poseFor:prior,spriteKey,crest,skipped}=require('./lap-v4.cjs');
const {drawList}=require('./lappland.cjs');
const radians=Math.PI/180,deg=1/radians;
const first=new Map();
for(const c of data.clips.filter(c=>isMusic(c.name)))for(const [i,f]of c.frames.entries()){
 const k=spriteKey(c,f);if(!first.has(k))first.set(k,[c,i]);
}
const point=(o)=>[o.xy[0]*.5+o.xy[4]*.5,o.xy[1]*.5+o.xy[5]*.5];
const part=(list,n)=>list.find(o=>o.name===n);
function gripPoint(list,fraction=.52){
 const fingers=point(part(list,'F_R_Hand_a')),palm=point(part(list,'F_R_Hand_b'));
 return fingers.map((v,j)=>v+(palm[j]-v)*fraction);
}
// Sample the very same Bézier used by the lyre's visible inlaid edge.
function railPoint(prop,t){
 const [[x,y],[x1,y1,x2,y2,x3,y3]]=rightRail,s=1-t;
 const u=(s**3*x+3*s*s*t*x1+3*s*t*t*x2+t**3*x3)/88;
 const v=(s**3*y+3*s*s*t*y1+3*s*t*t*y2+t**3*y3)/96;
 return [0,1].map(d=>prop.xy[d]+(prop.xy[6+d]-prop.xy[d])*u+(prop.xy[2+d]-prop.xy[d])*v);
}
const wrap=x=>((x%360+540)%360)-180;
function turn(b,angle){
 b.updateWorldTransform();
 const {a,b:sy,c,d}=b.matrix;
 b.rotation+=Math.sign(a*d-sy*c)*wrap(angle-b.getWorldRotationX());
 b.updateWorldTransform();
}
function translate(b,dx,dy){
 const p=b.parent.matrix,det=p.a*p.d-p.b*p.c;
 b.x+=(p.d*dx-p.c*dy)/det;
 b.y+=(p.a*dy-p.b*dx)/det;
 b.updateWorldTransform();
}
function grasp(sk,list,prop,opts={}){
 const {t=.49,fraction=.52,tilt=75,slide=3}=opts;
 const upper=sk.findBone('F_L_Arm'),elbow=sk.findBone('F_L_Shoulder'),wrist=sk.findBone('F_L_Hand');
 const [x,y]=railPoint(prop,t),[px,py]=railPoint(prop,t+.0001);
 const tangent=Math.atan2(py-y,px-x)*deg;
 const angle=tangent-tilt;
 const [hx,hy]=gripPoint(list,fraction);
 const twist=(angle-wrist.getWorldRotationX())*radians,co=Math.cos(twist),si=Math.sin(twist);
 const vx=hx-wrist.worldX,vy=hy-wrist.worldY;
 let dx=x-(vx*co-vy*si)-upper.worldX,dy=y-(vx*si+vy*co)-upper.worldY;
 const l1=Math.hypot(elbow.x,elbow.y),l2=Math.hypot(wrist.x,wrist.y);
 const length=Math.hypot(dx,dy),limit=Math.sqrt(l1*l1+l2*l2+2*l1*l2*Math.cos(18*radians));
 const reach=Math.min(limit,length);
 // Allow a small natural shoulder reach. Move the instrument the rest
 // of the way instead of stretching either arm segment or detaching a hand.
 const shift=Math.min(Math.max(length-limit,0),slide);
 translate(upper,dx*shift/length,dy*shift/length);
 const ray=Math.atan2(dy,dx),a=Math.acos(Math.min(1,Math.max(-1,(l1*l1+reach*reach-l2*l2)/(2*l1*reach))));
 const b=Math.acos(Math.min(1,Math.max(-1,(l2*l2+reach*reach-l1*l1)/(2*l2*reach))));
 turn(upper,(ray+a+Math.atan2(elbow.y,elbow.x))*deg);
 turn(elbow,(ray-b+Math.atan2(wrist.y,wrist.x))*deg);
 turn(wrist,angle);
 const fresh=drawList(sk);
 for(const n of ['F_R_Arm','F_R_Forearm','F_R_Hand_b','F_R_Hand_a']){
   part(list,n).xy=part(fresh,n).xy;
 }
 const [gx,gy]=gripPoint(list,fraction);
 prop.xy=prop.xy.map((v,k)=>v+(k%2?gy-y:gx-x));
 handLayers(sk,list,prop);
 // The uploaded rig has separate palm and curling finger attachments.
 // Keep the rail between those surfaces and leave the plucking arm in front.
 const palm=part(list,'F_R_Hand_b');
 list.splice(list.indexOf(palm),1);
 list.splice(list.indexOf(prop),0,palm);
}
function poseFor(set,c,i,opts){
 if(set.id!=='boc'||!isMusic(c.name))return prior(set,c,i);
 const [clip,frame]=first.get(spriteKey(c,c.frames[i]));
 const result=elegantMusic(set,clip,frame,(sk,list,prop)=>grasp(sk,list,prop,opts));
 if(part(result.list,'Lyre'))result.info+=' · 琴框夹在掌心和指间';
 return result;
}
module.exports={data,crest,skipped,spriteKey,poseFor,gripPoint,railPoint,first};
