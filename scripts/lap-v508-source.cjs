'use strict';
// Recreate each deployed source cel, including independent air / sprint exits.
// Use the original boss stance, with no old per-frame offsets or duplicate fingers.
const base=require('./lap-v403.cjs'), v5=require('./lap-v5.cjs');
const v1=require('./lap-v501.cjs'),v2=require('./lap-v502.cjs'),v3=require('./lap-v503.cjs');
const v4=require('./lap-v504.cjs'),v6=require('./lap-v506.cjs'),v7=require('./lap-v507.cjs');
function source(set,c,i){
 if(c.library==='HUD Anim')return {};
 if(c.library==='Lost Lace Anim'){
   const v=v7.variants(set,c,i);if(v.change)return v;
 }
 const beforeGrip=v6.variants(set,c,i);
 if(beforeGrip.change)return beforeGrip;
 let x=v1.variants(set,c,i);
 if(!x.change)x=v5.variants(set,c,i);
 if(!x.normal)x={normal:base.poseFor(set,c,i)};
 for(const ver of [v4,v3,v2]){
   const a=ver.variants(set,c,i);
   if(a.change)return {...x,...a};
 }
 return x;
}
function entries({normal,air,exit}){
 const out=[];if(normal)out.push(['main',normal]);if(air)out.push(['air',air]);
 if(exit)for(const [j,a]of exit)out.push(['exit'+j,a]);
 return out;
}
module.exports={...v7,source,entries};
