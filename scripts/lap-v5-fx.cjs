'use strict';
// Cosmetics are composited into the matching cel. No particle emitters,
// extended hit flashes, added animation events, or gameplay lifetimes.
const {theme,glow,point,shine,wolf,path}=require('./lap-v5-sigil.cjs');
const {layer}=require('./lap-v402-layer.cjs');
const {bounds}=require('./lappland.cjs');
const {slots}=require('./lap-v403-motion.cjs');
const {crest}=require('./lap-v403.cjs');
const pi=Math.PI,rad=pi/180;
function ribbon(g,x,y,r,h,theta,start,arc,b,c,alpha=1){
 g.save();g.translate(x,y);g.rotate(theta);g.globalAlpha*=alpha;
 g.fillStyle=c;g.beginPath();
 for(let i=0;i<=96;i++){
   const s=(i<48?i:96-i)/48,u=start+s*arc;
   const thick=i<48?0:b*Math.sin(pi*Math.pow(s,1.35));
   g.lineTo((r-thick)*Math.cos(u),(h-thick)*Math.sin(u));
 }
 g.closePath();g.fill();g.restore();
}
function shard(g,x,y,z,a,col,opacity=1){
 g.save();g.translate(x,y);g.scale(z,z);g.rotate(a);g.globalAlpha*=opacity;
 path(g,'M-8 0L2 -3L8 0L1 2Z',col.ink,col.core,.9);
 path(g,'M-6 0L2 -3L8 0L1 -1Z',col.edge);
 g.restore();
}
// Sharp profile in negative space, dissolving into the dash slipstream.
function shade(g,id,x,y,z,alpha=1){
 const c=theme(id);
 g.save();g.translate(x,y);g.scale(z,z);g.globalAlpha*=alpha;
 const shape='M-120 7L-52 -8L-81 -11L-21 -24L-35 -51L-2 -33L9 -44L11 -27L33 -12L57 -9L46 4L19 7L33 12L12 22L-48 41L-25 22L-104 37L-65 14Z';
 const fill=g.createLinearGradient(-87,0,49,2);
 fill.addColorStop(0,c.shade+'00');fill.addColorStop(.5,c.ink+'e8');fill.addColorStop(1,c.shade+'f0');
 path(g,shape,fill);
 path(g,'M-105 4L-49 -9L-65 -11L-18 -24L-31 -47L-1 -32L8 -41L10 -26L34 -11L56 -9L47 -5L30 -8L10 -19L-8 -23L-18 -34L-11 -20L-39 -12L-29 -10Z',c.edge);
 path(g,'M34 -3L56 -9L45 4L13 7L28 12L-28 33L-4 14L-65 23L-22 7L-33 3L0 -3L-9 9Z',c.core);
 path(g,'M41 -1L21 3L-4 1L-40 13L-7 8L-21 18L9 11L-3 24L27 12L11 6L45 4Z',c.pearl);
 path(g,'M-14 -14L4 -13L20 -6L4 -7Z',c.pearl);
 shine(g,8,-10,7,c.pearl);glow(g,7,-10,15,c.edge,.74);
 g.restore();
}
function dash(g,id,s){
 const c=theme(id),air=s.n==='Air Dash',i=s.j,w=air?1:.75;
 const p=air?[.24,.94,.84,.57][i]:[.17,.61,.43,.09][i];
 g.globalAlpha=p;
 g.translate(-14,i===0?5:10);
 if(air)g.rotate(-.09);
 for(let j=0;j<4;j++){
   const x=-130+14*Math.sin(2*j+2*i),y=10+(j-2)*20+3*Math.sin(i+j);
   const length=70+31*Math.cos(j*1.5+i*2);
   g.save();g.translate(x,y);g.scale(w,1);
   path(g,'M-'+length+' 1L80 -4L53 0Z',j===1?c.core:c.edge);
   g.restore();
 }
 shade(g,id,-129-i*11,-15,w*1.08,.97);
 for(let j=0;j<7;j++){
   const t=(j*.418+i*.29)%1,x=-58-144*t,y=11+Math.cos(3+j*2.7)*54;
   shard(g,x,y,1.05-.51*t,Math.sin(j+i)*.3,c,1-t*.54);
   if(j%3===0)shine(g,x+12,y-4,6.5*(1-t*.5),c.pearl);
 }
}
function leap(g,id,j,front){
 const c=theme(id),t=(j-1)/9,k=Math.max(0,Math.sin(t*pi))**.7;
 if(t<=0||t>=1)return;
 g.globalAlpha=k;
 const x=0,y=39+36*t,q=-.24+t*.3;
 if(!front){
   for(const side of [-1,1]){
     g.save();g.translate(x,y);g.scale(side,1);g.rotate(-.86+t*.86);
     g.scale(.54+t*.68,.66+.34*k);
     path(g,'M11 23Q65 8 146 -54L124 -12L91 4L109 1L79 22L53 27L62 32L14 33Z',c.ink+'cc');
     path(g,'M11 23Q65 8 146 -54L112 -16L115 -28Q75 5 11 23Z',c.edge);
     path(g,'M23 27L115 -15L82 10L100 5L59 22L77 10Z',c.core);
     path(g,'M13 30L69 22L46 30L56 26Z',c.pearl);
     shine(g,127,-33,8,c.pearl);
     for(let i=0;i<5;i++){
       let a=i*.63+j*.25;
       shard(g,70+21*i+6*Math.sin(a),-29-i*4+16*Math.cos(a)+29*t,1+.21*Math.cos(a),-.6+i*.08,c,.95);
     }
     g.restore();
   }
   glow(g,0,y+20,54,c.core,.6);
   ribbon(g,x,y,128,26,q,pi+.04,3.12,4,c.core,.85);
 }else{
   ribbon(g,x,y,128,26,q,.04,3.12,4,c.edge,.96);
   ribbon(g,x,y,131,30,q,.26,2.28,1.8,c.pearl);
   shine(g,0,y+25,8+6*k,c.pearl);point(g,0,y+25,4,c.core);
   for(let i=0;i<5;i++){
     let a=t*2+i*1.25;
     shine(g,Math.cos(a)*117,Math.sin(a)*73+23,i%2?4:7,c.edge);
   }
 }
}
function mend(g,id,s){
 const c=theme(id),p=s.j/Math.max(1,s.count-1);
 g.globalAlpha=.94-.56*p;
 for(let side of [-1,1]){
   const r=58+p*32;
   ribbon(g,0,0,r,r,-1.1,side*pi/2,2.7,4,c.edge);
   ribbon(g,0,0,r+6,r+6,-.94,side*pi/2,1.7,2.4,c.core);
   for(let i=0;i<4;i++){
     const a=i*1.5+p*.5;
     shine(g,side*(r+13)*Math.cos(a),side*(r+13)*Math.sin(a),i===2?10:6,c.pearl);
   }
 }
}
function strike(g,id,a,s){
 const c=theme(id),k=a.hands,n=s.n,lib=crest(s.c),charged=/Charged|Dash Attack/.test(n);
 const up=n==='UpSlash'||n==='Dash Upper',down=/Down/.test(n),alt=n.includes('Alt');
 if(!k||k.extra==='lash'||k.extra==='lashDown'||k.extra==='bore'||s.count<2)return;
 const peak=up?(lib==='Scythe'?.78:.51):down?.52:lib==='Dagger'?.29:lib==='Whip'?.48:lib==='Scythe'?.61:.39;
 let power=Math.max(0,1-Math.abs(s.u-peak)/(charged?.4:Math.max(.31,1.47/(s.count-1))));
 if(down&&s.c.wrap===1&&s.i>=s.c.loop)power=.33+.1*Math.cos(s.j*pi);
 if(!down&&!s.j||power<.09)return;
 const right=!alt&&!up;
 const options=[];
 // Measure reach from the actual transformed hand to the blade edge, so a
 // foreshortened arm or a reversed facing cannot leave a floating highlight.
 for(const near of [true,false]){
   const hand=near===(id==='base')?'R':'L';
   const piece=id==='base'?(near?'B':'A'):(near?'a':'b');
   const blade=a.list.find(o=>o.name==='F_Weapon_'+piece);
   const parts=a.list.filter(o=>o.name.startsWith('F_'+hand+'_Hand'));
   if(!parts.length||!blade)continue;
   const [l,t,r,b]=bounds(parts),x=(l+r)/2,y=(t+b)/2,sign=k.face||1;
   let th=((near?k.near:k.far)[2]+(k.roll||0))*rad;
   if(sign===-1)th=pi-th;
   let dist=0;
   for(let m=0;m<blade.xy.length;m+=2)dist=Math.max(dist,(blade.xy[m]-x)*Math.cos(th)+(blade.xy[m+1]-y)*Math.sin(th));
   const d=dist-(id==='base'?7:13);
   if(d<55||d>183)continue;
   const dx=x+d*Math.cos(th),dy=y+d*Math.sin(th);
   const score=(up?-dy:down?dy:dx*sign)+(near===right?8:0);
   if(score<68)continue;
   options.push({score,x,y,th,d,sign});
 }
 if(!options.length)return;
 const {x,y,th,d,sign}=options.sort((a,b)=>b.score-a.score)[0];
 const dir=(up||alt?-1:1)*sign;
 g.save();g.translate(x,y);g.rotate(th);g.scale(1,dir);
 g.globalAlpha=Math.sqrt(power);
 const sweep=charged?1.28:down?.68:.98;
 const strength=charged?1.5:1;
 ribbon(g,0,0,d+4,d,0,-sweep,.14+sweep,13*strength,c.shade,.61);
 ribbon(g,0,0,d+3,d-1,0,-sweep*.98,.11+sweep,6*strength,c.edge,.88);
 ribbon(g,0,0,d+2,d-2,0,-sweep*.87,.11+sweep*.87,2.6,c.pearl);
 ribbon(g,0,0,d-14,d-13,0,-sweep*.65,sweep*.76,2.6,c.core);
 for(let j=0;j<4;j++){
   const ang=-sweep*(.18+.21*j),rr=d+9+(j%2)*5;
   shard(g,Math.cos(ang)*rr,Math.sin(ang)*rr,.82-.08*j,ang-.9,c,.93);
 }
 glow(g,d-6,0,20,c.edge,.63);shine(g,d-6,0,10*strength,c.pearl);
 g.restore();
}
const emits=/^(Slash|SlashAlt|UpSlash|Slash_Charged|Dash Attack|Dash Upper|DownSpike|DownSpike Charged|DownSlash|DownSlashAlt|Downstab|v3 Down Slash|Double Jump|Air Dash|Dash|(?:Reserve )?BindBurst (Ground|Air))$/;
function fx(set,c,i,a){
 const s=slots(c,i),n=c.name,id=set.id;
 if(!emits.test(n))return a;
 const list=a.list.slice();
 function paint(where,rect,fn,scale=1){
   const cell=layer('V5_'+where+'_'+n,rect,fn,scale);
   if(cell)where==='front'?list.push(cell):list.unshift(cell);
 }
 if(n==='Double Jump'&&s.j>1&&s.j<10){
   for(let front of [false,true])paint(front?'front':'back',[-240,-180,240,180],g=>leap(g,id,s.j,front),front?2:1);
 }else if(n==='Dash'||n==='Air Dash'){
   paint('back',[-335,-154,121,167],g=>dash(g,id,s),2);
 }else if(n.includes('BindBurst')){
   paint('front',[-152,-153,153,153],g=>mend(g,id,s),2);
 }else if(n!=='Double Jump'){
   paint('back',[-297,-302,297,302],g=>strike(g,id,a,s));
 }
 return {...a,list};
}
module.exports={fx,emits,shade,ribbon};
