'use strict';
const {createCanvas}=require('@napi-rs/canvas');
const {hud,theme,path,shine,point,glow}=require('./lap-v5-sigil.cjs');
const {portrait:wolf}=require('./lap-v501-portrait.cjs');
const tau=Math.PI*2;
function shatter(g,set,t,mode){
 const id=set.id;
 const col=theme(id),hue=mode==='blue'?'#59c7ff':mode==='honey'?'#ffc654':col.edge;
 if(mode!=='blue')wolf(g,set,0,-5,1,'empty');
 if(t<.3){g.save();g.globalAlpha=1-t*3;wolf(g,set,0,-5,1+t*.25,mode);g.restore()}
 glow(g,0,-6,48,hue,Math.max(0,.95-t*1.7));
 for(let i=0;i<11;i++){
   const a=i*2.399+.4,r=(9+Math.sqrt(t)*(24+i%4*8)),x=r*Math.cos(a),y=r*Math.sin(a)*1.12-10+21*t*t;
   g.save();g.translate(x,y);g.rotate(a+t*3);g.globalAlpha=1-t*(mode==='blue'?.51:.94);
   const z=1.05-(mode==='blue'?.60:.82)*t;g.scale(z,z);
   path(g,'M-6 -3 L2 -5 L11 0 L-2 3Z',i%2?hue:col.pearl,col.ink,1);
   g.restore();
 }
}
function reserve(g,set,j){
 const id=set.id;
 const c=theme(id),active=j!==8,lit=j===5;
 const scale=[.36,.61,.84,1.08,1.04,1,1,.91,1][j];
 g.save();g.scale(scale,scale);
 for(let side of [1,-1]){
   g.save();g.scale(side,1);
   path(g,'M0 25 L-18 10 L-39 -4 L-30 -4 L-38 -17 L-24 -11 L-21 -22 L0 -8Z',c.ink,'#0d0e15',5);
   path(g,'M0 22 L-17 8 L-30 1 L-11 5 L-33 -13 L-14 -6 L-18 -17 L0 -7',null,active?c.edge:'#7d758a',2.8);
   g.restore();
 }
 if(lit||j===4)glow(g,0,-2,33,c.core,.74);
 wolf(g,set,0,-1,.73,active?'white':'empty');
 if(j===6||j===7)for(let k=0;k<8;k++){let a=k*tau/8;shine(g,47*Math.cos(a),38*Math.sin(a),j===6?8:4,c.edge)}
 g.restore();
}
function ui(set,c,i){
 const id=set.id;
 const f=c.frames[i],s=f.sprite,n=c.name,t=f.index/Math.max(1,c.totalFrames-1),j=Number(s.slice(-4)),col=theme(id);
 const blue=n.startsWith('Blue ')||n.endsWith(' B'),honey=n.startsWith('Hive')&&!blue;
 const mode=blue?'blue':honey?'honey':'white',accent=blue?'#76e7ff':honey?'#ffd968':col.edge;
 const w=190,h=218,x=w/2,y=h/2;
 const cv=createCanvas(w*3,h*3),g=cv.getContext('2d');g.scale(3,3);g.translate(x,y);g.lineJoin='round';
 if(n.startsWith('Reserve Bind'))reserve(g,set,j);
 else if(n.includes('Empty'))wolf(g,set,0,-4,1,'empty');
 else if(n.includes('Break')||(n.includes('Recover1')&&!s.includes('start')&&j<=6))shatter(g,set,t,mode);
 else if(n.includes('Recover')){
   const late=n.includes('Recover2'),p=late?.48+t*.42:.12+.36*t;
   wolf(g,set,0,-4,1,'empty');
   point(g,0,-4,11*p,accent);glow(g,0,-4,19*p,accent,.6);
   if(late){g.save();g.globalAlpha=.4+t*.35;wolf(g,set,0,-4,p,mode);g.restore()}
 }else if(n.includes('Idle')){
   const flicker=s.includes('unstable'),k=Number(s.slice(-2));
   const blink=blue?.91+.08*Math.cos(k*.72):[1,.55,.15,.38,.84][j];
   const p=blue?Math.sin(k*.61):0;
   if(blue||honey)glow(g,0,-5,39,accent,.45);
   wolf(g,set,0,-4+1.6*p,flicker?.94+.045*p:1,mode,blink,blue?Math.max(0,p)*.75:j===4?.8:0);
   if(flicker)for(let q=0;q<3;q++)point(g,Math.sin(k+q*2)*29,-8+Math.cos(k+q*2)*28,2.8,accent,.86);
 }else{
   const maxUp=n==='Health Max Up',scale=n.includes('Refill')?.45+.55*t:maxUp?.8+.2*t:.24+.76*Math.min(1,t*1.25);
   const z=scale+.1*Math.sin(t*Math.PI);
   const blank=n.endsWith('Blank');
   if(!blank)glow(g,0,-4,44,accent,.8*Math.sin(Math.PI*t));
   wolf(g,set,0,-4,z,blank?'empty':mode,.8+.2*t);
   if(!blank)for(let k=0;k<5;k++){
     const a=k*tau/5+t*1.8,r=(maxUp?52:41)*z;
     shine(g,Math.cos(a)*r*.7,Math.sin(a)*r-4,6+2*Math.sin(a),accent,Math.sin(t*Math.PI));
   }
 }
 const target=createCanvas(w,h),ctx=target.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(cv,0,0,w,h);
 const pix=ctx.getImageData(0,0,w,h).data;
 let l=w,r=0,a=h,b=0;
 for(let k=3;k<pix.length;k+=4)if(pix[k]>1){
   const u=(k>>2)%w,v=(k>>2)/w|0;l=Math.min(l,u);r=Math.max(r,u);a=Math.min(a,v);b=Math.max(b,v);
 }
 if(l<3||r>w-4||a<3||b>h-4||l>=r||a>=b)throw Error('HUD bounds '+n+' '+i);
 l=Math.min(l-2,x-1);r=Math.max(r+3,x+1);a=Math.min(a-2,y-1);b=Math.max(b+3,y+1);
 const crop=createCanvas(r-l,b-a);crop.getContext('2d').drawImage(target,-l,-a);
 return {png:crop.toBuffer('image/png'),x:x-l,y:b-y,w:r-l,h:b-a,tag:'@p'+(x-l)+'_'+(b-y)};
}
module.exports={hud,theme,path,shine,point,glow,wolf,ui};
