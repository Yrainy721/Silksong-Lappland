'use strict';
// Export only solved rig keys and attachment bindings, not game sprites.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=process.env.SILKSONG_MOTION_ROOT;
if(!root)throw Error('Set SILKSONG_MOTION_ROOT to the complete development checkout');
const from=require('node:module').createRequire(path.resolve(root,'package.json'));
const lib=from('./scripts/lappland.cjs'),rig=from('./scripts/rig.cjs');
const raw=lib.drawList,captured=new WeakMap();
function capture(s){
 const list=raw(s),bones=s.bones.map(b=>({name:b.data.name,parent:b.parent?.data.index??-1,x:b.matrix.tx,y:b.matrix.ty,a:b.matrix.a,b:b.matrix.b,c:b.matrix.c,d:b.matrix.d,angle:Math.atan2(b.matrix.b,b.matrix.a)}));
 const joints=new Map();
 for(const slot of s.drawOrder){
  const a=slot.attachment;
  if(a)joints.set(a.name,{id:slot.bone.data.index,weights:a.bones,vertices:a.vertices});
 }
 for(const p of list)captured.set(p,{bones,joints,xy:[...p.xy]});
 return list;
}
lib.drawList=rig.drawList=capture;
const {outfit}=from('./scripts/lap-motion.cjs'),v=from('./scripts/lap-v511.cjs');
const selected=new Set([
 // Locomotion
 'Idle','Idle Windy','Turn','Turn Quick','TurnWalk',
 'Walk','Walk Q','Idle To Run','Idle To Run Short','Run',
 'Run Q','Run To Idle','Run To Idle C','Run To Walk','Walk To Idle',
 'Sprint','Sprint Lv2','Sprint Lv3','Sprint Turn','Sprint To Run',
 'Sprint Skid To Run','Dash','Dash To Idle','Dash To Run','Land',
 'Land Q',
 // Air, turns, wall movement, gliding
 'HardLand','HardLand Quick','Hop Land','Land To Walk','Land To Run',
 'Land to Sprint','Airborne','Fall','Hop','Double Jump',
 'Shuttlecock','Shuttlecock Antic','Sprint Air','Sprint Air Short','Sprint Air Loop',
 'Air Dash','Dash Down','Dash Down End','Sprint Backflip','Walljump',
 'Walljump Somersault','Hop To Somersault','Mantle Cancel To Jump','Wall Slide','Wallrun',
 'Wallrun Antic','Wall Cling','Walljump Antic','Wall Scramble','TurnToIdle',
 'Skid End 1','Skid End 2','Umbrella Turn','Umbrella Deflate','Umbrella Float',
 'Umbrella Inflate','Umbrella Inflate Antic',
 // Ledges, slopes, sprint and wall transitions
 'Sprint Bonk','Dash Down Land','Mantle Cling','Mantle Vault','Sprintmaster Start',
 'Slide Normal','Pod Bounce','Super Hard Land','Mantle Land','Mantle Land To Run',
 'Mantle Land To Idle','Mantle Cancel To Jump Backwards','Sprint Recoil','Slide Fast','Slide Brake',
 'Slide Start','Slide Fast End','Slide Brake End','Updraft Rise Turn','Wall Scramble End',
 'Bonked Land','Wall Scramble Mantle','Wall Scramble Quickened','Wall Scramble Antic','Wall Scramble Repeat',
 'Sprintmaster Low','Sprintmaster LandToStart','Sprintmaster ToIdle','Sprintmaster ToIdle Smooth',
 // Updrafts and silk soar
 'Updraft Antic','Updraft Rise','Updraft Idle','Updraft End','Idle Updraft',
 'LookUp Updraft','LookUpEnd Updraft','LookDown Updraft','LookDownEnd Updraft','Updraft Shoot',
 'Updraft Antic DJ','Super Jump Antic','Super Jump Throw','Super Jump Loop','Super Jump Hit Roof',
 'Super Jump Fall','Super Jump Antic Cancel','Super Jump Throw Wait','Super Jump Jump Antic','Super Jump Catch Cancel',
 'Super Jump Loop Cancel','Super Jump Hit Roof Q',
 // Clawline, crawling and resting poses
 'Harpoon Antic','Harpoon Throw','Harpoon Dash','Harpoon Catch','Harpoon Catch Back',
 'Scuttle Loop','Scuttle End','Scuttle Fall','Scuttle Jump','Scuttle Climb',
 'Scuttle Climb End','Scuttle TurnToLoop','LookDown','LookDownEnd','LookUp',
 'LookUpEnd','LookUpToIdle','LookDownToIdle','LookDown Windy','LookDownEnd Windy',
 'LookUp Windy','LookUpEnd Windy','Idle Rest','Bonked','Bonked Fast',
 'HardLand Greymoor',
]);
// Keep the old 301 tracks byte-stable. Append shared aerial variants and
// the separate cloakless library after all crest-specific weapons.
const tools=new Set([
 'Parry Stance','Parry Recover','Parry Clash','Parry Dash','Parry Ready',
 'NeedleThrow Throwing','NeedleThrow Catch','ToolThrow M','ToolThrow Q','ToolThrowAlt Q','ToolThrow Up'
]);
const cloakless=new Set([
 'Airborne','Sprint Air','Sprint Air Loop','Sprint Air Short','Air Dash','Shuttlecock',
 'Slash','SlashAlt','UpSlash'
]);
const clips=v.data.clips.filter(c=>(c.library||'Knight')==='Knight'&&selected.has(c.name));
const {createCanvas}=from('@napi-rs/canvas');
const {createHash}=require('node:crypto');
const {nextIndex}=require('./sample.cjs');
const hash=data=>createHash('sha256').update(data).digest('hex');
const dest=path.resolve(process.env.LAPPLAND_LIVE_OUTPUT||path.join(root,'tmp/spine6071'),'payload');
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const rotate=(x,y,a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
function local(b,x,y){return rotate(x-b.x,y-b.y,-b.angle)}
// Recover the source rig's rigid transform to the game's sprite pivot.
// Translation, rotation and horizontal reflection are independent. Never
// interpolate the facing sign through zero during Turn or Sprint Turn.
function registration(src,dst){
 const n=src.length/2;
 let best;
 for(const sign of [1,-1]){
  let x=0,y=0,u=0,v=0;
  for(let i=0;i<2*n;i+=2){x+=src[i]/n;y+=src[i+1]/n;u+=sign*dst[i]/n;v+=dst[i+1]/n}
  let dot=0,cross=0;
  for(let i=0;i<2*n;i+=2){
   const a=src[i]-x,b=src[i+1]-y,c=sign*dst[i]-u,d=dst[i+1]-v;
   dot+=a*c+b*d;cross+=a*d-b*c;
  }
  const angle=Math.atan2(cross,dot);
  function apply(X,Y){const [a,b]=rotate(X-x,Y-y,angle);return [a+u,b+v]}
  let error=0;
  for(let i=0;i<2*n;i+=2){
   const [a,b]=apply(src[i],src[i+1]);error=Math.max(error,Math.hypot(a-sign*dst[i],b-dst[i+1]));
  }
  if(!best||error<best.error)best={apply,sign,angle,error};
 }
 assert(best.error<.002,'Non-rigid head '+best.error);
 return best;
}
const tiles=new Map();
function tile(p){
 if(!p.texture)return null;
 const {w,h,pixels}=p.texture, key=hash(pixels);
 if(tiles.has(key))return tiles.get(key);
 const [x,y,,b,r]=p.xy;
 // V5 ink and glider panels are separate props, never a baked body.
 const scale=Math.min(1,1.1*Math.max((r-x)/w,(b-y)/h));
 const t={w:Math.ceil(w*scale),h:Math.ceil(h*scale),source:p.texture};
 tiles.set(key,t);return t;
}
function makeAtlas(tex,stable,prior,previous){
 const W=2048; let x=0,y=0,rh=0;
 const front={w:tex.w,h:tex.h,source:tex};
 // Adding a crest should not repack the glider and aerial accents.
 // Keep the previous material coordinates, even for bilinear rounding.
 const items=Array.from(tiles.values()),byHeight=(a,b)=>b.h-a.h;
 const packed=[front,...items.slice(0,stable).sort(byHeight)];
 for(const item of packed){
  const {w,h}=item;
  if(x+w+4>W){y+=rh;x=0;rh=0}
  item.x=x+2;item.y=y+2;x+=w+4;rh=Math.max(rh,h+4);
 }
 // Put additional accents in free rectangles between the old shelves.
 // Preserve the same two-pixel border on every side.
 const H=2**Math.ceil(Math.log2(y+rh));assert(H<=4096);
 for(const t of [...items.slice(stable,prior).sort(byHeight),...items.slice(prior,previous).sort(byHeight),...items.slice(previous).sort(byHeight)]){
  const xs=[2,...packed.map(p=>p.x+p.w+4)].sort((a,b)=>a-b);
  const ys=[2,...packed.map(p=>p.y+p.h+4)].sort((a,b)=>a-b);
  find:for(const v of new Set(ys)){
   if(v+t.h+2>H)break;
   for(const u of new Set(xs)){
    if(u+t.w+2>W)break;
    if(packed.every(p=>u>=p.x+p.w+4||v>=p.y+p.h+4||u+t.w+4<=p.x||v+t.h+4<=p.y)){
     t.x=u;t.y=v;packed.push(t);break find;
    }
   }
  }
  assert(t.x&&t.y,'No room for crest accessory '+t.w+'x'+t.h);
 }
 const cv=createCanvas(W,H),g=cv.getContext('2d');
 for(const t of [front,...tiles.values()]){
  const {source:s}=t,tmp=createCanvas(s.w,s.h),ctx=tmp.getContext('2d');
  const a=ctx.createImageData(s.w,s.h);a.data.set(s.pixels);ctx.putImageData(a,0,0);
  g.drawImage(tmp,t.x,t.y,t.w,t.h);
 }
 return {W,H,front,png:cv.toBuffer('image/png')};
}
function frame(a){
 assert.equal(a.rig.id,'base_front');
 const head=a.list.find(p=>p.name==='F_Head'),orig=captured.get(head);
 const reg=registration(orig.xy,head.xy);
 const bones=orig.bones.map(b=>{
  const [x,y]=reg.apply(b.x,b.y);
  return {x,y,angle:b.angle+reg.angle,parent:b.parent,name:b.name};
 });
 // Revolving attacks interpolate the whole body about the core, never
 // along a chord between two distant foot origins. All others retain
 // their unrotated scene pivot, including movable accessories.
 const scene={x:0,y:a.pair?1:0,angle:a.revolve||a.turn||0,parent:-2,name:'scene'};
 bones.unshift(scene);
 const poses=bones.map((b,i)=>{
  const parent=b.parent+1;assert(parent<i);
  if(i===0)return [scene.x,scene.y,scene.angle];
  const p=bones[parent];
  return [...local(p,b.x,b.y),wrap(b.angle-p.angle)];
 });
 const parts=new Map();
 for(const p of a.list){
  assert(!p.clip&&!parts.has(p.name),'Unsupported mask or duplicate: '+p.name);
  const j=orig.joints.get(p.region.name)||orig.joints.get(p.name);
  const texture=tile(p);
  const verts=[];
  // Preserve Spine influences for weighted triangles. Sliced glove and
  // hilt geometry follows the wrist/weapon slot after the grip solver.
  const weighted=j?.weights&&j.weights.length&&p.xy.length===2*(j.weights.length-j.vertices.length/3)
      &&!/^F_R_Hand/.test(p.name);
  assert(j||texture,'No binding: '+p.name);
  let wi=0,vi=0;
  for(let k=0;k<p.xy.length;k+=2){
   const px=p.xy[k]*reg.sign,py=p.xy[k+1],bind=[];
   if(weighted){
    const count=j.weights[wi++];let sx=0,sy=0,sw=0;
    for(let m=0;m<count;m++){
     const idx=j.weights[wi++],b=orig.bones[idx];
     const X=j.vertices[vi++],Y=j.vertices[vi++],wt=j.vertices[vi++];
     const [x,y]=reg.apply(b.a*X+b.c*Y+b.x,b.b*X+b.d*Y+b.y);
     bind.push({id:idx+1,wt,x,y});sw+=wt;sx+=x*wt;sy+=y*wt;
    }
    assert(sw>.9&&sw<1.1&&count<=4);
    for(const h of bind){
     h.wt/=sw;
     // Account for IK and mesh deformation in the solved key.
     [h.x,h.y]=local(bones[h.id],h.x+px-sx/sw,h.y+py-sy/sw);
    }
   }else{
    const id=texture?0:j.id+1;
    const [x,y]=local(bones[id],px,py);
    bind.push({id,wt:1,x,y});
   }
   verts.push({px,py,bind,u:p.uv[k],v:p.uv[k+1]});
  }
  if(weighted)assert.equal(vi,j.vertices.length);
  parts.set(p.name,{p,texture,verts});
 }
 return {bones,poses,sign:reg.sign,parts,reach:a.reach,pair:a.pair};
}
// Split hands and guards change triangle counts. Locate the same material
// point in the next UV mesh instead of pairing unrelated vertex indices.
function projected(q,u,v){
 let best=Infinity,result;
 for(let k=0;k<q.p.tri.length;k+=3){
  const [a,b,c]=Array.from(q.p.tri.slice(k,k+3),i=>q.verts[i]);
  const det=(b.v-c.v)*(a.u-c.u)+(c.u-b.u)*(a.v-c.v);
  if(Math.abs(det)<1e-6)continue;
  const x=((b.v-c.v)*(u-c.u)+(c.u-b.u)*(v-c.v))/det;
  const y=((c.v-a.v)*(u-c.u)+(a.u-c.u)*(v-c.v))/det,z=1-x-y;
  const cost=Math.max(0,-x,-y,-z);
  if(cost<best){
   result=[x*a.px+y*b.px+z*c.px,x*a.py+y*b.py+z*c.py];
   best=cost;if(cost<.00001)break;
  }
 }
 return result;
}
const buf=Buffer.alloc(175*1024*1024);
let pos=0;
function byte(v){assert(Number.isInteger(v)&&v>=0&&v<256);buf.writeUInt8(v,pos++)}
function word(v){assert(Number.isInteger(v)&&v>=0&&v<65536);pos=buf.writeUInt16LE(v,pos)}
function int(v){pos=buf.writeUInt32LE(v,pos)}
function float(v){assert(Number.isFinite(v));pos=buf.writeFloatLE(v,pos)}
function str(s){const b=Buffer.from(s,'utf8');word(b.length);b.copy(buf,pos);pos+=b.length}
function uv(p,t,u,v,atlas){
 if(t)return [(t.x+u*t.w/t.source.w)/atlas.W,1-(t.y+v*t.h/t.source.h)/atlas.H];
 const r=p.region;
 return [(atlas.front.x+r.x+(r.rotate?v:u))/atlas.W,
     1-(atlas.front.y+r.y+(r.rotate?r.width-u:v))/atlas.H];
}
const stats={};
function segment(a,b,atlas,label){
 assert.equal(a.poses.length,b.poses.length,label);
 const hold=b.sign!==a.sign;
 if(hold){b=a;stats.flipHolds++}
 for(let i=0;i<a.poses.length;i++){
  const [x,y,r]=a.poses[i],[X,Y,R]=b.poses[i];
  float(x);float(y);float(r);float(X-x);float(Y-y);float(wrap(R-r));
 }
 byte(a.sign<0?1:0);
 const tris=[];let n=0,influences=0;
 for(const {p,verts} of a.parts.values()){
  for(let j=0;j<p.tri.length;j+=3){
   let [ia,ib,ic]=Array.from(p.tri.slice(j,j+3)),A=verts[ia],B=verts[ib],C=verts[ic];
   const cross=(B.px-A.px)*(C.py-A.py)-(B.py-A.py)*(C.px-A.px);
   if(Math.abs(cross)<.00001)continue;
   if(cross*a.sign>0)[ib,ic]=[ic,ib];
   tris.push(n+ia,n+ib,n+ic);
  }
  n+=verts.length;influences+=verts.reduce((s,v)=>s+v.bind.length,0);
 }
 stats.vertices+=n;stats.influences+=influences;
 word(n);word(influences);word(tris.length);tris.forEach(word);
 for(const [name,{p,verts,texture}] of a.parts){
  const q=b.parts.get(name);
  const fixed=texture&&!name.startsWith('SilverRein')&&!name.startsWith('WolfMantle');
  for(let j=0;j<verts.length;j++){
   const {bind,u,v}=verts[j],other=q?.verts[j];
   uv(p,texture,u,v,atlas).forEach(float);
   p.rgba.forEach(c=>byte(Math.round(Math.min(1,c)*255)));
   byte(bind.length);
   const equal=other&&other.u===u&&other.v===v;
   for(const h of bind){
    let target=h;
    if(!fixed&&q&&a!==b){
     if(equal||texture)target=other?.bind.find(w=>w.id===h.id)||h;
     else if(bind.length===1){
      const mapped=projected(q,u,v);
      if(mapped){
       const [x,y]=local(b.bones[h.id],...mapped);
       if(Math.hypot(x-h.x,y-h.y)<180)target={x,y};
      }
     }
    }
    byte(h.id);float(h.wt);float(h.x);float(h.y);float(target.x-h.x);float(target.y-h.y);
   }
  }
 }
}
// One set of material weights and two target offsets for the same blade.
// The game decides the live collider scale. No vertex on the hilt is moved.
function emitReach(a,b,index){
 const meta=index==null?a.reach:a.pair[index];
 let base=0,found;
 for(const [name,{p,verts}] of a.parts){
   if(name===meta.part){found=p;break}
   base+=verts.length;
 }
 assert(found?.slide?.length,'Missing weapon section');
 const touched=[];
 for(let j=0;j<found.slide.length;j++)if(found.slide[j]>1e-6)touched.push([base+j,found.slide[j]]);
 assert(touched.length>0);
 word(touched.length);
 for(const [i,s]of touched){word(i);float(s)}
 for(const key of [a,b]){
   const r=index==null?key.reach:key.pair[index];
   if(index==null)r.axis.forEach(float);
   else{
     // Express the two extension axes in the revolving frame.
     rotate(r.axis[0],r.axis[1],-key.poses[0][2]).forEach(float);
     rotate(r.axis[2],r.axis[3],-key.poses[0][2]).forEach(float);
   }
   float(r.weight);
 }
}

function emitSpin(pose,target){
 assert(pose.sign===target.sign);
 emitReach(pose,target,0);emitReach(pose,target,1);
 let i=0;
 const core=[],body=[];
 for(const [name,{texture,verts}]of pose.parts){
   const n=verts.length;
   if(/^F_(Head|Hip|Waist|Chest|[LR]_(Leg|Calf|Foot))/.test(name))core.push([i,i+n]);
   if(!texture)body.push([i,i+n]);
   i+=n;
 }
 for(const ranges of [core,body]){
   assert(ranges.length>5);
   word(ranges.length);
   for(const [a,b]of ranges){word(a);word(b)}
 }
}

async function main(){
 const set=await outfit('base');
 assert.equal(set.front.sourceVersion,'3.5.51');
 assert.deepEqual(new Set(clips.map(c=>c.name)),selected);
 assert.equal(selected.size,clips.length);
 const tracks=[];
 Object.assign(stats,{clips:clips.length,frames:0,exits:0,air:0,flipHolds:0,vertices:0,influences:0});
 function body(c,solved){
  const slots=c.frames.map((f,i)=>{
   assert((f.index??i)===i);
   const a=Array.isArray(solved)?solved[i]:v.variants(set,c,i);
   let keys;
   try{keys=new Map([[-1,frame(a.normal)]]);}
   catch(e){throw Error(c.name+' '+i+' '+e.stack)}
   if(a.air){keys.set(3,frame(a.air));stats.air++}
   for(const [phase,alt] of a.exit||[]){keys.set(phase,frame(alt));stats.exits++}
   if(!Array.isArray(solved))stats.frames++;
   return {name:(f.sprite||f.id)+'#'+c.name,keys};
  });
  return {c,slots};
 }
 for(const c of clips)tracks.push(body(c));
 const attacks=require('./reach.cjs').makeAttacks(set,v,frame,dest);
 stats.attackClips=attacks.length;
 stats.attackFrames=attacks.reduce((n,c)=>n+c.slots.length,0);
 stats.attackAir=attacks.reduce((n,c)=>n+c.slots.filter(s=>s.keys.has(3)).length,0);
 const reach=require('./reach.cjs');
 const stable=tiles.size;
 const extra=require('./crests.cjs').makeCrests(set,v,frame,dest,reach.solve,reach.cutBlade);
 stats.extraClips=extra.length;
 stats.extraFrames=extra.reduce((n,c)=>n+c.slots.length,0);
 stats.extraKeys=extra.flatMap(c=>c.slots).reduce((n,s)=>n+s.keys.size,0);
 const prior=tiles.size;
 const weapons=require('./weapons.cjs').makeWeapons(set,v,frame,dest,reach.solve);
 stats.weaponClips=weapons.length;
 stats.weaponFrames=weapons.reduce((n,c)=>n+c.slots.length,0);
 stats.weaponKeys=weapons.flatMap(c=>c.slots).reduce((n,s)=>n+s.keys.size,0);
 const previous=tiles.size;
 const scythe=require('./reaper.cjs');
 const reaper=scythe.makeReaper(set,v,frame,dest,reach.solve);
 stats.reaperClips=reaper.length;
 stats.reaperFrames=reaper.reduce((n,c)=>n+c.slots.length,0);
 stats.reaperKeys=reaper.flatMap(c=>c.slots).reduce((n,s)=>n+s.keys.size,0);
 const customs=v.data.clips.filter(c=>(c.library||'Knight')==='Knight'&&tools.has(c.name)).map(body);
 const bare=v.data.clips.filter(c=>c.library==='Hornet Cloakless Anim'&&cloakless.has(c.name)).map(body);
 assert.deepEqual(new Set(customs.map(t=>t.c.name)),tools);
 assert.deepEqual(new Set(bare.map(t=>t.c.name)),cloakless);
 stats.clips+=customs.length+bare.length;
 // Stitchwork can synthesize single-frame collections at runtime. A bare
 // pose is safe to route by full cell address only if no same-length clip
 // with the same name in another library has that address at this slot.
 for(const {c,slots} of bare){
   for(const other of v.data.clips){
     if(other===c||other.name!==c.name||other.frames.length!==slots.length)continue;
     for(const [i,f] of other.frames.entries()){
       const name=((f.sprite||f.id)+'#'+other.name).toLowerCase();
       assert.notEqual(slots[i].name.toLowerCase(),name,'Ambiguous cloakless slot '+c.name+' '+i);
     }
   }
 }
 const all=[...tracks,...attacks,...extra,...weapons,...reaper,...customs,...bare];
 const single=require('./single.cjs');
 const added=single.extend(v,set,body,all);
 all.push(...added);
 Object.assign(stats,single.plan(v,all,added,dest));
 const airAddresses=new Set();
 for(const entry of all)for(const cell of entry.slots){
  if(cell.keys.has(3))airAddresses.add(cell.name.toLowerCase());
  if(!entry.id)for(let phase=0;phase<3;phase++)if(cell.keys.has(phase))
    airAddresses.add('~'+phase+':'+cell.name.toLowerCase());
 }
 const atlas=makeAtlas(set.front.tex,stable,prior,previous);
 const first=tracks[0].slots[0].keys.get(-1);
 stats.bones=first.bones.length-1;stats.atlas=[atlas.W,atlas.H];
 int(0x3653524c);
 int(atlas.png.length);atlas.png.copy(buf,pos);pos+=atlas.png.length;
 word(first.bones.length);
 for(const b of first.bones){word(b.parent+2);str(b.name)}
 word(all.length);
 for(const entry of all){
  const {c,slots,id:crest,route,profile,charge,ratio}=entry;
  byte(crest||0);
  if(crest){byte(route);profile.scale.forEach(float);profile.pos.forEach(float);charge.forEach(float);byte(profile.long===true?1:0)}
  if(crest>=6)ratio.forEach(float);
  str(c.library==='Hornet Cloakless Anim'?'Cloakless/'+c.name:c.name);word(slots.length);
  if(crest===12&&route)scythe.emitGuide(entry,{str,byte,float});
  for(const [i,cell]of slots.entries()){
   str(cell.name);
   byte(cell.keys.size);
   const next=slots[nextIndex(c,i)];
   for(const [phase,pose] of cell.keys){
    byte(phase+1);
    const id=phase===3||c.name==='BindCharge Ground Land'?phase:(phase>=0&&phase<2?phase+1:-1);
    const target=next.keys.get(id)||next.keys.get(-1);
    segment(pose,target,atlas,c.name+' '+i);
    if(crest===12&&route)scythe.emitSword(pose,target,entry.side,{word,float});
    else if(route===11||route===12)emitSpin(pose,target);
    else if(route)emitReach(pose,pose.sign===target.sign?target:pose);
   }
  }
 }
 const payload=buf.subarray(0,pos);
 stats.bytes=pos;stats.sha256=hash(payload);
 fs.mkdirSync(dest,{recursive:true});
 fs.writeFileSync(path.join(dest,'LapplandDefault.lsr'),payload);
 fs.writeFileSync(path.join(dest,'../export.json'),JSON.stringify({...stats,
   airAddresses:[...airAddresses].sort(),
   tools:customs.map(({c,slots})=>[c.name,slots.length,c.fps]),
   cloakless:bare.map(({c,slots})=>[c.name,slots.length,c.fps]),
   reaper:reaper.map(({id,c,route,ref,slots,ratio,guide,side})=>[id,c.name,route,slots.length,c.fps,c.library||'Knight',
     slots.map(s=>[...s.keys.keys()]),ref,ratio,guide,side]),
   weapons:weapons.map(({id,c,route,ref,slots,ratio})=>[id,c.name,route,slots.length,c.fps,c.library||'Knight',
     slots.map(s=>[...s.keys.keys()]),ref,ratio]),
   extra:extra.map(({id,c,route,slots})=>[id,c.name,route,slots.length,c.fps,c.library||'Knight',
     slots.map(s=>[...s.keys.keys()])]),
   attacks:attacks.map(({id,c,route,slots})=>[id,c.name,route,slots.length,c.fps]),motions:tracks.map(({c,slots})=>[c.name,slots.length,c.fps])},null,2));
 console.log(stats);
}
main().catch(e=>{console.error(e);process.exitCode=1});
