'use strict';
const {Path2D}=require('@napi-rs/canvas');
const {render}=require('./render.cjs');
const {bounds}=require('./lappland.cjs');
const {frame,perform,clamp,mix}=require('./lap-v4-pose.cjs');
const {layer,move}=require('./lap-v402-layer.cjs');
const tau=2*Math.PI;
const glides=/^(?:Umbrella (?:Inflate(?: Antic)?|Float|Turn|Deflate)|Updraft (?:Antic(?: DJ)?|Rise(?: Turn)?|Shoot|End))$/;
const isGlide=c=>(!c.library||c.library==='Knight')&&glides.test(c.name);
// Reuse each loop from its original entry sprite. In particular the turn
// is four lead-in poses plus exactly the same 11-frame glide.
function flight(c,i){
 const n=c.name,id=c.frames[i].sprite||c.frames[i].id,j=Number(id.slice(-4));
 if(/umbrella_float/i.test(id)&&j>=4&&j<=14)return {p:tau*(j-4)/11,open:1};
 if(n==='Umbrella Turn')return {p:[.6,1.2,-1.25,-.68][i],open:[.96,.83,.85,.96][i],
    face:i<2?-1:1,bank:[.67,1,-.94,-.56][i],turn:[.32,.85,.78,.28][i]};
 if(n==='Umbrella Inflate Antic')return {p:-2+.5*i,open:[.1,.27][i],drop:[-4,-1][i]};
 if(n==='Umbrella Inflate')return {p:-1.25+.46*i,open:[.56,.88,1.07][i],drop:[2,6,3][i]};
 if(n==='Umbrella Deflate')return {p:.9+.8*i,open:[.7,.24][i],fold:true,drop:[-1,-5][i]};
 if(n==='Updraft Antic DJ')return {p:-.9+.4*i,open:[.29,.63][i],lift:.18+.19*i};
 if(!j)return {p:0,open:1,lift:.23};
 if(j>=7)return {p:tau*(j-7)/3,open:1,lift:1};
 const turn=n==='Updraft Rise Turn';
 return {p:-.92+.42*j,open:[0,.93,.96,1,1,1,1][j],
   lift:turn?1:[0,.42,.63,.8,1.04,1.08,1.03][j],
   face:turn&&i===0?-1:1,turn:turn?.76:0,bank:turn?(i===0?.81:-.7):0};
}
function colors(id){
 return id==='base'?
  {ink:'#151621',hem:'#a2a7b4',shadow:'#20212d',fold:'#363747',tip:'#e8e9ed',cap:'#76788b',trim:'#e7eaec',gleam:'#bcecf0',bead:'#4594a9',thread:'#e3f6fb'}:
  {ink:'#180f20',hem:'#b98460',shadow:'#271c33',fold:'#493456',tip:'#ded8db',cap:'#775873',trim:'#edc689',gleam:'#ffe5a8',bead:'#dc3e52',thread:'#fff0d7'};
}
function path(g,shape,fill,line,width=1){
 const z=typeof shape==='string'?new Path2D(shape):shape;
 if(fill){g.fillStyle=fill;g.fill(z)}
 if(line){g.lineWidth=width;g.strokeStyle=line;g.stroke(z)}
}
function gradient(g,x,y,X,Y,colors){
 const k=g.createLinearGradient(x,y,X,Y);colors.forEach((v,j)=>k.addColorStop(j/(colors.length-1),v));return k;
}
// Painted as one sprung panel per side. Animate the curved leading edge
// and the forked free ends independently from the tensioned eyelet.
function wing(g,a,c,id){
 const {s,open,lift,bank,p,turn,bob}=a;
 const flutter=Math.sin(p-.82+s*.34);
 const pulse=Math.sin(p+.22*s),weight=s*bank;
 const wx=(.23+.77*open)*Math.max(lift>.5?.66:.51,1-.31*lift-.23*turn-.155*weight+.024*pulse);
 const wy=(.2+.80*open)*(1+.19*lift+.07*weight+.036*flutter);
 const sweep=(1-clamp(open))*1.24+.28*weight;
 const dx=s*3,dy=bob+4+(1-clamp(open))*13;
 g.save();g.transform(s*wx,.97*sweep*wx,0,wy,dx,dy);
 const tipX=150+7*flutter+lift*4;
 const tipY=-120+7*flutter+8*Math.cos(p-.4*s)+weight*12-lift*6;
 const top=-114+4*pulse,hook=tipY+19+2*flutter;
 const rim='M6 -9 C27 -29 28 -72 63 -96 Q85 '+top+' 115 '+(top+1)
     +' Q136 '+(top+1)+' '+tipX+' '+tipY;
 const fork=' Q148 '+hook+' 132 -90 L145 '+(-95+4*flutter)
    +' Q132 -75 107 -67 L117 -67 Q102 -54 76 -50 Q44 -48 28 -19 L8 2 Z';
 const sail=new Path2D(rim+fork);
 path(g,sail,gradient(g,64,-105,104,-46,[c.cap,c.fold,c.shadow,c.ink]),c.ink,3.3);
 g.save();g.clip(sail);
 // Silver tips, seams, and the shadow where the outer cloth rolls under.
 path(g,rim+' L158 -71 Q119 -82 108 -80 L114 -87 Q91 -75 73 -72 L91 -92 Q66 -83 52 -75 Z',
    gradient(g,103,-115,107,-78,[c.tip,'#b8b6c1',c.cap]));
 path(g,'M23 -40 Q68 -105 127 -103 Q90 -97 75 -86 L84 -87 Q52 -73 23 -40',c.fold);
 path(g,'M8 2 Q46 -66 92 -72 L82 -65 Q112 -69 133 -83 L130 -76 L154 -91 L144 -36 Z',
    gradient(g,74,-78,78,-42,[c.hem,c.fold,c.shadow]));
 path(g,'M13 -6 Q53 -56 105 -59 Q68 -50 57 -35 Z',c.ink);
 path(g,'M13 -6 Q38 -65 76 -84 L66 -73 Q104 -93 120 -94 Q87 -78 74 -63 Q46 -59 13 -6',c.shadow);
 path(g,'M19 -18 Q54 -74 102 -86 Q72 -73 57 -57',c.fold);
 path(g,'M28 -33 Q60 -67 103 -69 Q72 -65 59 -56',c.hem);
 path(g,'M55 -82 Q86 -110 131 -109 L113 -105 Q79 -101 55 -82','#f2f1ef');
 path(g,'M103 -82 Q124 -90 137 -99 L129 -90 Z',c.tip);
 path(g,'M70 -67 Q84 -81 112 -87 M42 -47 Q57 -62 77 -67',null,c.hem,.95);
 path(g,'M38 -37 Q71 -58 106 -62',null,c.trim,1.8);
 g.setLineDash([2.2,3.6]);
 path(g,'M54 -56 Q77 -72 97 -71',null,c.trim,1);g.setLineDash([]);
 if(id==='boc'){
   path(g,'M81 -62 L112 -76 L101 -68 L132 -78 L101 -59 Z','#772c47');
   path(g,'M97 -64 L123 -74',null,'#e58977',1.2);
 }
 g.restore();
 path(g,sail,null,c.ink,2.3);
 path(g,'M41 -66 Q61 -106 104 '+(top+4),null,c.trim,1.4);
 path(g,'M91 -72 L98 -78 L108 -76 L101 -68 L94 -64 Z',c.ink,c.trim,1.7);
 path(g,'M95 -71 L101 -75 L99 -69 L94 -66 Z',c.bead,c.gleam,1);
 const knot=[dx+s*wx*97,dy+sweep*.97*wx*97-70*wy];
 const pin=[dx+s*wx*67,dy+sweep*.97*wx*67-55*wy];
 g.restore();return {s,knot,pin};
}

