'use strict';
// Keep the current player's ordinary actions on the battle rig. A second
// actor, cutscene, mask or unsupported attachment must retain its sprite.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const kind=c=>c.library||'Knight';
const bare=c=>kind(c)==='Hornet Cloakless Anim';
const key=c=>kind(c)+'|'+c.name;
function extend(v,set,body,existing) {
 const covered=new Set(existing.map(e=>key(e.c)));
 const busy=new Set(existing.filter(e=>!bare(e.c)).map(e=>e.c.name));
 const added=[];
 for(const c of v.data.clips){
   if(kind(c)!=='Knight'&&!bare(c)||covered.has(key(c))||(!bare(c)&&busy.has(c.name)))continue;
   // A synthetic collection does not reliably expose its original name.
   // Leave a shared cloakless address to the existing pack on ambiguity.
   if(bare(c)&&v.data.clips.some(d=>!bare(d)&&d.name===c.name&&d.frames.length===c.frames.length&&
      d.frames.some((f,i)=>(f.sprite||f.id)===(c.frames[i].sprite||c.frames[i].id))))continue;
   // These can run while the hero renderer is under a camera/FSM's control.
   if(/Death|Respawn|^Surface|^Swim|^Collect|^Exit|^Ring |^Challenge|ChallengeTalk|ToChallenge|^TurnToFG|Crest Shrine|^Silk Boss|^Roar Lock|Grab Escape|^Bind First|^Bind Cursed/.test(c.name))continue;
   if(!c.frames.length||c.frames.some((f,i)=>(f.index??i)!==i||!(f.sprite||f.id)))continue;
   const solved=[];
   for(const [i] of c.frames.entries()){
     const a=v.variants(set,c,i);
     if(!a.normal||a.normal.rig?.id!=='base_front'||a.air||a.exit?.size||
        a.normal.list.some(p=>p.texture||p.clip)||!a.normal.list.some(p=>p.name==='F_Head'))break;
     solved.push(a);
   }
   if(solved.length!==c.frames.length)continue;
   const entry=body(c,solved);
   added.push(entry);covered.add(key(c));if(!bare(c))busy.add(c.name);
 }
 assert(added.length>100,'Expected extended gameplay and cloakless tracks');
 return added;
}
function plan(v,all,added,dest){
 const routes=new Map(),migrate=new Set(),protectedKeys=new Set();
 for(const {c,slots} of all){
    const id=key(c);
    if(!routes.has(id))routes.set(id,new Set());
    const keys=routes.get(id);
    for(const s of slots)if(!s.name.startsWith('@'))keys.add(s.name.toLowerCase());
 }
 const ambiguous=new Map();
 for(const c of v.data.clips)for(const [i,f] of c.frames.entries()){
    const k=v.spriteKey(c,f),name=((f.sprite||f.id)+'#'+c.name).toLowerCase();
    const hit=routes.get(key(c))?.has(name);
    // Keep transition anchors: room handoffs can disable the playable actor
    // and continue displaying its idle/landing sprite through a camera cut.
    const anchor=/^(Idle|Walk|Run|Land|Fall|Airborne|Idle Windy|Idle Rest|Stun|LookDown|LookUp)$/.test(c.name);
    if(!hit||anchor||(!bare(c)&&kind(c)!=='Knight'&&!kind(c).startsWith('Hornet CrestWeapon ')))protectedKeys.add(k);
    else migrate.add(k);
    if(hit&&bare(c)){
       const a=[c.name,c.frames.length,i,name].join('|');ambiguous.set(a,k);
    }
 }
 for(const c of v.data.clips)if(!bare(c))for(const [i,f] of c.frames.entries()){
    const id=[c.name,c.frames.length,i,((f.sprite||f.id)+'#'+c.name).toLowerCase()].join('|');
    assert(!ambiguous.has(id),'Cloakless collision: '+id);
 }
 const leave=[...v.first.keys()].filter(k=>!migrate.has(k)||protectedKeys.has(k)).sort();
 const omit=[...migrate].filter(k=>!protectedKeys.has(k)&&v.first.has(k)).sort();
 assert.equal(leave.length+omit.length,v.first.size);
 assert(omit.length>1750,'Missed active slots '+omit.length);
 fs.writeFileSync(path.join(dest,'../single.json'),JSON.stringify({leave,omit,extended:added.map(t=>[kind(t.c),t.c.name,t.slots.length])},null,2));
 return {extended:added.length,extraSlots:added.reduce((a,b)=>a+b.slots.length,0),remaining:leave.length,native:omit.length};
}
module.exports={extend,plan};
