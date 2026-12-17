'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const prior=require('./lap-v510-archive.cjs');
const format=require('./lap-v507-archive.cjs');
const {first,data}=require('./lap-v508-source.cjs');
const version='0.5.11',out=require('./lap-v4-archive.cjs').folder(version);
const readPack=(id,filter)=>format.readPack(id,filter,version);
const filename=id=>format.filename(id,version);
function verifySource(before,id){
 const report=JSON.parse(fs.readFileSync(path.join(prior.out,'版本比对.json'),'utf8'));
 assert.equal(report.version,prior.version);
 assert.equal(before.sha256,report.packs.find(p=>p.id===id).sha256);
 assert.equal(report.game,data.gameVersion);assert.equal(before.sprites.size,first.size);
 for(const part of ['dive','grab','cross','air'])assert.equal(before[part].size,report[part]);
 assert.equal(before.exit.size,report.returnFrames);
 assert.equal(prior.sha256(before.dll),report.lacePluginSHA256);
}
module.exports={...prior,out,version,oldPack:prior.readPack,previous:prior.version,oldOut:prior.out,readPack,filename,verifySource};
