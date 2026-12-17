'use strict';
// All poses are authored for the user's two Spine rigs. The game still
// owns the clip clock, position, input, effects, events and collisions.
const {frame:F,blend,stage,body,wrap}=require('./lap-v4-pose.cjs');
const {air}=require('./lap-v4-strikes.cjs');
const {pose,bounds}=require('./lappland.cjs');
const {move}=require('./lap-v402-layer.cjs');
const {crest}=require('./lap-v402.cjs');
const names={Scythe:'收割者',Dagger:'漫游者','Drill Lance':'建筑师',Warrior:'野兽',Shaman:'萨满',Whip:'女巫',Seafarer:'Seafarer',Knight:'猎人'};
const P=(k,o)=>({...k,...o});
const leap=(k,roll,kneeL,kneeR,opt={})=>air(k,{roll,kneeL,kneeR,...opt});
const rest=F([110,93,19],[99,77,12],3,5,1,3,1,4,{lag:9});
const gather=F([96,65,16],[80,43,-6],6,9,1,6,0,9,{depthNear:.8,depthFar:.95,lag:15});
const cross=F([85,26,-19],[79,28,14],-2,10,-3,7,2,0,{depthNear:.86,depthFar:.84,lag:7});
const sweep=F([53,23,11],[97,60,-9],15,16,9,10,2,18,{lag:24,depthFar:.8});
const thrust=F([42,3,-5],[105,73,11],12,11,12,8,1,21,{reachR:5,depthFar:.79,lag:12});
const counter=F([105,77,13],[26,-3,-8],11,12,10,9,0,20,{reachL:5,depthNear:.74,lag:13});
const arc=F([97,72,14],[44,-6,-44],-4,8,3,8,9,10,{lag:16,depthNear:.84});
const up=F([104,77,14],[13,-27,-84],-10,5,3,8,19,14,{lag:12,depthNear:.8,reachL:5});
const over=F([106,77,16],[71,25,-19],-2,6,2,5,5,4,{lag:14});
const jump=leap(F([106,85,23],[96,69,12],5,0,0,0,-5,12,{lag:15}),0,16,21);
const tuck=leap(F([86,47,24],[75,49,-4],12,0,0,0,-9,15,{lag:21,depthNear:.8,depthFar:.8}),5,27,33);
const dive=leap(F([68,65,73],[52,41,59],10,0,0,0,-12,19,{lag:16}),13,18,26);
const recoil=leap(F([84,66,47],[71,42,20],11,0,0,0,-11,15,{lag:24}),9,24,31);
// One key per unique address. In long combos repeated samples are
// played in their original order by tk2d, never evenly redistributed.
function slots(c,i){
 const names=Object.keys(c.sprites),count=names.length,j=names.indexOf(c.frames[i].id);
 if(j<0)throw Error('Unknown frame '+c.name+' '+i);
 function row(...keys){
   if(keys.length!==count)throw Error(c.library+' / '+c.name+' got '+keys.length+' keys, expected '+count);
   if(!keys[j])throw Error('No motion at '+c.name+'/'+j);
   return keys[j];
 }
 return {c,n:c.name,count,i,j,u:j/Math.max(1,count-1),row};
}
function play(set,c,k,group){
 if(!k)throw Error('Missing '+group+' / '+c.name);
 const rig=set.front;
 const title=names[group]+' · '+c.name;
 // Offsets are additive, in the rig's local space. Solve both arms
 // in world coordinates only after shoulder travel, hip IK and lead.
 const sk=pose(rig,'Idle',k.q??.052,z=>{
   body(z,k);
   const bone=t=>z.findBone('F_'+t);
   for(const [s,sign] of [['L',1],['R',-1]]){
     const arm=bone(s+'_Arm');
     arm.y-=k['reach'+s]||0;
     arm.x+=k['raise'+s]||0;
     const ear=bone(s+'_Ear');
     if(ear)ear.rotation+=sign*(k.ears||0);
   }
   bone('Tail').rotation+=k.tail||0;
   for(const s of ['B_Hair','Hair_h','L_Coat','R_Coat']){
     const part=bone(s);
     if(part)part.rotation+=k.gust||0;
   }
 });
 const a=stage(sk,set,k,title);
 if(k.center){
   // Rolling figures turn around a compact body, independent of
   // blade length, hair tips, and the active outfit.
   const core=a.list.filter(p=>/^F_(Head|Hip|Waist|Chest|[LR]_(Leg|Calf|Foot))/.test(p.name));
   const [l,t,r,b]=bounds(core);
   move(a.list,k.center[0]-(l+r)/2,k.center[1]-(t+b)/2);
 }
 return {...a,hands:k,group,extra:k.extra};
}
module.exports={F,P,blend,air,leap,rest,gather,cross,sweep,thrust,counter,arc,up,over,jump,tuck,dive,recoil,slots,play,names,crest,wrap};
