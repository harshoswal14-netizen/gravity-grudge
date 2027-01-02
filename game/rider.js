// Bikes and riders, posed every frame from the rider's state.
// Model space: forward is -z, y up, wheels touch y = 0.
const WR = .39;
// shirt colour and its accent, in rider order (CAST in game.js lists the same shirts)
const CASTC = [[0xffe14a, 0x1f2a44], [0x3fa36a, 0xf3efe6], [0xb04fd0, 0x36e0b8], [0xff7a2a, 0x2a2a36], [0x3f78e0, 0xffd23a], [0xe03a5a, 0xf3efe6]];
// s: speed, acceleration, steering, hop, toughness (1 to 5, always 15 in total)
const BIKES = [
  { name: 'Ridgeline', about: 'Trail hardtail. Good at everything.', a: 0xe8431f, b: 0xfff2dc, rim: 0x24222a, s: [3, 3, 3, 3, 3], tube: .05, hard: 1 },
  { name: 'Thunderhorn', about: 'Downhill sled with a twin-crown fork. Fastest flat out.', a: 0x1657d6, b: 0xffd21f, rim: 0xffc21a, s: [5, 2, 2, 3, 3], tube: .062, dual: 1, coil: 0xffd21f },
  { name: 'Switchback', about: 'Enduro bike. Carves the tightest lines.', a: 0x12a37a, b: 0x14201e, rim: 0x1d2b29, s: [3, 3, 5, 2, 2], tube: .052, coil: 0xf4f4f4, bend: 1 },
  { name: 'Anvil', about: 'Heavy freeride frame. Shrugs off punches.', a: 0x2c2e36, b: 0xff5a1f, rim: 0xff5a1f, s: [4, 2, 2, 2, 5], tube: .072, dual: 1, coil: 0xff5a1f, plate: 1 },
  { name: 'Kite', about: 'Featherweight jump bike. Quick start, huge air.', a: 0xf2f1ee, b: 0xd61f7c, rim: 0xd61f7c, s: [2, 4, 3, 5, 1], tube: .041, bend: 1, hard: 1 }
];
const tube = (a, b, r, color, o = PAINT, r2 = r, seg = r < .02 ? 6 : 10) => {
  const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  return [cyl(r2, r, L, seg), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, e.x, e.y, e.z, o];
};
const pipe = (pts, r, color, o = PAINT) => [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), 12, r, 10), color, 0, 0, 0, 0, 0, 0, o];
const RUB = { m: [.88, 0, 0, .9] }, RUBS = { m: [.88, 0, 0, .9], k: 1 }, PLA = { m: [.42, 0, .05, .2] };
function mudguard(r, a0, a1, w, color, cy, cz) {      // curved ribbon that follows the tyre, angle 0 = straight up, + = towards the back
  const p = [], c = [], q = [], K = lin(color), N = 12, X = [-1, -.6, 0, .6, 1], D = [.045, .008, 0, .008, .045];
  const at = (i, j) => { const t = mix(a0, a1, i / N), tp = i === 0 || i === N ? .72 : 1, R = r - D[j]; return [X[j] * w * tp, cy + Math.cos(t) * R, cz + Math.sin(t) * R]; };
  for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const A = at(i, j), B = at(i, j + 1), E = at(i + 1, j + 1), F = at(i + 1, j); for (const v of [A, E, B, A, F, E, A, B, E, A, E, F]) { p.push(...v); c.push(K.r, K.g, K.b); q.push(.4, 0, .05, .15); } }
  const g = build(p, null, c, q); g.computeVertexNormals(); return g;
}
function join(gs) { const o = {}; for (const [k, n] of [['position', 3], ['normal', 3], ['color', 3], ['pm', 4]]) { const a = []; gs.forEach(g => { const s = g.attributes[k].array; for (let i = 0; i < s.length; i++) a.push(s[i]); }); o[k] = a; } return build(o.position, o.normal, o.color, o.pm); }
const cache = {}, memo = (k, f) => cache[k] || (cache[k] = f());
const wheel = rim => memo('w' + rim, () => {
  const P = [[new THREE.TorusGeometry(WR - .062, .056, 7, 30), 0x1b191e, 0, 0, 0, 0, 1.5708, 0, RUBS], [new THREE.TorusGeometry(WR - .115, .024, 5, 30), rim, 0, 0, 0, 0, 1.5708, 0, { m: [.25, .5, 0, 0], k: 1 }],
    [cyl(.035, .035, .15, 12), 0xb9b6c2, 0, 0, 0, 0, 0, 1.5708, METAL], [new THREE.RingGeometry(.07, .105, 24), 0xd8d6de, .062, 0, 0, 0, 1.5708, 0, { m: [.25, 1, 0, .1], k: 1 }], [new THREE.RingGeometry(.07, .105, 24), 0xd8d6de, .06, 0, 0, 0, -1.5708, 0, { m: [.25, 1, 0, .1], k: 1 }]];
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.2832, s = i % 2 ? .035 : -.035; P.push(tube([s, Math.cos(a) * .03, Math.sin(a) * .03], [0, Math.cos(a + .25) * (WR - .12), Math.sin(a + .25) * (WR - .12)], .0055, 0xcfcdd6, METAL, .0055, 3)); }
  // chunky off-road tread: centre blocks plus shoulder knobs
  for (let i = 0; i < 30; i++) { const a = i / 30 * 6.2832, k = (R, x, w, t, o, tilt) => P.push([box(w, .026, t), 0x141216, x, Math.cos(a + o) * R, Math.sin(a + o) * R, a + o, 0, tilt, RUB]); k(WR - .004, i % 2 ? .016 : -.016, .032, .036, 0, 0); k(WR - .022, .044, .024, .034, .1, -.75); k(WR - .022, -.044, .024, .034, .1, .75); }
  return merge(P);
});
const HP = V(0, .8, -.385), HA = V(0, .26, .065).normalize();      // steering pivot and axis
function bikeGeo(B, colour) {      // two parts, so the bars can turn and the frame can whip round them
  return memo('b' + B.name + colour, () => {
    const a = colour, b = B.b, r = B.tube, K = [0, WR, .57], bb = [0, .37, .04], st = [0, .8, .25], hd = [0, .87, -.37], hd2 = [0, .74, -.41], D = 0x26242c, piv = [0, .52, .12], GRIP = { m: [.8, 0, 0, .8], k: 1 };
    const P = [
      B.bend ? pipe([bb, [0, .47, -.14], [0, .66, -.33], hd2], r * 1.15, a) : tube(bb, hd2, r * 1.15, a, PAINT, r * 1.3), B.bend ? pipe([st, [0, .8, .05], [0, .84, -.2], hd], r * .85, a) : tube([0, .74, .22], hd, r * .85, a), tube(bb, st, r * .8, a), tube([0, .7, -.42], [0, .92, -.355], r * 1.25, a),
      tube([0, .555, -.19], [0, .66, -.31], r * 1.34, b, PAINT, r * 1.42), tube([0, .84, -.18], [0, .855, -.26], r * .93, b), tube(st, [0, .88, .275], .017, 0xb9b6c2, METAL),
      [ball(.1, 14), D, 0, .905, .3, .06, 0, 0, { m: [.6, 0, 0, .5], k: 1, s: [.72, .32, 1.55] }], [ball(.07, 10), b, 0, .915, .4, .1, 0, 0, { m: [.5, 0, 0, .3], k: 1, s: [1, .3, .8] }],
      ...[-1, 1].flatMap(s => [tube([s * .062, WR, .57], [s * .05, .39, .08], .021, B.hard ? a : D), tube([s * .062, WR, .57], [s * .035, B.hard ? .77 : .68, .22], .017, B.hard ? a : D)]), [box(.03, .06, .05), D, .075, WR + .1, .52, 0, 0, 0, { m: [.4, .6, 0, 0] }],
      [cyl(.095, .095, .012, 22), 0xb9b6c2, .07, .37, .04, 0, 0, 1.57, { m: [.3, .9, 0, .2] }], [cyl(.06, .06, .03, 16), 0x8f8c98, .062, WR, .57, 0, 0, 1.57, { m: [.35, .9, 0, .3] }], tube([.07, .465, .04], [.066, WR + .06, .57], .006, 0x6f6c78, METAL), tube([.07, .275, .04], [.066, WR - .06, .57], .006, 0x6f6c78, METAL),
      [box(.05, .03, .02), 0xff1a10, 0, .84, .42, 0, 0, 0, { m: [.3, 2, 0, 0] }], tube([0, .8, .27], [0, .82, .42], .014, D, PLA), tube([.05, .55, .3], [.05, .79, .38], .009, D, METAL), tube([-.05, .55, .3], [-.05, .79, .38], .009, D, METAL)
    ];
    const Q = [
      tube([0, .92, -.355], [0, 1.0, -.375], .028, D, METAL), pipe([[-.4, 1.06, -.3], [-.2, 1.055, -.34], [-.07, 1.0, -.38], [.07, 1.0, -.38], [.2, 1.055, -.34], [.4, 1.06, -.3]], .015, D, METAL),
      ...[-1, 1].flatMap(s => [tube([s * .28, 1.06, -.325], [s * .41, 1.06, -.3], .022, b, GRIP), tube([s * .25, 1.05, -.34], [s * .33, 1.02, -.41], .007, 0xb9b6c2, METAL),
        tube([s * .085, WR, -.64], [s * .085, .6, -.52], .034, D, { m: [.35, .4, 0, .1], k: 1 }), tube([s * .085, .58, -.527], [s * .085, B.dual ? .98 : .78, B.dual ? -.38 : -.448], .022, 0xe2b25a, { m: [.18, .95, 0, 0], k: 1 }), tube([s * .085, .46, -.6], [s * .085, .56, -.545], .036, b, PAINT), [cyl(.02, .02, .012, 8), 0xb9b6c2, s * .1, WR, -.64, 0, 0, 1.57, METAL]]), [box(.03, .06, .05), D, .075, WR + .1, -.6, 0, 0, 0, { m: [.4, .6, 0, 0] }],
      [box(.23, .04, .07), D, 0, .78, -.448, -.3, 0, 0, { m: [.35, .5, 0, 0] }], ...(B.dual ? [[box(.23, .035, .07), D, 0, .96, -.385, -.3, 0, 0, { m: [.35, .5, 0, 0] }]] : []),
      [box(.24, .19, .02), 0xfff6e6, 0, .96, -.47, -.28, 0, 0, PLA], [box(.24, .045, .024), b, 0, 1.03, -.452, -.28, 0, 0, PLA], [cyl(.03, .036, .05, 12), 0xfff3d0, 0, 1.07, -.42, 1.57, 0, 0, { m: [.3, 2, 0, 0] }], tube([0, .74, -.45], [0, .8, -.56], .016, D, PLA)
    ];
    if (B.coil) { const A = [0, .5, .1], E = [0, .74, .02]; P.push(tube(A, E, .016, 0xb9b6c2, METAL), tube(piv, [0, .66, .24], .03, b)); for (let i = 0; i < 7; i++) { const t = .15 + i * .11; P.push([new THREE.TorusGeometry(.036, .0085, 5, 10), B.coil, 0, mix(A[1], E[1], t), mix(A[2], E[2], t), 1.25, 0, 0, { m: [.3, .3, 0, 0], k: 1 }]); } }
    if (B.plate) P.push([box(.13, .02, .34), 0x8f8c98, 0, .3, -.03, .25, 0, 0, METAL], [box(.012, .16, .3), b, .048, .62, -.08, .5, 0, 0, PAINT], [box(.012, .16, .3), b, -.048, .62, -.08, .5, 0, 0, PAINT]);
    return { frame: join([merge(P), mudguard(WR + .085, -.95, 1.45, .085, b, WR, .57)]), front: join([merge(Q), mudguard(WR + .085, -1.0, 1.15, .078, b, WR, -.64)]) };
  });
}
// ---- the rider ------------------------------------------------------------
// Smooth skin over a stack of oval rings: [y, half width, depth in front, depth behind, squareness]. paint(y, angle) picks the colour;
// angle 0 is the back, PI the front.
function loft(rings, seg, rows, paint, o = CLOTH) {
  const pos = [], idx = [], n = rings.length, at = (k, j) => { const q = j / rows * (n - 1), i = Math.min(n - 2, Math.floor(q)), f = q - i, g = m => rings[cl(m, 0, n - 1)][k], A = g(i - 1), B = g(i), D = g(i + 1), E = g(i + 2); return k ? Math.max(.001, B + .5 * f * (D - A + f * (2 * A - 5 * B + 4 * D - E + f * (3 * (B - D) + E - A)))) : mix(B, D, f); };
  for (let j = 0; j <= rows; j++) { const y = at(0, j), w = at(1, j), fr = at(2, j), bk = at(3, j), e = rings[0][4] || 1; for (let i = 0; i < seg; i++) { const t = i / seg * 6.2832, s = Math.sin(t), c = Math.cos(t); pos.push(Math.sign(s) * Math.abs(s) ** e * w, y, Math.sign(c) * Math.abs(c) ** e * (c > 0 ? bk : fr)); } }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const p = j * seg + i, q = j * seg + (i + 1) % seg; idx.push(p, q, q + seg, p, q + seg, p + seg); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal.array, P = [], M = [], K = [], Q = [], pm = o.m;
  for (let f = 0; f < idx.length; f += 6) { const j = Math.floor(f / 6 / seg), i = f / 6 % seg, c = lin(paint((pos[idx[f] * 3 + 1] + pos[idx[f + 2] * 3 + 1]) / 2, (i + .5) / seg * 6.2832)); for (let k = 0; k < 6; k++) { const v = idx[f + k] * 3; P.push(pos[v], pos[v + 1], pos[v + 2]); M.push(N[v], N[v + 1], N[v + 2]); K.push(c.r, c.g, c.b); Q.push(...pm); } }
  return build(P, M, K, Q);
}
// A limb of unit length along y. prof = radii from start to end, bands = [from, colour] in order.
const limbGeo = (key, prof, bands, o = CLOTH) => memo('l' + key + bands, () => { const r = prof.length - 1, R = [[-.56, prof[0] * .35, prof[0] * .35, prof[0] * .35], ...prof.map((w, i) => [-.53 + 1.06 * i / r, w, w, w]), [.56, prof[r] * .35, prof[r] * .35, prof[r] * .35]]; return loft(R, 10, 13, y => { let c = bands[0][1]; for (const [k, v] of bands) if (y + .5 >= k) c = v; return c; }, o); });
const SKINS = [0xc98d68, 0x8d5a3c, 0xe0ac86, 0x6b4029, 0xb87a52, 0xd89c74], INK = 0x1e1d25, BONE = 0xf3efe6, shade = (c, k) => [16, 8, 0].reduce((o, s) => o | Math.round(cl((c >> s & 255) * k, 0, 255)) << s, 0);