function grip(list,id,s,rig,edge){
 const names=id==='base'?(s<0?['F_R_Hand']:['F_L_Hand']):
    (s<0?['F_L_Hand']:['F_R_Hand_a','F_R_Hand_b']);
 const parts=list.filter(x=>names.includes(x.name));
 const [l,t,r,b]=bounds(parts);
 const index=list.indexOf(parts.at(-1)),center=[mix(l,r,s<0?.31:.6),mix(t,b,.45)];
 // Locate the actual glove under the string. The transparent margins
 // of the back hand and the two-piece front hand differ by costume.
 const pixels=render(parts,rig,rig.tex,{w:64,h:64,px:32-center[0],py:32-center[1],scale:1})
    .getContext('2d').getImageData(0,0,64,64).data;
 const [x,y]=edge.knot,phi=Math.atan2(y-center[1],x-center[0]);
 const dx=Math.cos(phi),dy=Math.sin(phi);
 let best=-Infinity,h;
 for(let j=3;j<pixels.length;j+=4)if(pixels[j]>170){
    const u=(j>>2)%64-31.5,v=(j>>8)-31.5;
    const score=u*dx+v*dy-1.35*Math.abs(u*dy-v*dx);
    if(score>best){h=[center[0]+u-.8*dx,center[1]+v-.8*dy];best=score}
 }
 if(!h)throw Error('Missing glider grip '+id+'/'+s);
 return {index,h};
}
function bridle(g,c,hand,edge,t){
 const {s,knot:[x,y],pin:[px,py]}=edge,[u,v]=hand;
 const belly=3+(1-clamp(t.open))*17;
 const string=(X,Y,slack)=>{
   const q=new Path2D();q.moveTo(u,v);q.quadraticCurveTo((X+u)*.5+s*slack*.36,(Y+v)*.5+slack,X,Y);return q;
 };
 const lead=string(x,y,belly);
 const stay=string(px,py,1.22*belly);
 path(g,stay,null,'#19192ac0',2.3);path(g,stay,null,c.hem,1.1);
 path(g,lead,null,'#181324dd',3);path(g,lead,null,c.thread,1.55);
 // A tied cuff gives both reins a visible point of attachment.
 g.save();g.translate(u,v);g.rotate(Math.atan2(y-v,x-u));
 path(g,'M-6 -1 L3 -1.8 L6 0 L3 1.8 L-6 1 Z',c.hem,c.ink,1);
 path(g,'M1 -2.8 L5 -1.7 L6 .7 L3 3 L0 1 Z',c.bead,c.trim,1.25);
 g.restore();
 const cast=(1+Math.sin(t.p+s*.51))*.36+.13;
 const X=mix(u,x,cast)+.72*s*belly*cast*(1-cast),Y=mix(v,y,cast)+2*belly*cast*(1-cast);
 g.save();g.translate(X,Y);
 const k=.7+.36*Math.cos(t.p+s*.84);g.scale(k,k);
 path(g,'M0 -5 L1 -1 L4 0 L1 1 L0 5 L-1 1 L-4 0 L-1 -1 Z',c.gleam,'#ffffff',.45);g.restore();
}
function glide(set,c,i){
 if(!isGlide(c))return;
 const t=flight(c,i),{open,p,lift=0,face=1,turn=0,drop=0}=t;
 const sine=Math.sin(p),lag=Math.sin(p-.8),wind=Math.cos(p-.2);
 const bank=t.bank??.09*Math.sin(p+.52),a=clamp(open);
 const bob=drop+2.8*sine+1.2*lag+lift;
 const k=frame([mix(103,168,a)+4*wind+bank*14+7*lift,mix(91,195,a)+3*lag+bank*20+13*lift,0],
      [mix(75,10,a)-4*wind+bank*14-7*lift,mix(39,-20,a)+2*lag+bank*20-13*lift,0],
      5+3*sine-7*lift,0,0,0,-5+3*wind+14*lift,15+6*lag+10*lift,{
       air:true,stepL:-11+3*sine-3*turn,stepR:-3+4*lag-5*turn,
       kneeL:6+3*wind+4*lift,kneeR:17+3*lag+3*turn+3*lift,
       footL:15+5*sine,footR:-8+6*lag,lag:18+6*Math.sin(p-1.3)+11*lift,
       roll:4+1.9*lag+bank*9-7*lift,y:5+bob,q:.12+.04*sine
      });
 const r=perform(set,k,lift>.45?'双尾翼 · 借风':'双尾翼 · 滑翔');
 r.list=r.list.filter(z=>!/Weapon/i.test(z.name));
 const theme=colors(set.id),edges=[];
 const panel=layer('WolfMantle',[-214,-215,214,115],g=>{
   for(const s of [-1,1])edges.push(wing(g,{s,open,lift,bank,p,turn,bob},theme,set.id));
 });
 if(panel)r.list.unshift(panel);
 const lines=[];
 if(open>=.46)for(const side of edges){
   const {index,h}=grip(r.list,set.id,side.s,r.rig,side);
   const strand=layer(side.s<0?'SilverReinNear':'SilverReinFar',[-153,-146,153,85],g=>bridle(g,theme,h,side,t));
   lines.push({hand:h,knot:side.knot,side:side.s});
   r.list.splice(side.s<0&&(lift>.38||turn>.2)?r.list.findIndex(x=>x.name.endsWith('_Ear')):index,0,strand);
 }
 if(face<0)move(r.list,0,0,-1);
 return {...r,flight:{...t,lift,bank,bob,face,lines}};
}
module.exports={flight,isGlide,glide,grip};
