'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {shortest, nextIndex, createSampler} = require('./sample.cjs');
const root = process.env.SILKSONG_MOTION_ROOT;

test('short arcs at the double jump wrap and near wrist', () => {
  assert.equal(shortest(332, -8, .5), 342);
  assert.equal(shortest(-8, 332, .5), -18);
  assert.ok(Math.abs(shortest(-135, 193.35, .5) + 150.825) < 1e-6);
});

test('respect loop starts and hold the last one-shot frame', () => {
  const clip = {frames: new Array(7), loop: 4};
  assert.equal(nextIndex({...clip, wrap: 1}, 6), 4);
  assert.equal(nextIndex({...clip, wrap: 0}, 6), 0);
  assert.equal(nextIndex({...clip, wrap: 2}, 6), 6);
  assert.equal(nextIndex({...clip, wrap: 1}, 3), 4);
});

for (const style of ['base', 'boc']) {
  test(style + ' / real Spine rig, seven aerial clips', {
    skip: !root && 'Set SILKSONG_MOTION_ROOT to a trusted full project'
  }, async () => {
    const {sample, tracks, bounds, sourceVersion} = await createSampler(root, style);
    assert.equal(sourceVersion, '3.5.51');
    assert.equal(tracks.size, 7);
    const from = require('node:module').createRequire(require('node:path').resolve(root, 'package.json'));
    const reference = from('./scripts/lap-v511.cjs');
    const original = await from('./scripts/lap-motion.cjs').outfit(style);
    const points = frame => ['F_Head','F_Chest','F_L_Foot','F_R_Foot'].map(name => {
      const [x,y,r,b] = bounds(frame.pose.list.filter(p => p.name === name));
      assert.ok([x,y,r,b].every(Number.isFinite), name);
      return [(x+r)/2, (y+b)/2];
    });
    const delta = (a,b) => Math.max(...a.map(([x,y],i) => Math.hypot(x-b[i][0], y-b[i][1])));
    const at = (name,i,t=0) => sample('Knight',name,i,t);
    let count = 0;
    for (const [name,{clip,keys}] of tracks) {
      for (let i=0; i<keys.length; i++) {
        for (const t of [0, .25, .5, .75, 1]) {
          const frame = at(name,i,t);
          assert.equal(frame.grips, 2, name + '/' + i);
          assert.ok(frame.pose.list.every(p => p.xy.every(Number.isFinite)));
          if (t===0) {
            const baseline = reference.variants(original,clip,i).normal.list;
            assert.deepEqual(frame.pose.list.map(p => p.name),baseline.map(p => p.name));
            baseline.forEach((p,j) => {
              const actual = frame.pose.list[j];
              assert.equal(actual.xy.length,p.xy.length);
              assert.ok(p.xy.every((x,m) => Math.abs(actual.xy[m]-x)<.001),name+'/'+i+' '+p.name);
              if (p.name.startsWith('V5_')) assert.deepEqual(actual.texture.pixels,p.texture.pixels);
            });
          }
          if (t===1) {
            const other = at(name,nextIndex(clip,i));
            assert.ok(delta(points(frame),points(other)) < .001, name + '/' + i);
          }
          count++;
        }
      }
    }
    assert.equal(count, 290);
    const jump = (i,t=0) => at('Double Jump',i,t);
    assert.equal(jump(8,.5).roll,342);
    assert.ok(delta(points(jump(8,.4999)),points(jump(8,.5001))) < .1);
    for (let i=10; i<=12; i++) assert.deepEqual(points(jump(i)),points(jump(i+3)));
    for (const [name,i] of [['Airborne',7],['Fall',0]]) {
      assert.ok(delta(points(jump(16)),points(at(name,i))) < 5);
    }
    const held = jump(8,.5);
    at('Shuttlecock',3,.25);
    assert.deepEqual(points(jump(8,.5)),points(held));
    assert.equal(at('Land to Sprint',0),null);
    assert.equal(at('Slash',0),null);
    assert.equal(at('Fall',0,NaN),null);
    assert.equal(at('Fall',7),null);
    assert.equal(sample('Hornet Cloakless Anim','Airborne',7,.5),null);
  });
}