// Full-face helmet with an eye port, chin bar, vents and peak. On snow: open-face helmet, big goggles and a neck warmer.
function helmetGeo(color, accent, snow, skin, fin) {
  const SHELL = fin ? [...fin, 0, .03] : [.16, .12, 0, .03];
  const EL = [-64, -55, -46, -38, -30, -21, -12, 0, 11, 22, 32, 43, 54, 66, 78, 89], AZ = 36, D = Math.PI / 180, pos = [], idx = [], tone = [];
  const at = (az, el, k = 1) => { const c = Math.cos(el * D), a = Math.abs(az), front = sm(95, 20, a), chin = snow ? 0 : front * Math.exp(-(((el + 36) / 17) ** 2)) * .2, jaw = 1 - sm(-30, -64, el) * .2, back = sm(120, 180, a) * sm(50, -10, el) * .06, r = (k + chin + back) * jaw; return [Math.sin(az * D) * c * .149 * r, Math.sin(el * D) * .168 * k + .02, -Math.cos(az * D) * c * .176 * (k + chin * 1.5 + back) * jaw + .005]; };
  const port = (az, el) => Math.abs(az) < 63 && el > -12 && el < 22 || snow && Math.abs(az) < 80 && el < 0;
  for (const el of EL) for (let i = 0; i < AZ; i++) pos.push(...at(i / AZ * 360 - 180, el));
  for (let j = 0; j < EL.length - 1; j++) for (let i = 0; i < AZ; i++) { let az = (i + .5) / AZ * 360 - 180; const el = (EL[j] + EL[j + 1]) / 2, a = Math.abs(az); if (port(az, el)) continue; const p = j * AZ + i, q = j * AZ + (i + 1) % AZ; idx.push(p, q + AZ, q, p, p + AZ, q + AZ);
    tone.push(el < -58 ? INK : !snow && a < 24 && el > -46 && el < -22 ? INK : el > 22 && (a < 9 || a > 171) ? BONE : el > 32 && el < 54 && a > 22 && a < 42 ? INK : a > 62 && a < 150 && el > -21 - (a - 62) * .1 && el < 11 - (a - 62) * .12 ? accent : el < -30 && a > 24 ? shade(color, .8) : color); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const n = g.attributes.normal.array, P = [], N = [], K = [], Q = [], put = (v, nn, c, m) => { P.push(...v); N.push(...nn); K.push(c.r, c.g, c.b); Q.push(...m); };
  idx.forEach((v, f) => put(pos.slice(v * 3, v * 3 + 3), [n[v * 3], n[v * 3 + 1], n[v * 3 + 2]], lin(tone[Math.floor(f / 6)]), SHELL));
  if (!snow) { const W = 12, pk = (i, j) => { const az = -56 + 112 * i / W, b = at(az, 30, 1.015), f = Math.cos(az * D * 1.35) ** .7 * .15 * j / 3; return [b[0] * (1 - .05 * j), b[1] + .012 * j + .02 * (1 - (az / 56) ** 2) * (j > 0), b[2] - f]; };
    for (let i = 0; i < W; i++) for (let j = 0; j < 3; j++) for (const s of [0, 1]) { const A = [pk(i, j), pk(i + 1, j), pk(i + 1, j + 1), pk(i, j + 1)].map(p => [p[0], p[1] - s * .009, p[2]]), c = lin(s ? INK : j === 2 ? accent : color); for (const k of s ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) put(A[k], [0, s ? -1 : 1, 0], c, [.25, .05, 0, 0]); } }
  const lens = (k, a0, e0, e1, c, m) => { const W = 14, H = 5, q = (i, j) => at(mix(-a0, a0, i / W), mix(e0, e1, j / H), k); for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) for (const [x, y] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) { const p = q(i + x, j + y), l = Math.hypot(p[0], p[1] - .02, p[2]); put(p, [p[0] / l, (p[1] - .02) / l, p[2] / l], lin(c), m); } };
  lens(.93, 68, snow ? -24 : -17, 25, INK, [.6, 0, 0, .2]); lens(snow ? 1.04 : .97, 50, snow ? -17 : -10, 18, snow ? 0xff7a2a : 0x2f6fd0, [.05, .9, 0, 0]);
  return join([build(P, N, K, Q), merge([[ball(.118, 16), skin, 0, -.03, -.022, 0, 0, 0, SKIN], ...(snow ? [[ball(.122, 16), accent, 0, -.082, -.03, 0, 0, 0, { ...CLOTH, s: [1, .72, 1.02] }]] : [[box(.05, .03, .02), INK, 0, -.075, -.205, 0, 0, 0, { m: [.8, 0, 0, 0] }]])])]);
}
const PELVIS = [[-.41, .05, .05, .05], [-.385, .135, .095, .115], [-.31, .168, .112, .14], [-.22, .156, .104, .118]], CHEST = [[-.1, .15, .11, .105], [.03, .172, .126, .118], [.13, .193, .13, .126], [.2, .194, .116, .12], [.255, .15, .094, .1], [.3, .085, .068, .072], [.34, .062, .058, .06], [.42, .058, .055, .056]];
function torsoGeo(shirt, accent, snow) {
  const front = a => Math.abs(a - Math.PI), side = a => Math.abs(Math.sin(a)) > .9, rings = snow ? [[-.41, .15, .11, .125], [-.38, .182, .135, .15], [-.3, .18, .13, .148], [-.2, .168, .124, .13], ...CHEST.map(r => r.map((v, k) => k && r[0] < .25 ? v * 1.07 : v))] : [...PELVIS, ...CHEST];
  const skin = loft(rings, 24, 28, snow ? (y, a) => y > .29 ? INK : y < -.35 ? shade(shirt, .6) : front(a) < .12 ? INK : y > .09 ? accent : Math.abs(y + .1) < .02 ? BONE : shirt : (y, a) => y > .29 ? INK : y < -.245 ? 0x24242e : y < -.215 ? INK : y > .165 ? accent : side(a) && y < .1 ? shade(shirt, .55) : Math.abs(y - .02) < .028 ? BONE : y < -.12 && front(a) < 1 ? shade(shirt, .8) : shirt);
  const pack = loft([[-.15, .03, .02, .02, .62], [-.14, .085, .03, .035], [-.02, .1, .035, .06], [.12, .095, .035, .055], [.2, .07, .03, .035], [.215, .02, .02, .02]], 14, 10, (y, a) => Math.abs(y - .07) < .02 ? accent : y > .15 ? 0x3a3a46 : 0x2a2a34, { m: [.75, 0, 0, .9] }); pack.translate(0, .02, .15);
  const strap = s => pipe([[s * .075, .24, .1], [s * .1, .27, 0], [s * .105, .19, -.118], [s * .11, .02, -.122], [s * .15, -.1, -.03]], .011, INK, { m: [.8, 0, 0, .8], k: 1 });
  return snow ? join([skin, merge([[new THREE.TorusGeometry(.085, .038, 8, 18), shade(shirt, .75), 0, .27, .03, 1.35, 0, 0, { ...CLOTH, s: [1.1, 1, 1.2] }], [ball(.09, 12), shade(shirt, .75), 0, .2, .115, 0, 0, 0, { ...CLOTH, s: [1.1, 1, .5] }]])]) : join([skin, pack, merge([strap(-1), strap(1), tube([-.1, .09, -.135], [.1, .09, -.135], .007, INK, CLOTH)])]);
}
const gloveGeo = accent => memo('glove' + accent, () => merge([[ball(.05, 12), INK, 0, .004, .012, 0, 0, 0, { m: [.75, 0, 0, .8], k: 1, s: [.95, .66, 1] }], [box(.055, .012, .04), accent, 0, .034, .012, 0, 0, 0, { m: [.5, 0, 0, .2] }], ...[-.033, -.011, .011, .033].flatMap(x => [tube([x, .016, -.022], [x, .006, -.055], .0125, INK, CLOTH), tube([x, .008, -.055], [x, -.026, -.042], .0115, INK, CLOTH)]), [cyl(.035, .04, .05, 12), INK, 0, .004, .062, 1.57, 0, 0, CLOTH]]));
const shoeGeo = accent => memo('shoe' + accent, () => merge([[ball(.058, 14), BONE, 0, .05, .045, 0, 0, 0, { m: [.55, 0, 0, .5], k: 1, s: [.78, 1, 1.25] }], [ball(.058, 14), BONE, 0, .036, -.075, 0, 0, 0, { m: [.55, 0, 0, .5], k: 1, s: [.86, .66, 1.75] }], [box(.1, .012, .09), accent, 0, .058, -.04, .22, 0, 0, { m: [.5, 0, 0, .3] }], [ball(.06, 14), INK, 0, .006, -.035, 0, 0, 0, { m: [.9, 0, 0, .6], k: 1, s: [.86, .26, 2.35] }]]));
const padGeo = accent => memo('pad' + accent, () => merge([[ball(.072, 14), INK, 0, 0, 0, 0, 0, 0, { m: [.8, 0, 0, .8], k: 1, s: [.95, 1.45, .95] }], [ball(.05, 12), accent, 0, .012, -.045, 0, 0, 0, { m: [.3, .05, 0, .05], k: 1, s: [.95, 1.3, .7] }]]));

