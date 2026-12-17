'use strict';
const {frame,perform}=require('./lap-v4-pose.cjs');
const {move}=require('./lap-v402-layer.cjs');
// The main tk2d renderer switches off during the Cross Slash state.
// The standard and electrified prefabs use a Unity SpriteRenderer with
// a full-size, centred 1637 x 319 canvas at 64 PPU. Its artwork faces
// right in the texture (opposite the exported Knight collection).
const canvas={w:1637,h:319,px:818.5,py:159.5,mirror:1};
const keys=['0000','0006'].map(s=>'Hornet_parry_stab_cross_slash'+s);
function crossSlash(set,key=keys[0]){
 if(!keys.includes(key))throw Error('Unknown Cross Slash frame '+key);
 const follow=key===keys[1];
 const k=frame(follow?[61,5,-4]:[47,-17,-18],follow?[24,-8,-32]:[11,-23,-55],
   follow?24:30,0,1,1,follow?12:18,29,{
     air:true,stepL:28,stepR:-20,kneeL:follow?32:50,kneeR:8,footR:-18,roll:follow?17:30,
     y:follow?14:7,lag:27,depthFar:.97,depthNear:.9
   });
 const a=perform(set,k,'十字绣 · 交叉斩');
 move(a.list,follow?-31:34,0);
 return {...a,key,kind:'cross',geometry:canvas};
}
module.exports={keys,crossSlash,canvas};
