'use strict';
const arc=process.argv.includes('--arc');
const swings=arc||process.argv.includes('--swings');
const hands=swings||process.argv.includes('--hands');
const archive=arc?require('./lap-v511-archive.cjs'):swings?require('./lap-v510-archive.cjs'):hands?require('./lap-v509-archive.cjs'):require('./lap-v508-archive.cjs');
const poses=arc?require('./lap-v511.cjs'):swings?require('./lap-v510.cjs'):hands?require('./lap-v509.cjs'):require('./lap-v508.cjs');
const extra=hands?['Airborne','Fall','Double Jump','Turn','Run','Walljump','Sprint Air','Wall Slide']:[];
const marker=arc?'tmp/reaper511/qa-path.txt':swings?'tmp/attack510/qa-path.txt':hands?'tmp/hand059/qa-path.txt':'tmp/grip058/qa-path.txt';
module.exports={archive,poses,extra,marker,hands,swings,arc};
