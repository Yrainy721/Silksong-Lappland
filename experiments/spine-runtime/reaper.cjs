'use strict';
// Only the Reaper uses the visible slash clock to guide its active blade.
// Body animation stays on the original player animator across all crests.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const from=require('node:module').createRequire(path.join(process.env.SILKSONG_MOTION_ROOT,'package.json'));
const {fit,lerp}=from('./scripts/lap-v509-grip.cjs');
const library='Hornet CrestWeapon Scythe Anim';
const bindings={
 SlashAlt:[1,'NormalSlashObject',0],Slash:[2,'AlternateSlashObject',1],
 UpSlash:[3,'UpSlashObject',0],'Wall Slash':[6,'WallSlashObject',1],
 DownSpike:[4,'DownSlashObject',1],'v3 Down Slash':[13,'DownNew',1],
 'Dash Attack':[7,'DashStab',0],'Dash Upper':[17,'DashUpper',0],
 Slash_Charged:[9,'ChargeSlash',0]
};
// Character space in 1/64 world units, positive Y down. Each control
// point is [effect cell, x, y, reach influence]. The first two normal
// cells are clear. The bright trace starts at cell 2, not body slot 2.
const high=[
 [2,-51,-108],[2.35,16,-103],[2.7,83,-85],[3,137,-60],
 [3.4,180,-26],[3.76,204,1],[4,216,15],[4.5,226,33],[4.88,230,43],[5,230,43]
];
const paths={
 SlashAlt:[[0,125,-47,0],[.62,59,-105,.25],[1.2,-26,-107,.68],...high,
   [6,180,46,.45],[7.2,141,33,.07],[8.4,141,33,0]],
 Slash:[[0,105,31,0],[1,53,65,.28],[2,46,70],[2.5,93,62],[3,145,44],
   [3.5,183,28],[4,208,11],[4.6,230,-14],[4.9,234,-21],[5,234,-21],
   [6,184,-6,.58],[7.2,142,31,.08],[8.4,142,31,0]],
 UpSlash:[[0,-103,16,.12],[1,-108,6,.48],
   ...high.map(([t,x,y])=>[t,1.28+y,-11.52-.92*(x-25.6)]),
   [5.5,103,-152,.52],[6,133,-82,.16],[7,139,-7,0],[8,139,-7,0]],
 'Wall Slash':[[0,-124,43,0],[1,-87,-53,.28],
   ...high.map(([t,x,y])=>[t,-13.44-x,y]),
   [6,-156,29,.35],[7,-156,29,0]],
 'v3 Down Slash':[[0,147,-6],[.5,151,75],[1,112,134],[1.5,62,169],[2,7,189],
   [2.55,-81,163],[3,-133,121],[3.5,-162,68],[3.94,-165,2],[4,-165,-5],
   [4.45,-132,79,.56],[5,-49,145,.25],[5.5,47,149,.1],[6,111,109,0],[7,139,42,0],[8,139,42,0]],
 DownSpike:[[0,69,-104],[.52,128,-40],[1,141,59],[1.4,100,119],[1.78,55,163],
   [2,16,179],[2.51,-49,163],[2.94,-96,96],[3,-98,86],[4,13,131,.54],
   [5,91,96,.1],[6,128,40,0],[7,128,40,0]],
 'Dash Upper':[[0,44,108],[.46,89,81],[1,119,41],[1.5,151,16],[2,177,-23],
   [2.5,191,-68],[3,185,-110],[3.55,174,-157],[3.96,155,-200],[4,155,-200],
   [5,107,-148,.45],[6,101,-88,.08]],
 'Dash Attack':[[0,231,43],[.5,254,58],[1,259,64],[1.5,258,65],[2,251,68],
   [2.4,244,68],[3,236,60],[3.6,190,54,.76],[4,156,49,.38],[4.8,133,39,.15]],
 Slash_Charged:[[-6.667,113,-54,0],[-5,56,-119,0],[-3.333,-61,-114,0],[-1.667,-128,-54,0],
   [0,-194,-32],[.35,-164,-106],[.7,-90,-171],[1,13,-198],[1.4,111,-183],
   [1.8,183,-135],[2,213,-93],[2.45,248,-39],[2.91,257,20],[3.2,259,53],
   [3.6,251,71],[4,238,81],[4.5,233,80],[4.95,225,75],[5,224,75],
   [6.6667,147,65,0],[8.3333,128,29,0],[10,128,29,0]]
};

