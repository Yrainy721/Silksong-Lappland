'use strict';

// Offline prototype. The caller supplies the game's current clip, slot and
// fractional progress. No wall clock: hitstop can repeat an identical sample.
const path = require('node:path');
const {createRequire} = require('node:module');

const supported = new Set([
  'Double Jump', 'Airborne', 'Fall', 'Shuttlecock',
  'Sprint Air', 'Sprint Air Short', 'Sprint Air Loop'
]);

function nextIndex(clip, index) {
  if (index + 1 < clip.frames.length) return index + 1;
  if (clip.wrap === 1) return clip.loop;
  if (clip.wrap === 0) return 0;
  return index; // A one-shot holds until the controller changes clips.
}

function shortest(a, b, t) {
  const delta = ((b - a + 180) % 360 + 360) % 360 - 180;
  return a + t * delta;
}

// Only load project modules from a trusted complete development checkout.
// This avoids tracking any game data, actor files or node_modules here.
async function createSampler(root, style) {
  if (!['base', 'boc'].includes(style)) throw Error('Unknown outfit');
  const from = createRequire(path.resolve(root, 'package.json'));
  const {outfit} = from('./scripts/lap-motion.cjs');
  const {variants, data} = from('./scripts/lap-v511.cjs');
  const {between, project} = from('./scripts/lap-v5-flight.cjs');
  const {correct} = from('./scripts/lap-v509-grip.cjs');
  const {bounds} = from('./scripts/lappland.cjs');
  const {move} = from('./scripts/lap-v402-layer.cjs');
  const set = await outfit(style);
  const tracks = new Map();
  for (const clip of data.clips) {
    if ((clip.library || 'Knight') !== 'Knight' || !supported.has(clip.name)) continue;
    if (tracks.has(clip.name)) throw Error('Duplicate clip: ' + clip.name);
    const accents = new Map();
    const keys = clip.frames.map((f, i) => {
      if ((f.index ?? i) !== i) throw Error('Sparse clip: ' + clip.name);
      const {normal} = variants(set, clip, i);
      const k = normal?.hands;
      // V5 accents are frame-specific textures on either side of the rig.
      // Keep their pose and neutral tint even when the skeleton is resampled.
      const back = normal.list.filter(p => p.name.startsWith('V5_back_'));
      const front = normal.list.filter(p => p.name.startsWith('V5_front_'));
      if (back.length || front.length) accents.set(i, {back, front});
      if (!k?.legs || !Number.isFinite(k.roll)) throw Error(clip.name + ' frame ' + i);
      return k;
    });
    tracks.set(clip.name, {clip, keys, accents});
  }
  function sample(library, name, index, fraction) {
    const track = tracks.get(name);
    if (library !== 'Knight' || !track || !Number.isInteger(index) ||
        index < 0 || index >= track.keys.length || !Number.isFinite(fraction) ||
        fraction < 0 || fraction > 1) return null;
    const {clip, keys, accents} = track;
    const next = nextIndex(clip, index);
    const a = keys[index], b = keys[next];
    const slot = fraction === 1 ? next : index;
    // Existing between() takes the short arc for arms, but linearly
    // interpolates roll and switches center abruptly at 50% progress.
    const k = between(a, b, fraction);
    k.roll = shortest(a.roll, b.roll, fraction);
    k.expression = keys[slot].expression;
    delete k.center;
    const result = project(set, k, name);
    if (a.center || b.center) {
      // Fade out the somersault's core lock as the legs unfold. Use the
      // current mesh for both references, never blend two raster images.
      const core = result.list.filter(p => /^F_(Head|Hip|Waist|Chest|[LR]_(Leg|Calf|Foot))/.test(p.name));
      const [l, t, r, bottom] = bounds(core);
      const shift = (axis, mid) =>
        (a.center ? (1 - fraction) * (a.center[axis] - mid) : 0) +
        (b.center ? fraction * (b.center[axis] - mid) : 0);
      move(result.list, shift(0, (l+r)/2), shift(1, (t+bottom)/2));
    }
    const grips = correct(set, result);
    const accent = accents.get(slot);
    if (accent) result.list = [...accent.back, ...result.list, ...accent.front];
    return {pose: result, grips, roll: k.roll};
  }
  return {sample, tracks, bounds, sourceVersion: set.front.sourceVersion};
}

module.exports = {createSampler, nextIndex, shortest};
