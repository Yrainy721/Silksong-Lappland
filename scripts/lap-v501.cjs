'use strict';
const old=require('./lap-v5.cjs');
const {first,data,spriteKey,crest,runtimeKey}=old;
const {geometry}=require('./render.cjs');
const {landing,touchdown,sprint,upper,coast,reap,phases,easeOut}=require('./lap-v501-motion.cjs');
const {fx}=require('./lap-v5-fx.cjs');
const {project}=require('./lap-v5-flight.cjs');
const {ui}=require('./lap-v501-hud.cjs');
// Decorative ink only. Never desaturate wardrobe, eyes, blades, the lyre,
// interactables or status colours (blue / honey health).
function light(p){return /^(?:V5_|Motion_|Crest_echo$)/.test(p.name)}
function silver(p){
 const pix=p.texture.pixels.slice();
 for(let j=0;j<pix.length;j+=4){
   if(pix[j+3]<1)continue;
   const v=(pix[j]*.25+pix[j+1]*.56+pix[j+2]*.19)/255;
   const tone=Math.round(255*(v<.23?v*.94:Math.min(1,v*1.05+.025)));
   pix[j]=pix[j+1]=pix[j+2]=tone;
 }
 return {...p,texture:{...p.texture,pixels:pix}};
}
function neutral(a){
 if(!a)return;
 const list=[];
 for(const part of a.list){
   if(!light(part)){list.push(part);continue}
   // Do not draw an additional sword arc over the game's own white flash.
   // Dash echoes, double jump, bind stars and authored crest accents remain.
   if(part.name.startsWith('V5_back_')&&!/^V5_back_(?:Air Dash|Dash|Double Jump)$/.test(part.name))continue;
   list.push(silver(part));
 }
 return {...a,list};
}
function legacy(c){
 if(c.guard)return true;
 switch(crest(c)){
  case 'Shaman':return /^(BindCharge Ground( Land)?|BindCharge Heal Burst)$/.test(c.name);
  case 'Whip':return c.name==='Sprint Followup';
  case 'Warrior':return /^(SpinBall (Grind |Rebound )?Rage|Rage Bind (Burst( Quick| Long)?|(Long |Quick )?Grounded))$/.test(c.name);
  default:return c.name==='Crest Shrine Powerup Loop';
 }
}
const groupOf=c=>old.groupOf(c)||(landing(c)?'landing':undefined)||(legacy(c)?c.guard?'echo':'accent':undefined);
function updates(c,i){return c.hud?'portrait':sprint(c)?'sprint':upper(c)&&i<5?'rear':phases(c,i).length?'return':undefined}
function variants(set,clip,index){
 const [c,i]=first.get(spriteKey(clip,clip.frames[index])),group=groupOf(c);
 if(!group)return {};
 if(group==='hud')return {group,raw:ui(set,c,i),change:'portrait'};
 let normal,air;
 if(landing(c)){
   normal=touchdown(set,c,i);
   if(set.id!=='base'||i>1)return {group,normal};
 }else if(sprint(c))normal=fx(set,c,i,project(set,coast(c,i),c.name));
 else if(upper(c)&&i<5)({normal,air}=reap(set,c,i));
 else if(!old.groupOf(c))normal=old.poseFor(set,c,i);
 else ({normal,air}=old.variants(set,c,i));
 const sourceFX=[...normal.list,...(air?.list||[])].filter(light).map(p=>p.name);
 const change=(landing(c)?'landing':updates(c,i))||(sourceFX.length?'white':undefined);
 if(!change)return {group,normal,air};
 normal=neutral(normal);air=neutral(air);
 const exit=new Map();
 for(const p of phases(c,i))exit.set(p,project(set,easeOut(c,i,p),'Sprint to '+c.name));
 const actions=[normal,...exit.values()];if(air)actions.push(air);
 const box=geometry(actions.flatMap(a=>a.list),{box:[-1,-1,1,1]},-1);
 for(const a of actions)a.geometry=box;
 return {group,normal,air,exit,change,sourceFX};
}
const extraKey=(k,phase)=>'~'+phase+':'+k;
const runtimeCell=k=>k[0]==='~'?k.slice(0,3)+runtimeKey(...first.get(k.slice(3))):runtimeKey(...first.get(k));
const allReturns=new Map();
for(const [k,[c,i]]of first)for(const p of phases(c,i))allReturns.set(extraKey(k,p),[k,p]);
module.exports={...old,groupOf,updates,light,silver,neutral,variants,extraKey,runtimeCell,allReturns,phases};