// Each slash keeps the same active wrist from wind-up to recovery.
// Forearm angles are in player space, before waist roll is applied.
const elbows={
 SlashAlt:[[60,-25],[-16,-27],[24,-18],[10,-6],[16,-4],[43,6],[60,20]],
 Slash:[[88,77],[82,63],[70,44],[51,19],[30,-3],[42,14],[75,42]],
 UpSlash:[[23,-30],[20,-32],[15,-37],[-29,-46],[-45,-47],[-16,-38],[20,-19],[54,6]],
 'Wall Slash':[[48,6],[37,-4],[27,-12],[29,-14],[44,9],[56,17],[62,20]],
 DownSpike:[[29,-11],[52,16],[77,72],[106,105],[88,79],[61,32],[63,46]],
 'v3 Down Slash':[[28,-10],[55,25],[81,63],[106,100],[115,123],[99,78],[65,31],[73,42]],
 'Dash Attack':[[17,-8],[23,1],[44,14],[63,52]],
 'Dash Upper':[[55,31],[45,19],[22,-8],[10,-23],[4,-32],[18,-24]],
 Slash_Charged:[[53,9],[34,-16],[13,-32],[14,-15],[19,-11],[18,-16],[17,-8],[32,7],[54,22],[66,28]]
};
function passive(name,i){
 if(name==='Wall Slash')return;
 if(name==='Slash'){
   const v=[[26,-14],[22,-18],[14,-25],[8,-25],[1,-34],[20,-14],[29,-8]][i];
   return [...v,-32,.75];
 }
 if(name==='DownSpike'||name==='v3 Down Slash'){
   const free=name==='v3 Down Slash'&&i===0?[59,40]:i===1?[51,14]:[48,30];
   return [...free,-21,.79];
 }
 if(name==='Dash Upper')return [112,96,16,.78];
 if(name==='SlashAlt')return [106,84,13,.77];
 if(name==='Slash_Charged')return [113,91,11,.79];
 return [111,87,14,.82];
}
function order(pose){
 const list=pose.list;
 const back=list.filter(p=>/^F_L_(Leg|Calf|Foot)$/.test(p.name)||['F_Tail','F_B_Coat','F_Coat_g'].includes(p.name));
 for(const p of back)list.splice(list.indexOf(p),1);
 const palm=list.findIndex(p=>p.name===fit.base[0].palm);
 assert(palm>=0);
 list.splice(palm,0,...back);
}
function at(points,t){
 let j=1;
 while(j<points.length-1&&points[j][0]<t)j++;
 const a=points[j-1],b=points[j],u=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])));
 return [1,2,3].map(k=>(a[k]??1)*(1-u)+(b[k]??1)*u);
}
function form(c,profiles){
 const match=bindings[c.name];
 if(!match)return {route:0,ref:'',profile:{pos:[0,0],scale:[1,1]},ratio:[0,0]};
 const [route,ref,side]=match,profile=profiles[ref];
 const rate=route===9?profile.clock.fps:profile.fps;
 const start=route===9?4:0;
 const ratio=Array.isArray(profile.long)?profile.long.map((x,j)=>x/profile.scale[j]):[0,0];
 const effect=route===9?profile.clock.clip:profile.effect;
 const knots=paths[c.name].map(([tick,x,y,w=1])=>[tick,x,y,w]);
 assert(rate>0&&effect&&knots.length>2);
 assert.equal(elbows[c.name].length,c.frames.length,c.name);
 return {route,ref,profile,side,ratio,guide:{rate,start,effect,knots}};
}
function makeReaper(set,v,frame,dest,solve,dry){
 const profiles=JSON.parse(fs.readFileSync(path.join(dest,'..','ranges.json'),'utf8')).Reaper;
 const trace=[],tracks=[];
 const clips=v.data.clips.filter(c=>c.library===library||((c.library||'Knight')==='Knight'&&c.name==='Wall Slash'));
 assert.equal(clips.length,18);
 for(const c of clips){
   const def=form(c,profiles),{route,ref,profile,side,guide}=def;
   const slots=c.frames.map((f,i)=>{
     const variants=v.variants(set,c,i),keys=new Map();
     for(const [phase,body] of [[-1,variants.normal],[3,variants.air]]){
       if(!body)continue;
       const tag=['Reaper',c.name,i,phase===3?'air':'main'].join('/');
       let pose=body;
       if(route){
         const tick=(i-guide.start)*guide.rate/c.fps;
         const key=[...at(guide.knots,tick),...elbows[c.name][i]];
         try{
           pose=solve(set,c,i,body,side,key,profile,tag,trace,passive(c.name,i),!side||c.name.includes('Down')?order:null);
         }catch(e){
           if(!dry)throw Error(tag+' '+e.stack);
           dry(tag,e);continue;
         }
       }
       keys.set(phase,frame(pose));
     }
     return {name:(f.sprite||f.id)+'#'+c.name,keys};
   });
   tracks.push({id:12,c,slots,...def,charge:[0,0]});
 }
 if(dry)return trace;
 fs.writeFileSync(path.join(dest,'..','reaper.json'),JSON.stringify(trace,null,1));
 return tracks;
}

