'use strict';
// Convert only addresses actually observed via the isolated sprite control.
// Verify pivots, winding, material and texel scale against the registered quad.
// Pixel-identical images share a tile, not a pose name, position or event.
const fs=require('node:fs'),p=require('node:path'),z=require('node:zlib');
const assert=require('node:assert/strict'),hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const dir=p.resolve(process.argv[2]);
assert.equal(p.basename(dir),'spine6072');
const file=f=>p.join(dir,f),read=f=>fs.readFileSync(file(f),'utf8').replace(/^\uFEFF/,'');
const leave=new Set(JSON.parse(read('single.json')).leave),observed=new Map();
const stem='Stitchwork_Shadow_';
for(const line of read('checks/index-control.tsv').trim().split(/\r?\n/)){
 const fields=line.split('\t'),[lib,clip,index,where,,name]=fields;
 if(!where.startsWith(stem)||!name.endsWith('#'+clip))continue;
 const id=[where.slice(stem.length),clip,name.slice(0,-1-clip.length)].join('/').toLowerCase();
 if(!leave.has(id))continue;
 if(observed.has(id))assert.deepEqual(fields.slice(6,16),observed.get(id).slice(6,16),id);
 if(!observed.has(id))observed.set(id,fields);
}
function unfilter(bytes,w,h){
 assert(bytes.readUInt32BE(16)===w&&bytes.readUInt32BE(20)===h);
 assert(bytes[24]===8&&bytes[25]===6&&bytes[28]===0);
 let chunks=[];
 for(let j=8;j<bytes.length-8;){
   const n=bytes.readUInt32BE(j);
   if(bytes.toString('ascii',j+4,j+8)==='IDAT')chunks.push(bytes.subarray(j+8,j+8+n));
   j+=n+12;
 }
 const scan=z.inflateSync(Buffer.concat(chunks)),stride=w*4;
 assert.equal(scan.length,(stride+1)*h);
 const rgba=Buffer.alloc(h*stride);
 for(let y=0;y<h;y++){
   let offset=y*(stride+1);const method=scan[offset++];assert(method>=0&&method<=4);
   for(let j=0;j<stride;j++){
     let i=y*stride+j,px=scan[offset++],a=j>=4?rgba[i-4]:0,b=y?rgba[i-stride]:0,c=y&&j>=4?rgba[i-stride-4]:0;
     if(method===1)px+=a;
     if(method===2)px+=b;
     if(method===3)px+=(a+b)>>1;
     if(method===4){let x=Math.abs(b-c),v=Math.abs(a-c),d=Math.abs(a+b-2*c);px+=x<=v&&x<=d?a:v<=d?b:c}
     rgba[i]=px;
   }
 }
 // Bleed color across the immediate transparent edge for bilinear sampling.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(y*w+x);if(rgba[i+3])continue;
    let best=0,near=0;
    for(let uy=Math.max(0,y-1);uy<=Math.min(h-1,y+1);uy++)for(let ux=Math.max(0,x-1);ux<=Math.min(w-1,x+1);ux++){
       let j=4*(uy*w+ux);if(rgba[j+3]>best){best=rgba[j+3];near=j}
    }
    if(best){rgba[i]=rgba[near];rgba[i+1]=rgba[near+1];rgba[i+2]=rgba[near+2];}
 }
 return rgba;
}
const src=file('baseline/Packs/Lappland_Default/Stitchwork/Sprites');
const targets=[],tiles=new Map(),entries=[],checks=[];
for(const f of fs.readdirSync(src,{recursive:true,withFileTypes:true})){
 if(!f.isFile())continue;
 const fp=p.join(f.parentPath||f.path,f.name);
 const raw=p.relative(src,fp).split(p.sep).join('/'),key=raw.replace('/Clips/','/').split('@p')[0].toLowerCase();
 if(!observed.has(key))continue;
 const a=observed.get(key),width=+a[6],height=+a[7];
 const [x,y]=f.name.split('@p').at(-1).split('.')[0].split('_').map(Number);
 assert(width>1&&height>1&&width<1024&&height<1024&&Number.isInteger(x)&&Number.isInteger(y));
 if(a[8]!=='Sprites/Default-ColorFlash'||a[9]!=='Bilinear'||a[13]!=='0,3,1,2,3,0'||a[15]!=='False')continue;
 const xy=a[11].split('|').map(v=>v.split(',').map(Number));
 if(!xy.every(([u,v],i)=>Math.abs(u*64+x-(i%2)*width)<.05&&Math.abs(v*64+y-(i>=2?height:0))<.05))continue;
 const bytes=fs.readFileSync(fp),id=hash(bytes);
 if(!tiles.has(id))tiles.set(id,{w:width,h:height,fp});
 const t=tiles.get(id);
 assert(t.w===width&&t.h===height);
 entries.push({coll:a[3].slice(stem.length),clip:a[1],sprite:a[5].slice(0,-a[1].length-1),t,x,y});
 targets.push(key);
 checks.push([key,[...a.slice(0,3),a[5]].join('\t')]);
}
assert.equal(new Set(targets).size,entries.length);assert(entries.length>2400);
const width=2048,pad=2,pages=[];
for(const item of [...tiles.values()].sort((a,b)=>b.h-a.h||b.w-a.w)){
 let page=pages.at(-1);
 if(!page){pages.push(page={x:0,y:0,row:0,items:[]})}
 if(page.x+item.w+pad*2>width){page.y+=page.row;page.row=page.x=0;}
 if(page.y+item.h+pad*2>width)pages.push(page={x:0,y:0,row:0,items:[]});
 item.x=page.x+pad;item.y=page.y+pad;item.page=pages.length-1;
 page.x+=item.w+pad*2;page.row=Math.max(item.h+pad*2,page.row);page.items.push(item);
}
const chunks=[];
function u16(n){const b=Buffer.alloc(2);b.writeUInt16LE(n);chunks.push(b)}
function i32(n){const b=Buffer.alloc(4);b.writeInt32LE(n);chunks.push(b)}
function str(s){let bytes=Buffer.from(s);u16(bytes.length);chunks.push(bytes)}
i32(0x3650414c);u16(pages.length);u16(entries.length);
for(const {coll,clip,sprite,t,x,y} of entries){
 str(coll);str(clip);str(sprite);
 for(const v of [t.page,t.x,t.y,t.w,t.h])u16(v);
 i32(x);i32(y);
}
// Encode directly from unassociated RGBA. Canvas premultiplication would
// erase the color of the transparent 1px border.
function crc32(b){let n=-1;for(let x of b){n^=x;for(let j=0;j<8;j++)n=(n>>>1)^(n&1?0xedb88320:0)}return (n^-1)>>>0}
function chunk(n,b){
 const a=Buffer.alloc(b.length+12);a.writeUInt32BE(b.length,0);a.write(n,4,4,'ascii');b.copy(a,8);
 a.writeUInt32BE(crc32(a.subarray(4,-4)),a.length-4);return a;
}
for(const page of pages){
 const stride=width*4+1,height=Math.max(64,Math.ceil((page.y+page.row)/64)*64);
 assert(height<=width);
 const pixels=Buffer.alloc(stride*height);
 for(const t of page.items){
    const b=unfilter(fs.readFileSync(t.fp),t.w,t.h);
    for(let i=0;i<t.h;i++)b.copy(pixels,(t.y+i)*stride+t.x*4+1,i*t.w*4,(i+1)*t.w*4);
 }
 for(let y=height-1;y>=0;y--){
   const i=y*stride;
   pixels[i]=1;
   for(let k=i+stride-1;k>=i+5;k--)pixels[k]-=pixels[k-4];
 }
 const hdr=Buffer.alloc(13);hdr.writeUInt32BE(width,0);hdr.writeUInt32BE(height,4);hdr[8]=8;hdr[9]=6;
 const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',hdr),chunk('IDAT',z.deflateSync(pixels,{level:4})),chunk('IEND',Buffer.alloc(0))]);
 i32(png.length);chunks.push(png);
}
const result=Buffer.concat(chunks);
fs.writeFileSync(file('payload/LapplandPages.lpa'),result);
const summary={pages:pages.length,tiles:tiles.size,count:entries.length,bytes:result.length,sha256:hash(result)};
fs.writeFileSync(file('pages.json'),JSON.stringify({...summary,targets:targets.sort()},null,2));
fs.writeFileSync(file('checks/pages.tsv'),checks.sort(([a],[b])=>a<b?-1:a>b?1:0).map(r=>r[1]).join('\n')+'\n');
console.log(summary);
