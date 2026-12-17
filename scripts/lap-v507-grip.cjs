'use strict';
const {move}=require('./lap-v402-layer.cjs');
const {bounds}=require('./lappland.cjs');
function correct(set,c,i,a){
 if(c.library!=='Knight'||!['TurnToChallengeStrong','Challenge Strong','ChallengeStrongToIdle'].includes(c.name))return a;
 const t=c.name==='ChallengeStrongToIdle'?[1,.61,.15,0][i]:[0,.48,.88][i]??1;
 if(!t)return a;
 const list=a.list,alt=set.id==='boc';
 const far=list.find(x=>x.name===(alt?'F_Weapon_b':'F_Weapon_A'));
 const near=list.find(x=>x.name===(alt?'F_Weapon_a':'F_Weapon_B'));
 const hand=list.find(x=>x.name===(alt?'F_L_Hand':'F_R_Hand'));
 move([far],-1*t,(alt?-3.5:-6)*t);
 move([near],0,(alt?4:4.5)*t);
 list.splice(list.indexOf(near),1);
 list.splice(list.findIndex(p=>p===hand)+1,0,near);
 // The near hand is a single mesh. Keep the curled knuckles in front,
 // expose the hilt between the heel of the glove and the guard.
 const [l,y,r,b]=bounds([hand]),x=(l+r)/2+(alt?-1:0),cy=(y+b)/2;
 const finger=list.find(p=>p.name===(alt?'F_R_Hand_a':'F_L_Finger'));
 const [a1,b1,a2,b2]=bounds([finger]);
 const xy=finger.xy.slice();
 for(let j=0;j<xy.length;j+=2){
   xy[j]=x+.5-(xy[j]-(a1+a2)/2)*.88;
   xy[j+1]=cy+3+(xy[j+1]-(b1+b2)/2)*.88;
 }
 list.splice(list.indexOf(near)+1,0,{...finger,xy,name:'Grip'});
 return a;
}
module.exports={correct};