// Locate a material point in the split source mesh. Store three indices
// and barycentric weights. The runtime follows the animated hilt and the
// test probe independently measures the actual skinned tip on the mesh.
function anchor(mesh,base,[u,v]){
 let best=Infinity,answer;
 const {verts,p}=mesh;
 for(let j=0;j<p.tri.length;j+=3){
   const tri=p.tri.slice(j,j+3),[a,b,c]=tri.map(i=>verts[i]);
   const det=(b.v-c.v)*(a.u-c.u)+(c.u-b.u)*(a.v-c.v);
   if(Math.abs(det)<1e-7)continue;
   const x=((b.v-c.v)*(u-c.u)+(c.u-b.u)*(v-c.v))/det;
   const y=((c.v-a.v)*(u-c.u)+(a.u-c.u)*(v-c.v))/det;
   const z=1-x-y,miss=Math.max(0,-x,-y,-z);
   if(miss<best){
     best=miss;answer=tri.map((i,k)=>[base+i,[x,y,z][k]]);
   }
 }
 assert(answer&&best<.03,'Missing material point '+p.name);
 return answer;
}
function emitGuide(def,{str,byte,float}){
 const {guide:g,c}=def;
 str(g.effect);float(g.rate/c.fps);float(g.start);byte(g.knots.length);
 for(const k of g.knots)k.forEach(float);
}
function emitSword(a,b,side,{word,float}){
 const spec=fit.base[side],primary=spec.weapon,blade=a.reach.part;
 assert(blade===primary||blade===primary+'_back');
 const parts=new Map();
 let n=0;
 for(const [name,part]of a.parts){
   if(name===primary||name===blade)parts.set(name,{part,base:n});
   n+=part.verts.length;
 }
 function attach(name,pos){
   const {part,base}=parts.get(name);
   for(const [i,w]of anchor(part,base,pos)){word(i);float(w)}
 }
 attach(primary,lerp(spec.end,spec.guard,spec.reach));
 attach(blade,spec.tip);
 const list=[];
 // Take out rotation and the variable length of the cutting edge. Keep
 // the handle around the palm and preserve thickness through a fast arc.
 function bind(key,x,y,slide){
   const [ox,oy]=key.reach.center,[tx,ty]=key.reach.goal;
   const r=Math.hypot(tx-ox,ty-oy),u=(tx-ox)/r,v=(ty-oy)/r;
   return [(x-ox)*u+(y-oy)*v-slide*r,(y-oy)*u-(x-ox)*v];
 }
 for(const [name,{base,part:{p,verts}}]of parts){
   const target=b.parts.get(name);
   for(let j=0;j<verts.length;j++){
     const t=verts[j],s=p.slide?.[j]||0;
     const start=bind(a,t.px*a.sign,t.py,s);
     let end=start;
     if(target&&b.sign===a.sign&&a.reach.part===b.reach.part){
       const other=target.verts[j];
       if(other&&other.u===t.u&&other.v===t.v){
          end=bind(b,other.px*b.sign,other.py,s);
       }
     }
     list.push([base+j,s,...start,...end]);
   }
 }
 word(list.length);
 for(const [i,...v]of list){word(i);v.forEach(float)}
}
module.exports={makeReaper,emitGuide,emitSword,paths,at};