// look (optional): { accent, seat, fin, topper } for riders dressed from the shop
function makeRider(shirt, B, helmet, frameCol, snow, look = {}) {
  const root = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group(), bike = new THREE.Group(), man = new THREE.Group(), M = (g, m = kitMat) => new THREE.Mesh(g, m), i0 = look.seat == null ? Math.max(0, CASTC.findIndex(c => c[0] === shirt)) : look.seat, accent = look.accent == null ? CASTC[i0][1] : look.accent, skin = SKINS[i0];
  root.add(tilt); tilt.add(spin); spin.add(bike, man); spin.position.y = .95; bike.position.y = man.position.y = -.95;
  const w1 = M(wheel(B.rim)), w2 = M(wheel(B.rim)); w1.position.set(0, WR, -.64).sub(HP); w2.position.set(0, WR, .57);
  const arm = [0, 1].map(i => { const s = i ? 1 : -1, m = M(memo('crank' + s, () => merge([tube([s * .09, 0, 0], [s * .1, .165, 0], .014, 0xb9b6c2, METAL), [box(.1, .022, .1), 0x26242c, s * .15, .165, 0, 0, 0, 0, { m: [.4, .5, 0, .3] }]]))); m.position.set(0, .37, .04); return m; });
  const bg = bikeGeo(B, frameCol == null ? B.a : frameCol), front = new THREE.Group(), fm = M(bg.front); fm.position.copy(HP).negate(); front.position.copy(HP); front.add(fm, w1); bike.add(M(bg.frame), front, w2, ...arm);
  const body = M(memo('body' + shirt + '-' + accent + !!snow, () => torsoGeo(shirt, accent, snow))), hd = M(memo('head' + helmet + '-' + accent + '-' + skin + !!snow + (look.fin || ''), () => helmetGeo(helmet, accent, snow, skin, look.fin)));
  man.add(body, hd); const add = g => { const o = M(g); man.add(o); return o; }, dark = shade(shirt, .55), PANTS = 0x2f3040;
  const G = snow ? { t: limbGeo('bt', [.102, .11, .104, .1, .088], [[0, PANTS], [.55, shade(PANTS, .8)]]), s: limbGeo('bs', [.088, .084, .09, .084, .1], [[0, PANTS], [.9, accent]]), u: limbGeo('bu', [.068, .072, .066, .07, .058], [[0, accent], [.3, shirt]]), f: limbGeo('bf', [.06, .064, .056, .058, .05], [[0, shirt], [.84, INK]]) }
    : { t: limbGeo('t', [.1, .104, .096, .09, .078], [[0, 0x24242e], [.62, accent], [.68, 0x24242e]]), s: limbGeo('s', [.05, .062, .06, .046, .036, .037], [[0, skin], [.62, BONE], [.7, accent], [.76, BONE]], SKIN), u: limbGeo('u', [.07, .068, .058, .052, .046], [[0, accent], [.22, shirt], [.7, dark]]), f: limbGeo('f', [.047, .052, .046, .038, .035], [[0, dark], [.25, shirt], [.9, INK]]) };
  const L = [0, 1].map(() => ({ thigh: add(G.t), shin: add(G.s), foot: add(shoeGeo(accent)), pad: add(padGeo(accent)), up: add(G.u), fore: add(G.f), hand: add(gloveGeo(accent)) }));
  let blade = null; if (look.topper) { hd.add(M(topperGeo(look.topper, helmet, accent))); if (look.topper === 3) { blade = M(bladeGeo()); blade.position.y = .242; hd.add(blade); } }
  root.traverse(o => { o.layers.enable(1); if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return { root, tilt, spin, bike, front, man, w1, w2, arm, body, hd, blade, L, punch: 0, lean: 0, pitch: 0, crank: Math.random() * 6, s: 0, sv: 0, fall: 0, look: 0 };
}
// Suspension and balance, the same for every sport. M.s = how far the suspension or the knees are squeezed, in metres.
function springs(M, r, dt, crash) {
  const h = Math.min(dt, .034); if (!r.ground) { M.fall = r.vy; M.up = true; } else if (M.up) { M.up = false; if (!crash) M.sv += cl(-M.fall * .42, .5, 5); }
  if (r.ground && !crash) M.sv += (Math.random() - .5) * Math.min(1, r.v / 25) * 26 * h; for (let i = 0; i < 2; i++) { M.sv += (-210 * M.s - 17 * M.sv) * h / 2; M.s = cl(M.s + M.sv * h / 2, -.05, .26); }
  if (M.blade) M.blade.rotation.y += h * (4 + r.v * 1.6);
  M.look += (cl(-r.steer * .5, -.5, .5) - M.look) * (1 - Math.exp(-dt * 7));
}

// ---- stunts --------------------------------------------------------------
// Two face buttons pick the family, the stick picks the stunt. Buttons: X cross, S square, C circle, T triangle.
// flip / spin / whip / bar = whole turns; roll and yaw lay the bike over; hip, chest, foot, hand move the rider.
const HIGH = (sg) => [sg * .95, 1.85, .05], LEGS_BACK = sg => [sg * .16, 1.62, 1.55], TUCK = sg => [sg * .2, 1.0, .28];
const superman = { hip: [0, .42, .5], chest: [0, .1, .28], foot: LEGS_BACK }, nohand = { chest: [0, .08, .14], hand: HIGH };
const STUNTS = {
  XS: { family: 'Flips', n: { name: 'Backflip', dur: 1.05, pts: 90, flip: 1 }, u: { name: 'Frontflip', dur: 1.15, pts: 120, flip: -1 }, d: { name: 'Double backflip', dur: 1.8, pts: 260, flip: 2 }, s: { name: 'Corkscrew', dur: 1.35, pts: 180, flip: 1, spin: 1 } },
  XC: { family: 'Spins', n: { name: '360', dur: .95, pts: 80, spin: 1 }, s: { name: '360', dur: .95, pts: 80, spin: 1 }, u: { name: '1080', dur: 2.2, pts: 340, spin: 3 }, d: { name: '720', dur: 1.6, pts: 200, spin: 2 } },
  ST: { family: 'Bike tricks', n: { name: 'Barspin', dur: .7, pts: 70, bar: 1, hand: sg => [sg * .6, 1.4, -.2] }, s: { name: 'Tailwhip', dur: .95, pts: 110, whip: 1, foot: TUCK }, u: { name: 'Truckdriver', dur: 1.2, pts: 170, spin: 1, bar: 1, hand: sg => [sg * .6, 1.4, -.2] }, d: { name: 'Double tailwhip', dur: 1.6, pts: 240, whip: 2, foot: TUCK } },
  TC: { family: 'Body tricks', n: { name: 'No-hander', dur: .75, pts: 60, ...nohand }, u: { name: 'Superman', dur: .95, pts: 100, ...superman }, d: { name: 'Superman seat grab', dur: 1.15, pts: 150, ...superman, hand: (sg, sd) => sg === sd ? [sg * .06, .95, .3] : null }, s: { name: 'Can-can', dur: .8, pts: 75, yaw: -.25, roll: .3, hip: [0, .08, .02], foot: (sg, sd) => sg === sd ? null : [sd * .55, 1.02, -.4] } },
  XT: { family: 'Style', n: { name: 'Tabletop', dur: .9, pts: 85, roll: 1.35, yaw: .4 }, s: { name: 'Whip', dur: .85, pts: 80, yaw: 1.15, roll: .65 }, u: { name: 'Cliffhanger', dur: 1.3, pts: 210, hip: [0, .78, -.2], chest: [0, .92, -.1], foot: sg => [sg * .2, 1.1, -.36], hand: sg => [sg * .6, 2.95, -.1] }, d: { name: 'Cordova', dur: 1.15, pts: 160, hip: [0, .12, -.28], chest: [0, -.08, .5], foot: sg => [sg * .18, 1.02, -.42], hand: sg => [sg * .55, 1.25, .75] } },
  SC: { family: 'Signature', n: { name: 'Backflip no-hander', dur: 1.25, pts: 200, flip: 1, ...nohand }, s: { name: 'Flipwhip', dur: 1.4, pts: 270, flip: 1, whip: 1, foot: TUCK }, u: { name: '360 no-hander', dur: 1.15, pts: 170, spin: 1, ...nohand }, d: { name: 'Superman flip', dur: 1.5, pts: 280, flip: 1, ...superman } }
};
const ORDER = 'XSCT', pairOf = (a, b) => ({ XS: 'XS', SX: 'XS', XC: 'XC', CX: 'XC', ST: 'ST', TS: 'ST', TC: 'TC', CT: 'TC', XT: 'XT', TX: 'XT', SC: 'SC', CS: 'SC' })[a + b];

const pa = V(), pb = V(), pj = V(), hip = V(), chest = V(), PIV = V(0, .8, -.385), qa = new THREE.Quaternion(), eu2 = new THREE.Euler();
function place(o, a, b) { v1.subVectors(b, a); const l = v1.length() || .001; o.position.copy(a).addScaledVector(v1, .5); o.scale.y = l; o.quaternion.setFromUnitVectors(UP, v1.divideScalar(l)); }
function joint(a, b, l1, l2, bend) {    // two-bone knee / elbow
  v2.subVectors(b, a); const d = Math.min(v2.length(), l1 + l2 - .005); v2.normalize();
  const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
  v3.copy(bend).addScaledVector(v2, -bend.dot(v2)).normalize(); return pj.copy(a).addScaledVector(v2, k).addScaledVector(v3, h);
}
const bendK = V(0, .3, -1), bendE = V();
function poseRider(M, r, dt, t) {
  springs(M, r, dt, r.crash > 0); const air = !r.ground, k = 1 - Math.exp(-dt * 12), crash = r.crash > 0, tr = !crash && r.trick, T = tr ? tr.T : 0, sd = tr ? tr.side : 1, q = tr ? cl(tr.t / tr.dur, 0, 1) : 0, turn = (q * q * (3 - 2 * q)) * 6.2832, e = T ? Math.pow(Math.sin(Math.PI * q), .6) : 0;
  M.lean += (cl(-r.steer * .5 * cl(r.v / 14, .2, 1), -.6, .6) - M.lean) * k;
  M.pitch += (r.pitch - M.pitch) * (1 - Math.exp(-dt * (air ? 5 : 16)));
  M.root.position.set(r.x, r.y, -r.d); M.root.rotation.y = -r.yaw; M.tilt.rotation.set(M.pitch, 0, M.lean);
  M.spin.rotation.set((T.flip || 0) * turn, -(T.spin || 0) * sd * turn, 0);
  M.w1.rotation.x -= r.v * dt / WR; M.w2.rotation.x = M.w1.rotation.x;
  const nr = Math.abs(r.d - (poseRider.d || 0)) < 24; if (M.nr !== nr) { M.nr = nr; M.root.traverse(o => { if (o.isMesh) { o.castShadow = nr; if (nr) o.layers.enable(1); else o.layers.disable(1); } }); }
  const pedal = r.ground && !r.brake && !crash; if (pedal) M.crank -= dt * cl(r.v * .55, 3, 13);
  // the bike turns about its steering axis; the rider's hands and feet follow it
  const whip = (T.whip || 0) * sd * turn; M.bike.quaternion.setFromEuler(eu2.set(0, -whip - (T.yaw || 0) * sd * e, (T.roll || 0) * -sd * e, 'YXZ')); M.bike.position.copy(PIV).sub(pa.copy(PIV).applyQuaternion(M.bike.quaternion)); M.bike.position.y -= .95 + cl(M.s * .45, -.02, .075);
  M.bars = (M.bars || 0) + ((r.ground ? -r.steer * .3 : 0) - (M.bars || 0)) * k; const sag = cl(M.s * .45, -.02, .075); M.w1.position.set(0, WR, -.64).sub(HP).addScaledVector(HA, sag); M.w2.position.y = WR + sag; M.front.quaternion.setFromAxisAngle(HA, M.bars + (T.bar || 0) * sd * turn + whip);
  const toMan = p => { p.applyQuaternion(M.bike.quaternion).add(M.bike.position); p.y += .95; return p; };
  const load = r.load ? Math.min(1, r.load / .35) * .16 : 0, bob = r.ground ? Math.sin(t * 21 + r.id) * .012 * r.v / 20 : 0, tuck = r.boost ? .13 : 0, squat = air ? .1 : 0, H = T.hip, Q = T.chest;
  hip.set(0, 1.12 + bob - squat * .4 - load - M.s * .75, .36 + load * .6); chest.set(0, 1.42 + bob - tuck - squat - load * 1.2 - M.s * 1.05, -.02 + load * .4); if (H) hip.addScaledVector(v1.set(...H), e); if (Q) chest.addScaledVector(v1.set(...Q), e);
  chest.x += M.lean * .16; hip.x += M.lean * .07; if (T.roll) { hip.x += sd * .12 * e; chest.x += sd * .1 * e; }
  M.body.position.lerpVectors(hip, chest, .62); v1.subVectors(chest, hip).normalize(); M.body.quaternion.setFromUnitVectors(UP, v1);
  M.hd.position.set(chest.x, chest.y + .27, chest.z - .17); M.hd.rotation.set(-.05 + M.s * .6, M.look, -M.lean * .65);
  M.punch = Math.max(0, r.punchT || 0);
  for (let i = 0; i < 2; i++) {
    const sg = i ? 1 : -1, l = M.L[i], a = M.crank + i * Math.PI; M.arm[i].rotation.x = Math.PI / 2 - a;
    pa.set(hip.x + sg * .1, hip.y - .06, hip.z); toMan(pb.set(sg * .15, .4 + Math.sin(a) * .165, .04 + Math.cos(a) * .165));
    const ft = T.foot && T.foot(sg, sd); if (ft) pb.lerp(v3.set(...ft), T.whip ? Math.min(1, e * 1.3) : e);
    if (crash) pb.set(sg * .32, .75 + .3 * Math.sin(t * 19 + i * 2), .2 + .4 * Math.sin(t * 15 + i * 3));
    joint(pa, pb, .5, .5, bendK); place(l.thigh, pa, pj); l.pad.position.copy(pj); place(l.shin, pj, pb); l.foot.position.copy(pb); l.foot.rotation.set(T.foot === LEGS_BACK ? e * 1.4 : 0, 0, 0);
    pa.set(chest.x + sg * .2, chest.y + .05, chest.z); pb.set(sg * .35, 1.09, -.31).sub(HP).applyAxisAngle(HA, T.bar || T.whip ? M.bars : M.bars).add(HP); if (!T.whip) toMan(pb);
    const hn = T.hand && T.hand(sg, sd); if (hn) pb.lerp(v3.set(...hn), T.bar ? Math.min(1, e * 1.2) : e);
    if (M.punch > 0 && r.punchSide === sg) { const z = Math.sin(Math.min(1, M.punch / .34) * Math.PI); v3.set(sg * 1.1, 1.5, -.3); pb.lerp(v3, z); }
    if (crash) pb.set(sg * .75, 1.5 + .35 * Math.sin(t * 17 + i * 2), -.1 + .4 * Math.sin(t * 13 + i));
    bendE.set(sg, .5, .1); joint(pa, pb, .36, .36, bendE); place(l.up, pa, pj); place(l.fore, pj, pb); l.hand.position.copy(pb);
  }
  if (crash) {
    const c = 1 - r.crash / r.crashDur, up = Math.sin(Math.min(1, c * 1.7) * Math.PI), z = Math.min(1, c * 1.7);
    M.man.position.set(0, -.95 + up * 1.7 - z * .6, -z * 3.4); M.man.rotation.set(-z * 7.4, 0, z * .6);
    M.bike.position.set(-z * .9, -.95 + up * .8 + z * .15, z * .6); M.bike.rotation.set(z * 5.5, z * 2, z * 1.45);
  } else { M.man.position.set(0, -.95, 0); M.man.rotation.set(0, 0, 0); }
  M.root.visible = !(r.safe > 0 && !crash && Math.floor(t * 12) % 3 === 0);
}
