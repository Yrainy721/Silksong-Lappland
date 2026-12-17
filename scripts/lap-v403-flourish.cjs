'use strict';
const {layer}=require('./lap-v402-layer.cjs');
const {bounds}=require('./lappland.cjs');
const pi=Math.PI,TAU=2*pi;
const palette=id=>id==='boc'?['#fff4d9','#e9ba70','#c7a0ff','#8b63db']:['#f4fbff','#c7edff','#9ecbff','#6f92ce'];
function center(list,pattern){
 const [l,t,r,b]=bounds(list.filter(x=>pattern.test(x.name)));
 if(!Number.isFinite(l+t+r+b))throw Error('Anchor missing '+pattern);
 return [(l+r)/2,(t+b)/2];
}
function glint(g,x,y,r,c){
 g.fillStyle=c;g.beginPath();g.moveTo(x,y-r);
 for(const [a,b] of [[.19,-.19],[.68,0],[.19,.19],[0,1],[-.19,.19],[-.68,0],[-.19,-.19]])
    g.lineTo(x+a*r,y+b*r);
 g.closePath();g.fill();
}
// Tapered elliptical brush stroke. Endpoints, width, sweep and angle
// belong to the posed wrists, not to a pre-rendered game effect.
function stroke(g,c,x,y,a,b,turn,start,sweep,width,alpha=1){
 g.save();g.translate(x,y);g.rotate(turn);g.fillStyle=c;g.globalAlpha*=alpha;
 g.beginPath();
 for(let i=0;i<=80;i++){
   const t=(i<40?i:80-i)/40,angle=start+t*sweep,rad=i<40?0:width*Math.pow(Math.sin(t*pi),.91);
   g.lineTo((a-rad)*Math.cos(angle),(b-rad)*Math.sin(angle));
 }
 g.closePath();g.fill();g.restore();
}
function halo(g,point,r,phase,col){
 const [x,y]=point;
 for(let side=0;side<2;side++){
   const h=phase+side*pi;
   stroke(g,col[2],x,y,r,r,0,h,2.48,3,.43);
   stroke(g,col[0],x,y,r-2,r-2,0,h+.02,2.18,1.65,.92);
   glint(g,x+r*Math.cos(h),y+r*Math.sin(h),4.9,col[1]);
 }
}
function flourish(set,action){
 const k=action.hands,tag=k?.extra;if(!tag)return action;
 const list=action.list,col=palette(set.id),p=k.phase||0;
 const near=center(list,/^F_R_Hand/),far=center(list,/^F_L_Hand/);
 const x=(near[0]+far[0])/2,y=(near[1]+far[1])/2;
 const back=fn=>{const t=layer('Motion_'+tag+'_back',[-254,-190,271,259],fn,1);if(t)list.unshift(t)};
 const front=fn=>{const t=layer('Motion_'+tag+'_front',[-254,-190,271,259],fn,2);if(t)list.push(t)};
 if(tag==='prayer'||tag==='bloom'){
  const b=tag==='bloom',r=b?19+p*11:17+2*Math.cos(p),X=x+21,Y=y-9;
  front(g=>{
   if(b)g.globalAlpha=1-p*.26;
   halo(g,[X,Y],r,p/2+.4,col);
   glint(g,X,Y,6+Math.cos(p)*2,col[0]);
   glint(g,X+r*.6,Y-r*.76,3.6,col[0]);
  });
 }else if(tag==='thread'){
  back(g=>{for(let i=0;i<2;i++)stroke(g,col[2],1,y+3,88-i*18,20-i*4,-.21-.14*i,p/2+i*pi,4.8,2.4,.67)});
  front(g=>{
   for(let i=0;i<2;i++){
     const w=i===0?1:-1;
     stroke(g,col[0],x+6,y,39-i*8,14+i*3,w*.32,1.2+p/2,3.85,1.9,.9);
     glint(g,x+7+w*(24+4*Math.sin(p)),y-10*w+4*Math.cos(p),5.5,col[2]);
   }
  });
 }else if(tag==='lash'||tag==='lashDown'){
  const down=tag==='lashDown',turn=down?1.35:-.28;
  front(g=>{
    const X=down?near[0]:far[0],Y=down?near[1]:far[1];
    g.translate(X,Y);g.rotate(turn);g.globalAlpha=p===0?.83:.57;
    stroke(g,col[2],10,0,136+12*p,41+8*p,-.04,-1.28+p*.49,2.42,9,.53);
    stroke(g,col[0],10,0,132+12*p,37+8*p,-.04,-1.49+p*.48,2.86,4);
    stroke(g,col[1],7,4,117+12*p,30+8*p,-.04,-.44+p*.47,1.51,2);
    glint(g,143+12*p,0,9,col[0]);
  });
 }else if(tag==='bore'){
  front(g=>{for(let j=0;j<2;j++)stroke(g,col[j],x+3,y+44+33*j,30-6*j,9,.15,p+2.8*j,3.6,2.2,.8)});
 }else if(tag==='spin'){
  back(g=>{
    for(let j=0;j<2;j++){
      stroke(g,col[2],0,0,93,88,p,j*pi-1.5,1.78,4,.6);
      stroke(g,col[0],0,0,97,95,p,j*pi-.75,.91,2,.82);
    }
  });
 }else if(tag==='fury'||tag==='furyHold'){
  const burst=tag==='fury';
  back(g=>{
   for(let j=0;j<3;j++){
     const r=burst?76+8*p+6*j:65+4*j+4*Math.cos(p);
     const angle=.2+j*.19;
     stroke(g,col[j===0?1:2],0,11,r,r*.83,angle,pi-.42,burst?1.4:1,burst?5.4:3,.73);
     if(burst)glint(g,-r+7,-25+3*j-8*p,6-j,col[0]);
   }
  });
 }else throw Error('Unknown accent '+tag);
 return action;
}
// Only original *body* references on separate effect children are
// diverted here. Their neighbours are the unmodified game effects.
function echo(set,c){
 const col=palette(set.id),slash=c.name==='Revenge SlashEffect',vertical=c.name==='DownSlashEffect';
 const a=layer('Crest_echo',[-156,-142,170,152],g=>{
   if(slash){
    stroke(g,col[2],4,4,114,61,-.33,-1.42,2.73,12,.45);
    stroke(g,col[0],4,4,112,57,-.33,-1.23,2.65,5.3,.95);
    stroke(g,col[1],2,6,96,48,-.33,-.16,1.48,2.4,.82);
    glint(g,107,-26,10,col[0]);
   }else{
    const rot=vertical?1.46:-.05;
    for(let j=0;j<3;j++){
      stroke(g,col[j],0,0,94-10*j,64-7*j,rot,-1.78+.21*j,1.32,5-j*.95,.77-j*.12);
      stroke(g,col[j],0,0,94-10*j,64-7*j,rot,.46,1.32-.21*j,5-j*.95,.77-j*.12);
    }
   }
 });
 return {list:[a],rig:set.front,group:'echo',kind:'effect',anim:'Idle',q:0,info:'独立特效层 · 去除重复人物'};
}
module.exports={flourish,echo};
