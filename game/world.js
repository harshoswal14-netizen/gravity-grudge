// World: the eight tour maps, trail features, terrain, scenery, pickups.
// Coordinates: d = distance down the course (world z = -d), x = sideways, y = up.
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
const sm = (a, b, v) => { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const mix = (a, b, t) => a + (b - a) * t;
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// diff: 1 to 8. run: trail features in the order you meet them (the list repeats to the finish).
// Feature names: drop, gap, booter, table, whoops, pipe, garden, ladder, ford, stairs.
const COURSES = [
  { name: 'Pine Hollow', place: 'British Columbia, Canada', about: 'Fast forest singletrack with friendly tabletops and one creek crossing.', diff: 1, seed: 11, len: 2200, twist: 1, steep: .2, cliffs: .1, splits: [[560, 840, 1], [1420, 1690, -1]], run: ['table', 'whoops', 'ford', 'drop', 'table', 'ladder'], every: 105,
    skill: .88, time: 0, weather: 0, fog: 0xf3d9b0, a: 0x6f9a3c, b: 0x4c7d38, rock: 0x8d8377, dirt: 0xb0764a, peak: 0x6c86a8, soft: 'grass', tuft: 0x86ad4a, tufts: 1150, scen: ['pine', 'pine', 'pine', 'leafy', 'rock'], density: 90 },
  { name: 'Red Mesa', place: 'Utah, USA', about: 'Exposed sandstone ridges, big drops and your first canyon gap.', diff: 2, seed: 29, len: 2500, twist: 1.1, steep: .21, cliffs: .5, splits: [[700, 980, -1], [1720, 2000, 1]], run: ['drop', 'table', 'gap', 'pipe', 'drop', 'booter', 'whoops'], every: 95,
    skill: .91, time: 2, weather: 0, fog: 0xf5b98a, a: 0xd9834a, b: 0xc2653a, rock: 0xa84a30, dirt: 0xd39a68, peak: 0xb06058, soft: 'sand', tuft: 0xcdb068, tufts: 170, scen: ['cactus', 'rock', 'spire', 'bush', 'bush'], density: 60 },
  { name: 'Whitefang', place: 'Swiss Alps, Switzerland', about: 'Snow and ice, a natural halfpipe and goats with no road sense.', diff: 3, seed: 47, len: 2700, twist: 1.2, steep: .22, cliffs: .3, goats: 4, splits: [[620, 900, 1], [1500, 1790, -1]], run: ['pipe', 'drop', 'ladder', 'whoops', 'booter', 'gap', 'table'], every: 88,
    skill: .94, time: 1, weather: 1, fog: 0xd9d2e2, a: 0xf2f0fa, b: 0xd5dcf2, rock: 0x6d6a86, dirt: 0xa7a2ae, peak: 0x6a7090, soft: 'snow', tuft: 0xb59a6a, tufts: 110, scen: ['snowpine', 'snowpine', 'snowpine', 'rock'], density: 85 },
  { name: 'Cerro Alto', place: 'Valparaíso, Chile', about: 'Urban downhill: stairways, alleys and ramps between painted houses.', diff: 4, seed: 63, len: 2300, twist: 1.05, steep: .22, cliffs: -1, goats: 0, splits: [], town: 1, run: ['stairs', 'table', 'stairs', 'drop', 'booter', 'stairs', 'gap', 'ladder'], every: 72,
    skill: .96, time: 0, weather: 0, fog: 0xf0dcc8, a: 0xb9a48c, b: 0x9c8b78, rock: 0x8a7a6c, dirt: 0xb8aa98, peak: 0x8a93a6, soft: 'cobble', trail: 'cobble', tuft: 0x8fa050, tufts: 90, scen: ['house', 'house', 'bush', 'leafy'], density: 22 },
  { name: 'Monsoon Gorge', place: 'Meghalaya, India', about: 'Rainforest mud, river crossings and long timber bridges in the wettest hills on Earth.', diff: 5, seed: 85, len: 2850, twist: 1.3, steep: .22, cliffs: .4, splits: [[900, 1190, 1], [2020, 2300, -1]], run: ['ford', 'ladder', 'drop', 'garden', 'gap', 'ford', 'booter', 'ladder', 'whoops'], every: 74,
    skill: .98, time: 0, weather: 2, fog: 0xc8d8c0, a: 0x3f7a34, b: 0x2c5c2c, rock: 0x5c5f50, dirt: 0x8a5a38, peak: 0x40705a, soft: 'grass', tuft: 0x5c9a3c, tufts: 800, water: 1, scen: ['palm', 'palm', 'fern', 'fern', 'fern', 'fern', 'leafyG', 'rock'], density: 140 },
  { name: 'Cinder Peak', place: 'Danakil, Ethiopia', about: 'Black ash and rivers of lava. Clear the gaps or cook.', diff: 6, seed: 104, len: 2900, twist: 1.2, steep: .235, cliffs: .5, rollers: 4, goats: 0, splits: [[1180, 1460, 1]], run: ['drop', 'gap', 'whoops', 'gap', 'booter', 'garden', 'gap', 'table', 'pipe'], every: 70,
    skill: 1, time: 1, weather: 1, fog: 0x8f7f7c, a: 0x2e2c33, b: 0x1b1a20, rock: 0x2b282e, dirt: 0x4b464a, peak: 0x5a3f44, soft: 'sand', lava: 1, air: 'ember', tuft: 0x8a7a50, tufts: 60, scen: ['rock', 'rock', 'dead', 'spireB', 'rock'], density: 55 },
  { name: 'The Guillotine', place: 'Southern Alps, New Zealand', about: 'Slate slabs, golden tussock and the steepest drops on tour.', diff: 7, seed: 131, len: 3000, twist: 1.25, steep: .25, cliffs: .8, goats: 3, splits: [[1300, 1590, -1]], run: ['drop', 'booter', 'garden', 'gap', 'drop', 'ladder', 'gap', 'booter', 'whoops', 'drop'], every: 64,
    skill: 1.02, time: 1, weather: 1, fog: 0xcfd6da, a: 0x9a8c5c, b: 0x737a4c, rock: 0x565e66, dirt: 0x8a8680, peak: 0x5c6c7c, soft: 'grass', trail: 'slate', tuft: 0xb49a5e, tufts: 1000, scen: ['slab', 'slab', 'rock', 'bush', 'pine'], density: 60 },
  { name: 'Roof of the World', place: 'Himalaya, Nepal. Championship final', about: 'From summit snow to a floodlit stadium, with everything the tour has thrown at you.', diff: 8, seed: 172, len: 3500, twist: 1.2, steep: .245, cliffs: .7, goats: 2, rollers: 3, splits: [[1500, 1790, 1]], final: 1, run: ['drop', 'pipe', 'booter', 'gap', 'garden', 'ladder', 'booter', 'whoops', 'gap', 'drop', 'table', 'ford', 'gap'], every: 58,
    skill: 1.035, time: 2, weather: 0, fog: 0xd8c0c0, a: 0xb89868, b: 0x9a7a54, rock: 0x7a6e6a, dirt: 0x94806f, peak: 0x6a7498, soft: 'sand', air: 'powder', tuft: 0xb8a860, tufts: 380, scen: ['rock', 'slab', 'bush', 'flag'], density: 60,
    zones: [[0, 0xf4f4fc, 0xdfe4f4, ['snowpine', 'rock', 'slab']], [950, 0xb89868, 0x9a7a54, ['rock', 'slab', 'bush', 'flag']], [2350, 0x7f9a48, 0x5f8040, ['pine', 'leafy', 'rock', 'flag']]] }
];

const CH = 64;               // chunk length in metres
const RAIL = 5;              // flat verge beside the trail before the hillside starts
let C, R;                    // current course and its generated content
let ST = 1;                  // bends and bumps are stretched this much on rally stages, to suit the speed

const cx = d => sm(30, 170, d) * C.twist * ST * (42 * Math.sin(d / (95 * ST) + C.p1) + 13 * Math.sin(d / (41 * ST) + C.p2));
const bend = d => -sm(30, 170, d) * C.twist / ST * (42 / 9025 * Math.sin(d / (95 * ST) + C.p1) + 13 / 1681 * Math.sin(d / (41 * ST) + C.p2));
const wid = d => 6.6 + (C.wide || 0) - (C.diff - 1) * .12 + 1.3 * Math.sin(d / 70 + C.p2) + 4 * (1 - sm(20, 90, d)) + 4 * sm(C.len - 60, C.len, d);
let WALT = 3.8, FORK = 80;   // half width of a shortcut, and how long it takes to split off
function alt(d) { for (const s of C.splits) if (d > s[0] && d < s[1]) return 27 * s[2] * sm(s[0], s[0] + FORK, d) * (1 - sm(s[1] - FORK, s[1], d)); return 0; }
const tan = (f, d) => (f(d + 1) - f(d - 1)) / 2;
// how the hillside behaves on each side: +1 rises, -1 is a cliff
function side(d, right) {
  const v = cl(Math.sin(d / 125 + C.p1 + (right ? 0 : 2.6)) * 2.4 + 1.25 - C.cliffs, -1, 1);
  return mix(1, v, sm(70, 150, d) * (1 - sm(C.len - 160, C.len - 60, d)));
}
const base2 = d => -C.steep * d + 5 * Math.sin(d / (46 * ST) + C.p1) + 1.1 * Math.sin(d / (17 * ST));
function base(d) {
  let y = mix(-.05 * d, base2(d), sm(0, 90, d));
  if (d > C.len) y = mix(y, base2(C.len) - .06 * (d - C.len), sm(0, 60, d - C.len));
  for (const l of R.falls) { if (d <= l.a) break; y -= l.h * sm(l.a, l.a + l.run, d); }
  return y;
}
const lump = (x, d) => Math.sin(x * .31 + d * .11) * Math.sin(d * .23 - x * .07) + .6 * Math.sin(x * .13 - d * .17 + 2);
const featsAt = d => R.featAt[Math.floor(d / CH)];
const inChasm = d => { const L = featsAt(d); if (L) for (const f of L) if (f.t === 'gap' && d > f.g0 - 1 && d < f.g1 + 1) return f; return null; };

const S = { y: 0, td: 0, over: 0, cliff: 0 };   // last ground sample, reused to avoid garbage
function ground(x, d) {
  const off = x - cx(d), al = alt(d), w = wid(d);
  let td = Math.abs(off) - w, y = base(d);
  if (al) td = Math.min(td, Math.abs(off - al) - WALT);
  y += .4 * sm(-2, 1.5, td) + sm(0, 9, td) * lump(x, d) * (C.town ? .35 : 1.1);
  y -= cl(off, -w - 2, w + 2) * cl(bend(d) * 20, -.3, .3) * (1 - sm(C.len - 40, C.len, d));       // banked corners
  if (Math.abs(al) > 12) { const m = cl((off / al - .32) / .5, 0, 1), k = Math.sin(Math.PI * m); y += k * k * 5 * (Math.abs(al) - 12) / 15; }
  const hi = Math.max(w, al ? al + WALT : -99) + RAIL, lo = Math.min(-w, al ? al - WALT : 99) - RAIL;
  let b = 0, s = 1;
  if (off > hi) { b = off - hi; s = side(d, true); } else if (off < lo) { b = lo - off; s = side(d, false); }
  if (b) { const f = b < 14 ? b * b * .04 : 7.84 + (b - 14) * 1.12; y += s > 0 ? s * Math.min(f, 34) * (C.town ? .55 : 1) : s * f * 1.6; }
  S.zone = null; const L = featsAt(d);
  if (L) for (const f of L) if (d > f.a && d < f.b) {
    const u = d - f.a, n = f.b - f.a, env = sm(0, 6, u) * sm(0, 6, n - u);
    if (f.t === 'whoops') y += .75 * (.5 - .5 * Math.cos(u / 9 * 6.2832)) * sm(3, 0, td) * env;
    else if (f.t === 'rollers') y += 1.35 * (.5 - .5 * Math.cos(u / (C.car ? 36 : 18) * 6.2832)) * sm(3, 0, td) * env;
    else if (f.t === 'pipe') { const q = cl(Math.abs(off) / w, 0, 1.25); y += q * q * (C.board ? 4.2 : 2.6) * sm(0, 22, u) * sm(0, 22, n - u); }
    else if (f.t === 'ford') { y -= .95 * env; S.zone = f; }
    else if (f.t === 'garden' || f.t === 'stairs') S.zone = f;
    else if (f.t === 'gap' && d > f.g0 && d < f.g1) { y -= f.deep * sm(f.g0, f.g0 + 1.6, d) * (1 - sm(f.g1 - 1.6, f.g1, d)); S.zone = f; }
  }
  S.y = y; S.td = td; S.over = b; S.cliff = s < -.3 ? 1 : 0;
  return y;
}
const rampX = (r, d) => cx(d) + r.off + (r.alt ? alt(d) : 0);
const PROF = { kick: t => t * t, table: t => t < .4 ? Math.pow(t / .4, 1.7) : t < .58 ? 1 : 1 - sm(.58, 1, t), ladder: t => sm(0, .28, t), rail: t => sm(0, .22, t) };
function topOf(r, t, g) { return r.t === 'bridge' ? mix(r.y0, r.y1, t) : g + r.h * PROF[r.t](t); }
// ground plus timber. yh = the rider's height: you can pass underneath a ladder or bridge.
function surface(x, d, yh = 1e9) {
  let y = ground(x, d);
  S.ramp = 0; S.rail = null;
  const list = R.rampAt[Math.floor(d / CH)];
  if (list) for (const r of list) {
    const t = (d - r.d) / r.len;
    if (t >= 0 && t <= 1 && Math.abs(x - rampX(r, d)) < r.w / 2) { const h = topOf(r, t, S.y); if ((r.t === 'ladder' || r.t === 'bridge' || r.t === 'rail') && yh < h - .8) continue; if (h > y) { y = h; S.ramp = r.t === 'kick' ? t : .01; S.rail = r.t === 'rail' ? r : null; if (r.t === 'bridge') S.zone = null; } }
  }
  return S.y = y;
}
function palette(d, A, B) {        // the final changes ground colour on the way down
  if (!C.zones) { A.copy(lin(C.a)); B.copy(lin(C.b)); return; }
  A.copy(lin(C.zones[0][1])); B.copy(lin(C.zones[0][2])); for (let i = 1; i < C.zones.length; i++) { const k = sm(C.zones[i][0] - 130, C.zones[i][0] + 130, d); A.lerp(lin(C.zones[i][1]), k); B.lerp(lin(C.zones[i][2]), k); }
}
const plants = d => { if (!C.zones) return C.scen; let s = C.zones[0][3]; for (const z of C.zones) if (d > z[0]) s = z[3]; return s; };

// ---- course content -----------------------------------------------------
const PAINT_HOUSE = [0xe8c15a, 0xd9694a, 0x5aa6b8, 0xe89aa0, 0x86b070, 0xf2ead8, 0x7a86c8, 0xe08a3a];
function plan(r) {                 // lay the feature list down the hill, clear of the shortcuts
  const G = C.diff; let d = 200, i = 0;
  const LEN = { drop: 18, gap: 62, booter: 120, table: 34, whoops: 63, pipe: 120, garden: 62, ladder: 54, ford: 18, stairs: 46, line: 200, rail: 54, rollers: C.car ? 144 : 90 }, far = C.car ? 48 : 0;
  while (i < 60) {
    const t = C.run[i % C.run.length], n = LEN[t]; if (d + n > C.len - 130) break;
    const s = C.splits.find(s => d + n + 25 > s[0] && d < s[1] + 20); if (s) { d = s[1] + 22; continue; }
    const f = { t, a: d, b: d + n, c0: d - 14, c1: d + n + 16, off: 0 }; R.feats.push(f);
    if (t === 'drop') { const h = 5 + G * .55; f.b = d + 4 + h * .95; R.falls.push({ a: d, h, run: 4 + h * .95 }); f.c0 = d - 24; f.c1 = d + 58 + far; }
    if (t === 'gap') { const L = (13 + G * 2.1) * (C.car ? 1.2 : 1); f.s = r() < .5 ? -1 : 1; f.g0 = d + 10; f.g1 = f.g0 + L; f.b = f.g1 + 2; f.deep = C.lava ? 4 : 11; f.off = -f.s * 1.5; R.falls.push({ a: f.g0, h: 2.6, run: L }); f.c0 = d - 48 - far; f.c1 = f.g1 + 44 + far; }
    if (t === 'booter') { f.off = (r() - .5) * 3; const h = 6 + G * .6; R.falls.push({ a: d + 26, h, run: 24 }); f.c0 = d - 45; f.c1 = d + 112 + far; }
    if (t === 'ladder') f.off = (r() < .5 ? -1 : 1) * 2.4;
    if (t === 'line') { f.off = (r() - .5) * 2; f.c0 = d - 30; f.c1 = d + 236; for (let k = 0; k < 3; k++) R.falls.push({ a: d + 78 * k + 18, h: 2.6 + G * .15, run: 36 }); }
    if (t === 'rail') { f.off = (r() < .5 ? -1 : 1) * 2.2; f.c0 = d - 28; }
    if (t === 'table') { f.off = (r() - .5) * 2; f.c1 = d + 70 + far; }
    d = f.c1 + C.every * (.55 + r() * .5) - 20; i++;
  }
  R.falls.sort((a, b) => a.a - b.a);
  for (const f of R.feats) for (let k = Math.floor((f.a - 2) / CH); k <= Math.floor((f.b + 2) / CH); k++) (R.featAt[k] = R.featAt[k] || []).push(f);
}
function generate(i, sport, rush) {
  C = sport === 2 ? rally(COURSES[i], i) : sport ? winter(COURSES[i], i) : COURSES[i]; ST = C.st || 1; WALT = C.car ? 5.4 : 3.8; FORK = C.car ? 150 : 80; const r = rng(C.seed); C.p1 = r() * 6; C.p2 = r() * 6;
  R = { ramps: [], rampAt: {}, obs: {}, scen: {}, picks: [], goats: [], fans: [], feats: [], featAt: {}, falls: [] };
  plan(rng(C.seed + 3));
  const at = (map, d, v) => (map[Math.floor(d / CH)] = map[Math.floor(d / CH)] || []).push(v);
  const wood = o => { if (C.car && o.t !== 'bridge') { if (o.t === 'kick' && !o.gap) { o.len *= 1.5; o.h *= .62; } o.w = o.gap ? o.w - 1.8 : o.alt ? 7.5 : Math.max(o.w, 9.5); } R.ramps.push(o); for (let k = Math.floor(o.d / CH); k <= Math.floor((o.d + o.len) / CH); k++) (R.rampAt[k] = R.rampAt[k] || []).push(o); return o; };
  const ramp = (d, off, isAlt, h = 2.5) => wood({ t: 'kick', d, off, alt: isAlt, h, len: 9, w: isAlt ? 5 : 5.4 });
  const obst = (type, d, off, a = 0) => { if (inChasm(d)) return; if (C.car && type === 'log') return coins(d, off); const x = cx(d) + a + off; at(R.obs, d, { type, d, x, y: ground(x, d), r: type === 'log' ? 2.6 : 1.05, h: type === 'log' ? .75 : 1.2, rot: type === 'log' ? -Math.atan(tan(cx, d)) : r() * 6 }); };
  const pick = (kind, d, off, a = 0, up = .9) => { if (C.car && kind === 'can') kind = 'bottle'; const x = cx(d) + a + off; R.picks.push({ kind, d, x, y: surface(x, d) + up, on: true }); };
  const coins = (d, off, isAlt, up, step = 3.2) => { for (let k = 0; k < 5; k++) pick('coin', d + k * step, off, isAlt ? alt(d + k * step) : 0, up ? .9 + up * Math.sin((k + .5) / 5 * Math.PI) : .9); };
  for (const f of R.feats) {
    const G = C.diff, n = f.b - f.a;
    if (f.t === 'gap') {
      wood({ t: 'kick', gap: 1, d: f.a, off: f.off, h: 2.1 + G * .09, len: 10, w: 2 * wid(f.a) - 5.4 });
      const bo = f.s * (wid(f.a) - (C.car ? 2.3 : 1.3)), b = wood({ t: 'bridge', d: f.g0 - 3, off: bo, h: 0, len: f.g1 - f.g0 + 6, w: C.car ? 4.4 : 2.8 }); b.y0 = ground(cx(b.d) + bo, b.d) + .12; b.y1 = ground(cx(b.d + b.len) + bo, b.d + b.len) + .12;
      const m = (f.g0 + f.g1) / 2, y0 = b.y0 + 3.2; for (let k = 0; k < 5; k++) { const d = f.g0 - 1 + k * (f.g1 - f.g0 + 6) / 4; R.picks.push({ kind: 'coin', d, x: cx(d) + f.off, y: mix(y0 + .6, b.y1 + 1.6, k / 4) + 1.4 * Math.sin(k / 4 * Math.PI), on: true }); }
    }
    if (f.t === 'booter') { wood({ t: 'kick', d: f.a, off: f.off, h: 3.2 + G * .16, len: 13, w: 6.6 }); coins(f.a + 24, f.off, false, 5, 5); }
    if (f.t === 'table') { wood({ t: 'table', d: f.a, off: f.off, h: 2.3 + G * .1, len: 32, w: 6.4 }); }
    if (f.t === 'ladder') { wood({ t: 'ladder', d: f.a, off: f.off, h: 2.4 + G * .1, len: n, w: 2.7 }); coins(f.a + 18, f.off, false, 0, 6); pick('bottle', f.b - 5, f.off); }
    const rail = (d, off, len) => { wood({ t: 'rail', d, off, h: 1.15, len, w: 2 }); };
    if (f.t === 'line') for (let k = 0; k < 3; k++) { const o = f.off * (k % 2 ? -1 : 1); wood({ t: 'kick', d: f.a + 78 * k, off: o, h: 2 + k * .45 + G * .07, len: 10, w: 6.4 }); coins(f.a + 78 * k + 22, o, false, 3.5, 5); }
    if (f.t === 'rail') { rail(f.a, f.off, 30); rail(f.a + 22, -f.off, 30); coins(f.a + 10, f.off, false, 0, 4.4); }
    if (f.t === 'stairs' && C.board) rail(f.a + 2, wid(f.a) * .45, 40);
    if (f.t === 'rollers') coins(f.a + 9, 0, false, 0, 18);
    if (f.t === 'garden') for (let k = 0; k < 20 + G; k++) { const d = f.a + r() * n, x = cx(d) + (r() * 2 - 1) * wid(d); at(R.scen, d, { type: 'rock', d, x, y: ground(x, d) - .28, s: .3 + r() * .25, rot: r() * 6 }); }
    if (f.t === 'garden') { obst('boulder', f.a + n * .35, 2.6 - r() * 5); obst('boulder', f.a + n * .8, 2.6 - r() * 5); }
    if (f.t === 'pipe') { coins(f.a + 30, wid(f.a + 30) * .7); coins(f.a + 70, -wid(f.a + 70) * .7); }
    if (['gap', 'booter', 'drop'].includes(f.t)) for (const s of [-1, 1]) for (const k of [-8, 6]) { const d = f.a + k, x = cx(d) + s * (wid(d) + 1.6); at(R.scen, d, { type: 'flag', d, x, y: ground(x, d) - .1, s: 1, rot: s > 0 ? 0 : 3.14, tint: k < 0 ? 0xffe14a : 0xff5a36 }); }
  }
  for (const f of R.feats) if (f.t === 'gap') { f.y0 = ground(cx(f.g0 - 1), f.g0 - 1); f.y1 = ground(cx(f.g1 + 1), f.g1 + 1); }
  const busy = d => R.feats.find(f => d > f.c0 && d < f.c1), split = d => C.splits.some(s => d > s[0] && d < s[1]);
  let d = 100, n = 0;
  while (d < C.len - 90) {
    const f = busy(d); if (f) { d = f.c1 + 2; continue; }
    const next = R.feats.find(q => q.c0 > d), room = (next ? next.c0 : C.len - 90) - d, w = wid(d) - 2, s = r() < .5 ? -1 : 1; let k = n === 0 ? 9.5 : r() * 10; const G = C.diff, gapy = (36 - G * 1.6) * (C.car ? 1.7 : 1);
    if (k < (C.board ? 4.2 : 2.2) && room > 85) { ramp(d, s * r() * w * .45, false, 2 + r() * 1.1); const o = R.ramps[R.ramps.length - 1]; coins(d + 24, o.off, false, 1.5); d += C.car ? 120 : 84; }
    else if (k < 4.8 + G * .12) { obst('boulder', d, s * w * (.3 + r() * .6)); if (r() < .4 + G * .06) obst('boulder', d + 10, -s * w * r()); coins(d, -s * w * .6); d += gapy; }
    else if (C.board && k < 6.2 && room > 50) { const o = s * (w - 1.5) * r(); wood({ t: 'rail', d, off: o, h: 1.15, len: 24 + r() * 14, w: 2 }); coins(d + 9, o, false, 0, 4); d += 56; }
    else if (k < 6.6) { obst('log', d, s * (w - 2) * r()); d += gapy; }
    else if (k < 7.6) { pick('can', d, s * w * r()); d += 26; }
    else if (k < 8.9) { pick('bottle', d, s * w * r()); d += 26; }
    else { coins(d, s * w * r()); d += 32; }
    n++;
  }
  for (const [a, b] of C.splits) {           // shortcut lines: tighter, richer, riskier
    const m = (a + b) / 2;
    coins(a + FORK + 2, 0, true); pick('bottle', a + FORK + 24, 0, alt(a + FORK + 24)); ramp(m - 16, 0, true, 3); coins(m + 8, 0, true, 2.4);
    obst('boulder', b - FORK - 12, 2.4, alt(b - FORK - 12)); pick('can', b - FORK - 8, -1.5, alt(b - FORK - 8));
  }
  const gem = rng(C.seed + 77), gems = rush ? 11 : 3;          // time crystals: their own dice, so nothing else on the map moves
  for (let k = 0; k < gems; k++) for (let q = 0; q < 8; q++) { const gd = C.len * (.14 + .78 * (k + gem()) / gems), off = (gem() * 2 - 1) * (wid(gd) - 2.5), x = cx(gd) + off; if (inChasm(gd) || inChasm(gd + 6) || [-1, 0, 1].some(c => (R.obs[Math.floor(gd / CH) + c] || []).some(o => Math.abs(o.d - gd) < 9 && Math.abs(o.x - x) < 3))) continue; pick('crystal', gd, off, 0, 1); break; }
  const walkers = (n, kind) => { for (let k = 0; k < n; k++) { let gd = C.len * (.25 + .65 * (k + r() * .6) / n), f; for (let q = 0; q < 5 && (f = busy(gd)); q++) gd = f.c1 + 6; R.goats.push({ kind, d: gd, ph: r() * 6 }); } };
  walkers(C.goats == null ? 2 : C.goats, 'goat'); walkers(C.rollers || 0, 'boulder');
  const chunks = Math.ceil((C.len + 330) / CH);
  if (C.town) for (let q = -20; q < C.len + 300; q += 8.6) for (const s of [-1, 1]) { const dd = q + r(), x = cx(dd) + s * (wid(dd) + 6.4 + r() * 1.5); if (dd > C.len - 20 && dd < C.len + 40 || inChasm(dd) || inChasm(dd - 5) || inChasm(dd + 5)) continue; const y = Math.min(ground(x, dd), ground(x - s * 3, dd)); at(R.scen, dd, { type: r() < .5 ? 'house' : 'houseB', d: dd, x, y: y - .2, s: .92 + r() * .16, rot: -Math.atan(tan(cx, dd)) + (s > 0 ? -1.5708 : 1.5708), tint: PAINT_HOUSE[Math.floor(r() * 8)] }); at(R.obs, dd, { hidden: true, type: 'house', d: dd, x: x + s * .4, y, r: 3.3, h: 6 }); }
  for (let c = -1; c < chunks; c++) for (let k = 0; k < C.density; k++) {
    const dd = (c + r()) * CH, x = cx(dd) + (r() - .5) * 132, set = plants(dd), type = set[Math.floor(r() * set.length)], big = type.startsWith('spire'), sc = big ? .7 + r() * .9 : type === 'slab' ? .8 + r() * 1.3 : .7 + r() * .75;
    const y = ground(x, dd); if (S.td < (big ? 9 : type === 'house' ? 19 : 2.6) + (SOLID[type] || 0) || C.town && S.td < 13 || S.td < 7 && r() < .45 || (dd < 20 && S.td < 16) || inChasm(dd)) continue;
    const o = { type, d: dd, x, y: y - .15, s: type === 'house' ? 1 : sc, rot: type === 'flag' || type === 'house' ? (x > cx(dd) ? -1.57 : 1.57) : r() * 6 }; if (type === 'house') o.tint = PAINT_HOUSE[Math.floor(r() * 8)]; if (type === 'flag') o.tint = PAINT_HOUSE[Math.floor(r() * 8)]; at(R.scen, dd, o);
    if (SOLID[type]) at(R.obs, dd, { hidden: true, type, d: dd, x, y, r: SOLID[type] * o.s, h: 3 });
  }
  const crowd = (a, b, n) => { for (let k = 0; k < n; k++) { const dd = mix(a, b, r()), s = r() < .5 ? -1 : 1, x = cx(dd) + s * (wid(dd) + 2.4 + r() * 2.2); at(R.scen, dd, { type: 'fan', d: dd, x, y: ground(x, dd), s: .95 + r() * .2, rot: s > 0 ? 1.57 : -1.57, tint: [0xff5a36, 0xffe14a, 0x5fe0c0, 0x5a8cff, 0xffffff, 0xd070e0][Math.floor(r() * 6)] }); } };
  if (C.board) for (let q = 60; q < C.len - 30; q += 44) for (const s of [-1, 1]) { const x = cx(q) + s * (wid(q) + 1.3); if (!inChasm(q)) at(R.scen, q, { type: 'flag', d: q, x, y: ground(x, q) - .1, s: .8, rot: s > 0 ? 0 : 3.14, tint: s > 0 ? 0xff3a30 : 0x2a6af0 }); }
  const K = C.final ? 2 : 1; crowd(4, 34, 30 * K); crowd(C.len - 45 * K, C.len + 26, 55 * K);
  for (const o of R.ramps) if (!o.alt && o.t !== 'bridge') crowd(o.d - 6, o.d + 1, 4 * K);
  if (C.final) for (let q = 0; q < 7; q++) for (const s of [-1, 1]) { const dd = C.len - 170 + q * 32, x = cx(dd) + s * (wid(dd) + 6.5); at(R.scen, dd, { type: 'tower', d: dd, x, y: ground(x, dd) - .3, s: 1, rot: s > 0 ? -1.57 : 1.57 }); }
}

// ---- terrain chunks -----------------------------------------------------
const COLS = []; for (let o = -92; o < -40; o += 8.6) COLS.push(o); for (let o = -40; o <= 40; o += 2) COLS.push(o); for (let o = 48.6; o < 101; o += 8.6) COLS.push(o);
const ROW = 2;
let GRASS = 1;                // set by the graphics level
function buildChunk(c) {
  const g = new THREE.Group(), rows = CH / ROW + 1, nc = COLS.length;
  const p = new Float32Array(rows * nc * 3), nm = new Float32Array(rows * nc * 3), cc = new Float32Array(rows * nc * 3), tr = new Float32Array(rows * nc), idx = [];
  const A = new THREE.Color(), B = new THREE.Color();
  let i = 0;
  for (let j = 0; j < rows; j++) {
    const d = c * CH + j * ROW, mx = cx(d); palette(d, A, B);
    for (let k = 0; k < nc; k++, i++) {
      const x = mx + COLS[k], y = ground(x, d); tr[i] = S.td;
      const nx = ground(x - .7, d) - ground(x + .7, d), nd = ground(x, d - .7) - ground(x, d + .7), l = 1 / Math.hypot(nx, 1.4, nd);
      p.set([x, y, -d], i * 3); nm.set([nx * l, 1.4 * l, -nd * l], i * 3);
      col.copy(A).lerp(B, cl(.5 + .5 * lump(x * .7, d * .6), 0, 1));
      cc.set([col.r, col.g, col.b], i * 3);
      if (j && k) { const a = i - nc - 1, b = i - nc, e = i - 1; idx.push(a, b, i, a, i, e); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nm, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cc, 3)); geo.setAttribute('tr', new THREE.BufferAttribute(tr, 1)); geo.setIndex(idx);
  const t = new THREE.Mesh(geo, terrMat); t.receiveShadow = true; g.add(t); g.own = [geo];
  foliage(c, g);
  const by = {}; const add = o => (by[o.type] = by[o.type] || []).push(o);
  (R.scen[c] || []).forEach(add); (R.obs[c] || []).forEach(o => o.hidden || add(o));
  for (const type in by) {
    const L = by[type], im = new THREE.InstancedMesh(GEO[type], propMat, L.length);
    L.forEach((o, q) => {
      const s = o.s || 1; im.setMatrixAt(q, m4.compose(v1.set(o.x, o.y, -o.d), qt.setFromAxisAngle(UP, o.rot), v2.set(s, s, s)));
      im.setColorAt(q, lin(o.tint || (type === 'rock' ? C.rock : 0xffffff)));
    });
    im.frustumCulled = false; im.receiveShadow = true; im.kind = type; g.add(im); g.own.push(im);
  }
  for (const f of R.feats) if (Math.floor(f.a / CH) === c) extras(f, g);
  for (const r of R.ramps) if (Math.floor(r.d / CH) === c) { const m = rampMesh(r); g.add(m); g.own.push(m.geometry); }
  return g;
}

function extras(f, g) {          // water, lava and steps that belong to a trail feature
  if (f.t === 'stairs') {
    const L = []; for (let d = f.a; d < f.b; d += 1.15) L.push(d); const im = new THREE.InstancedMesh(GEO.step, propMat, L.length);
    L.forEach((d, i) => { const x = cx(d), w = wid(d); im.setMatrixAt(i, m4.compose(v1.set(x, ground(x, d) - .1, -d), qt.setFromAxisAngle(UP, -Math.atan(tan(cx, d))), v2.set(w * 1.96, 1, 1.75))); im.setColorAt(i, lin(i % 2 ? 0xb3a591 : 0x968975)); });
    im.frustumCulled = false; im.near = im.receiveShadow = true; g.add(im); g.own.push(im); return;
  }
  const lava = f.t === 'gap' && C.lava; if (f.t !== 'ford' && !(f.t === 'gap' && (C.lava || C.water || C.final))) return;
  const a = f.t === 'ford' ? f.a : f.g0, b = f.t === 'ford' ? f.b : f.g1, drop = f.t === 'ford' ? .46 : f.deep * (lava ? .5 : .62), p = [], c = [], q = [], K = lin(lava ? 0xff4a0c : C.water ? 0x5a7a5c : 0x4a7f90), N = 6, M = 12;
  const P = (i, j) => { const d = mix(a, b, i / N), o = mix(-46, 46, j / M); return [cx(d) + o, base(d) - drop - cl(o, -8, 8) * cl(bend(d) * 20, -.3, .3), -d]; };
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const e = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i, j), P(i + 1, j + 1), P(i + 1, j)], k = lava ? .55 + .7 * Math.abs(Math.sin(i * 2.3 + j * 1.7)) : 1; for (const v of e) { p.push(...v); c.push(K.r * k, K.g * k * k, K.b * k); q.push(lava ? .5 : .07, lava ? 3 : 0, 0, lava ? 1 : .35); } }
  const m = new THREE.Mesh(build(p, null, c, q), lava ? lavaMat : waterMat); g.add(m); g.own.push(m.geometry);
}
function detail(c, g, d) {        // full models, shadows and reflections only near the player
  const gap = Math.max(c * CH - d, d - (c + 1) * CH), n = gap < 42; if (g.close === n && g.mid === gap < 75) return; g.close = n; g.mid = gap < 75;
  for (const m of g.children) { if (m.kind) { m.geometry = n ? GEO[m.kind] : FAR[m.kind]; m.castShadow = n; if (n) m.layers.enable(1); else m.layers.disable(1); } else if (m.near) m.visible = g.mid; }
}
function foliage(c, g) {          // grass tufts and loose stones beside the trail
  const r = rng(C.seed * 991 + c);
  for (const [type, n, mat, tint] of [['tuft', C.tufts * GRASS, tuftMat, C.tuft], ['pebble', 130 * GRASS + 30, propMat, C.rock]]) {
    const L = [], T = lin(tint); for (let k = 0; k < n; k++) { const d = (c + r()) * CH, u = r() * 2 - 1, x = cx(d) + Math.sign(u) * (type === 'tuft' ? 3 + 27 * Math.abs(u) : 14 * Math.abs(u)), y = ground(x, d), td = S.td, q = r(), s = r(); if (type === 'tuft' ? td < .25 || S.over > 14 : td < -2.5) continue; if (inChasm(d)) continue; L.push([x, y, d, .7 + s * .9, q * 6, .75 + q * .5]); }
    if (!L.length) continue; const im = new THREE.InstancedMesh(GEO[type], mat, L.length); L.forEach((o, i) => { im.setMatrixAt(i, m4.compose(v1.set(o[0], o[1] - .02, -o[2]), qt.setFromAxisAngle(UP, o[4]), v2.set(o[3], o[3], o[3]))); im.setColorAt(i, col.copy(T).multiplyScalar(o[5])); });
    im.frustumCulled = false; im.receiveShadow = true; im.near = true; g.add(im); g.own.push(im);
  }
}
function rampMesh(r) {
  const p = [], c = [], pm = [], snow = C.board && (r.t === 'kick' || r.t === 'table'), bar = r.t === 'rail', high = bar || r.t === 'ladder' || r.t === 'bridge', N = Math.max(8, Math.ceil(r.len / (high ? .9 : 1.1))), wood = snow ? [0xdfe8fb, 0xcbd9f4] : bar ? [0xffd21f, 0xff5a36] : [0xc98d55, 0xb87a45], under = snow ? 0x9fb4dc : bar ? 0x5a6274 : 0x8a5632, hw = bar ? .2 : r.w / 2;
  const q = (a, b, e, f, color) => { const L = lin(color); for (const v of [a, b, e, a, e, f]) { p.push(...v); bar ? pm.push(.25, .6, 0, 0) : pm.push(.7, 0, 0, .8); c.push(L.r, L.g, L.b); } };
  const pt = (k, s, top) => { const t = cl(k / N, 0, 1), d = r.d + t * r.len, x = rampX(r, d) + s * hw, g = ground(x, d), y = topOf(r, t, ground(rampX(r, d), d)); return [x, top ? (high ? y : g + (y - ground(rampX(r, d), d))) + .03 : high ? y - .16 : g - .4, -d]; };
  for (let k = 0; k < N; k++) {
    const kick = r.t === 'kick', e = high && !bar ? .88 : 1;
    q(pt(k, -1, 1), pt(k, 1, 1), pt(k + e, 1, 1), pt(k + e, -1, 1), kick && k === N - 1 || r.t === 'ladder' && k > N - 3 ? 0xffe14a : kick && k === N - 2 ? 0xff5a36 : wood[bar ? k >> 2 & 1 : k % 2]);
    q(pt(k, 1, 0), pt(k + e, 1, 0), pt(k + e, 1, 1), pt(k, 1, 1), under); q(pt(k + e, -1, 0), pt(k, -1, 0), pt(k, -1, 1), pt(k + e, -1, 1), under);
    if (high && k % 5 === 2) for (const s of [-.85, .85]) { const a = pt(k, s, 0), g = ground(a[0], -a[2]); if (a[1] - g < .3 || a[1] - g > 9 && r.t === 'bridge' && k !== 2) continue; const z = .09, P4 = (dx, dz, y) => [a[0] + dx, y, a[2] + dz]; for (const [i, j] of [[-z, z], [z, z], [z, -z], [-z, -z]].map((e, n, A) => [e, A[(n + 1) % 4]])) q(P4(...i, g - .3), P4(...j, g - .3), P4(...j, a[1]), P4(...i, a[1]), 0x6d4227); }
  }
  q(pt(N, 1, 0), pt(N, -1, 0), pt(N, -1, 1), pt(N, 1, 1), under);
  const m = new THREE.Mesh(build(p, null, c, pm), propMat); m.layers.enable(1); m.castShadow = m.receiveShadow = true; return m;
}

// ---- start and finish
function gate(d, text, color) {        // start / finish arch
  const g = new THREE.Group(), w = wid(d) + 2.5, y = ground(cx(d), d);
  const m = new THREE.Mesh(merge([[box(.7, 8, .7), color, -w, 3], [box(.7, 8, .7), color, w, 3], [box(w * 2 + 1.6, 1.9, .5), 0x24182b, 0, 6.6], [box(w * 2 + 1.6, .22, .56), color, 0, 7.6], [box(w * 2 + 1.6, .22, .56), color, 0, 5.6]]), propMat); m.castShadow = true; m.layers.enable(1); g.add(m);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 80; const k = cv.getContext('2d'); k.fillStyle = '#24182b'; k.fillRect(0, 0, 512, 80); k.fillStyle = '#fff6e6'; k.font = 'italic 900 70px "Barlow Condensed","Arial Narrow",sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(text, 256, 44);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 1.62), new THREE.MeshStandardMaterial({ map: Object.assign(new THREE.CanvasTexture(cv), { encoding: THREE.sRGBEncoding }), roughness: .6 })); s.position.set(0, 6.6, .27); g.add(s);
  g.position.set(cx(d), y, -d); g.rotation.y = -Math.atan(tan(cx, d)); return g;
}
