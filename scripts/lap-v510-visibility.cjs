'use strict';
const assert=require('node:assert/strict');
const {render}=require('./render.cjs');
const {fit}=require('./lap-v509-grip.cjs');
// Composite the real alpha of *later* layers over the knuckles. Contact
// with the hilt alone does not detect a thigh or guard hiding the hand.
function visibility(a,id,points,side='far'){
 const near=side==='near',slot=fit[id][near?1:0],list=a.list;
 const j=list.findIndex(t=>near?(t.name===slot.palm||(id==='base'&&t.name==='F_R_Hand_B')):t.name==='Grip_Far');
 assert(j>=0,a.info+' '+side);
 const [x,y]=points[near?'n':'f'].p;
 const g={w:38,h:38,px:19-x,py:19-y,mirror:1,scale:1};
 const mask=parts=>render(parts,a.rig,a.rig.tex,g).getContext('2d').getImageData(0,0,38,38).data;
 const own=mask([list[j]]),later=list.slice(j+1),all=mask(later);
 const opposite=near?null:mask(later.filter(p=>p.name===fit[id][1].weapon||p.name===fit[id][1].palm||p.name==='F_R_Hand_B'));
 let total=0,shown=0,cross=0;
 for(let i=3;i<own.length;i+=4){
   total+=own[i];shown+=own[i]*(1-all[i]/255);if(opposite)cross+=own[i]*opposite[i]/255;
 }
 assert(total>30*255);
 return {visible:shown/total,cross:cross/total};
}
module.exports={visibility};
