// Rally: cars, the long version of each map, and how a car moves on its wheels.
// It shares the race rules; anything that differs checks C.car. Cars have no hit button: see ram() in game.js.
// Cars line up with BIKES one for one (same strengths), so one saved choice and one network number cover every sport.
// shape: rear, front, half width, bonnet height, cabin back, cabin front, roof height, squareness (smaller is boxier), lift
const CARS = [
  { name: 'Dustrunner', about: 'Rally hatchback. Good at everything.', a: 0x1f6fe0, b: 0xfff2dc, rim: 0xf0f0f0, s: [3, 3, 3, 3, 3], shape: [-1.72, 1.95, .86, .22, -1.62, .82, .5, .5, 0], wing: .36, pod: 1 },
  { name: 'Longbow', about: 'Low, long coupe. Fastest flat out.', a: 0xe02a2a, b: 0xffd21f, rim: 0xffc21a, s: [5, 2, 2, 3, 3], shape: [-1.9, 2.12, .9, .17, -1.5, .5, .4, .62, -.04], wing: .5, scoop: 1 },
  { name: 'Ferret', about: 'Short wheelbase. Darts through corners.', a: 0x18a058, b: 0xffffff, rim: 0x24242c, s: [3, 3, 5, 2, 2], shape: [-1.6, 1.75, .82, .25, -1.3, .8, .54, .55, .02], wing: .2, pod: 1 },
  { name: 'Bulwark', about: 'Heavy pickup. Wins most shoving matches.', a: 0x33363f, b: 0xff7a1f, rim: 0xff7a1f, s: [4, 2, 2, 2, 5], shape: [-2.05, 2.05, .95, .36, -.55, .95, .56, .36, .12], bull: 1, pod: 1, bed: 1 },
  { name: 'Skeeter', about: 'Featherweight buggy. Quick start, floats over jumps.', a: 0xffb31a, b: 0x2a1a4a, rim: 0x7a35d8, s: [2, 4, 3, 5, 1], shape: [-1.5, 1.7, .74, .12, -.95, .6, .55, .7, .12], cage: 1, open: 1 }
];

// ---- stages --------------------------------------------------------------
const RALLY_ABOUT = ['A flowing forest stage with easy crests. Learn to slide here.', 'Flat-out sand between the mesas, and a canyon to jump.', 'Ice and packed snow. Brake early, slide long.', 'Right through the painted town. Brick walls do not move.', 'Deep mud and river crossings in the pouring rain.', 'Ash desert, rivers of lava and very long jumps.', 'Narrow ridges with a long way down on either side.', 'The longest stage of all, from summit snow to the stadium.'];
const STAGE = 2.1;           // how much longer than the bike trail
function rally(B, i) {
  const swap = { ladder: 'booter', whoops: 'rollers', stairs: 'drop', pipe: 'table', garden: 'line' }, k = v => Math.round(v * STAGE);
  return { ...B, car: 1, about: RALLY_ABOUT[i], seed: B.seed + 500, len: k(B.len), st: 1.5, wide: B.town ? 2.6 : 4, steep: B.steep * .6, splits: B.splits.map(([a, b, s]) => [k(a), k(b), s]), zones: B.zones && B.zones.map(z => [k(z[0]), ...z.slice(1)]), goats: 0,
    run: B.run.map(t => swap[t] || t).filter((t, q, L) => t !== L[q - 1]), every: B.every * 1.5 };
}

// ---- model ---------------------------------------------------------------
const TYRE = .37, AXLE = [-1.2, 1.24];     // wheel radius; rear and front axle, metres ahead of the middle
// A smooth shell along the length of the car. ring: [forward, half width, below, above]. angle 0 is the top, PI/2 the side.
function shell(rings, y, sq, seg, rows, paint, o) { const g = loft(rings.map((r, i) => i ? r : [...r, sq]), seg, rows, paint, o); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g; }
const carWheel = rim => memo('cw' + rim, () => {
  const P = [[new THREE.TorusGeometry(TYRE - .1, .1, 8, 26), 0x17161a, 0, 0, 0, 0, 1.5708, 0, { ...RUBS, s: [1, 1, 1.25] }], [cyl(TYRE - .1, TYRE - .1, .17, 22), 0x24242a, 0, 0, 0, 0, 0, 1.5708, { m: [.5, .5, 0, .1], k: 1 }], [cyl(.06, .06, .25, 10), 0xb9b6c2, 0, 0, 0, 0, 0, 1.5708, METAL]];
  for (const s of [-1, 1]) { P.push([new THREE.TorusGeometry(TYRE - .125, .018, 5, 24), rim, s * .1, 0, 0, 0, 1.5708, 0, METAL]); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; P.push([box(.03, TYRE - .13, .055), rim, s * .1, Math.cos(a) * (TYRE - .13) / 2, Math.sin(a) * (TYRE - .13) / 2, a, 0, 0, { m: [.3, .6, 0, .05] }]); } }
  for (let i = 0; i < 22; i++) { const a = i / 22 * 6.2832; P.push([box(.1, .03, .05), 0x121115, i % 2 ? .055 : -.055, Math.cos(a) * (TYRE - .006), Math.sin(a) * (TYRE - .006), a, 0, 0, RUB]); }
  return merge(P);
});
function carGeo(B, main, accent) {
  return memo('car' + B.name + main + '-' + accent, () => {
    const [R, F, W, hood, c0, c1, roof, sq, up] = B.shape, GLASS = { m: [.06, .75, 0, 0] }, GLOW = { m: [.3, 2, 0, 0] }, D = 0x1b1b21, PL = { m: [.6, 0, 0, .3] }, SH = { m: [.2, .22, 0, .04] }, Y = .64 + up, belt = Y + .3, two = f => [-1, 1].flatMap(f);
    const stripe = a => { const s = Math.abs(Math.sin(a)), t = Math.cos(a) > 0; return t && s < .5 && s > .16; }, low = a => Math.cos(a) < -.35;
    const body = shell([[R - .01, .02, .02, .02], [R, W * .84, .14, B.bed ? .24 : .25], [R + .22, W * .97, .27, B.bed ? .28 : .33], [-.95, W, .31, B.bed ? .28 : .35], [-.1, W * .97, .33, .33], [.65, W * .97, .32, .3], [1.25, W * .98, .3, hood + .03], [F - .22, W * .93, .25, hood - .03], [F, W * .76, .15, hood * .4], [F + .01, .02, .02, .02]], Y, sq, 28, 30, (p, a) => low(a) ? D : stripe(a) ? accent : Math.abs(Math.cos(a) + .12) < .13 && p > -1 && p < .7 ? accent : main, SH);
    const G = [body], P = [];
    if (!B.open) {
      const cab = (k, y, paint, o) => shell([[c0 - .01, .02, .02, .02], [c0, W * .7 * k, .05, .05], [c0 + (B.bed ? .1 : .34), W * .8 * k, .05, roof * .9], [c0 + .75, W * .8 * k, .05, roof], [c1 - .72, W * .8 * k, .05, roof * .98], [c1, W * .82 * k, .05, .04], [c1 + .01, .02, .02, .02]], y, .6, 24, 20, paint, o);
      G.push(cab(1, belt, () => 0x10141c, GLASS)); const t0 = c0 + (B.bed ? .12 : .36), t1 = c1 - .66;
      G.push(shell([[t0 - .01, .02, .01, .01], [t0, W * .6, .03, .03], [(t0 + t1) / 2, W * .66, .035, .045], [t1, W * .62, .03, .03], [t1 + .01, .02, .01, .01]], belt + roof - .02, .5, 20, 10, (p, a) => stripe(a) ? accent : main, SH));
      for (const s of [-1, 1]) { P.push(tube([s * W * .77, belt + .02, -c1 + .04], [s * W * .6, belt + roof - .03, -t1], .03, main), tube([s * W * .72, belt + .02, -c0 - .05], [s * W * .6, belt + roof - .03, -t0], .045, main), tube([s * W * .8, belt, -(t0 + t1) / 2], [s * W * .63, belt + roof - .03, -(t0 + t1) / 2], .03, D, PL)); P.push([ball(.075, 10), main, s * (W + .06), belt + .06, -c1 + .22, 0, 0, 0, { ...SH, k: 1, s: [1, .75, .6] }]); }
    } else {
      const b = [[-.5, -.05], [-.46, .9]], T = .026; for (const s of [-1, 1]) P.push(tube([s * .55, belt, .85], [s * .42, belt + roof, .35], T, main), tube([s * .42, belt + roof, .35], [s * .4, belt + roof, -.25], T, main), tube([s * .4, belt + roof, -.25], [s * .55, belt - .02, -.75], T, main), tube([s * .55, belt, .3], [s * .42, belt + roof, .35], T, main), [box(.34, .5, .12), D, s * .24, belt + .12, .4, .2, 0, 0, PL]);
      P.push(tube([-.42, belt + roof, .35], [.42, belt + roof, .35], T, main), tube([-.4, belt + roof, -.25], [.4, belt + roof, -.25], T, main), [box(.9, .02, .62), accent, 0, belt + roof + .02, .05, 0, 0, 0, SH], [box(.62, .3, .4), 0x8f8c98, 0, belt + .02, 1.12, 0, 0, 0, { m: [.35, .8, 0, .3] }], [new THREE.TorusGeometry(.14, .018, 6, 16), D, -.24, belt + .14, -.3, 1.1, 0, 0, PL], [ball(.15, 14), accent, -.24, belt + .42, .22, 0, 0, 0, { m: [.16, .12, 0, 0], k: 1, s: [1, 1.05, 1.1] }], [box(.2, .07, .06), 0x2f6fd0, -.24, belt + .43, .085, 0, 0, 0, GLASS], [ball(.2, 12), main, -.24, belt + .14, .26, 0, 0, 0, { ...CLOTH, s: [1, 1, .7] }]);
    }
    // arches, lamps, bumpers, flaps
    for (const s of [-1, 1]) for (const ax of AXLE) { const g = mudguard(TYRE + .12, -1.45, 1.45, .17, accent, TYRE + .02, -ax); g.translate(s * (W - .06), 0, 0); G.push(g); P.push([cyl(TYRE + .07, TYRE + .07, .1, 20), 0x08080a, s * (W - .14), TYRE + .03, -ax, 0, 0, 1.5708, { m: [1, 0, 0, 0], k: 1 }], [box(.2, .24, .015), D, s * (W - .06), .3, -ax + TYRE + .14, .12, 0, 0, PL]); }
    P.push(...two(s => [[ball(.105, 14), 0xfff3d0, s * W * .64, Y + .04, -F + .09, 0, 0, 0, { ...GLOW, k: 1, s: [1.25, .8, .8] }], [box(.26, .09, .05), 0xff1a10, s * W * .62, Y + .12, -R + .0, 0, 0, 0, GLOW], [cyl(.045, .045, .2, 10), 0xb9b6c2, s * .34, .36 + up, -R + .02, 1.57, 0, 0, METAL]]), [box(W * 1.62, .15, .2), D, 0, Y - .24, -F + .06, 0, 0, 0, PL], [box(W * 1.66, .15, .18), D, 0, Y - .22, -R - .04, 0, 0, 0, PL], [box(W * .8, .1, .04), D, 0, Y + .0, -F + .0, 0, 0, 0, PL], [box(.5, .13, .02), 0xfff6e6, 0, Y - .09, -R + .05, 0, 0, 0, PLA], ...two(s => [[cyl(.2, .2, .012, 22), 0xfff6e6, s * (W + .0), Y + .02, -.12, 0, 0, 1.5708, { m: [.4, 0, 0, .1] }]]));
    if (B.pod) P.push([box(.9, .05, .08), D, 0, B.open ? belt + roof : belt + roof + .05, -c1 + .78, 0, 0, 0, PL], ...[-.33, -.11, .11, .33].map(x => [cyl(.085, .07, .07, 14), 0xfff3d0, x, belt + roof + .12, -c1 + .74, 1.57, 0, 0, { ...GLOW, k: 1 }]));
    if (B.wing) P.push([box(W * 1.7, .035, .3), accent, 0, belt + B.wing + .06, -R - .22, -.12, 0, 0, SH], ...two(s => [[box(.03, B.wing, .2), D, s * W * .6, belt + B.wing / 2 + .04, -R - .2, 0, 0, 0, PL], [box(.03, .2, .36), main, s * W * .86, belt + B.wing + .05, -R - .22, 0, 0, 0, SH]]));
    if (B.scoop) P.push([box(.42, .08, .4), D, 0, Y + hood + .05, -1.05, .06, 0, 0, PL]);
    if (B.bull) P.push(tube([-.6, Y - .2, -F - .12], [-.6, Y + .32, -F - .08], .035, 0xb9b6c2, METAL), tube([.6, Y - .2, -F - .12], [.6, Y + .32, -F - .08], .035, 0xb9b6c2, METAL), tube([-.6, Y + .32, -F - .08], [.6, Y + .32, -F - .08], .035, 0xb9b6c2, METAL), tube([-.6, Y + .06, -F - .1], [.6, Y + .06, -F - .1], .03, 0xb9b6c2, METAL));
    if (B.bed) P.push([box(W * 1.5, .02, 1.2), D, 0, Y + .29, 1.3, 0, 0, 0, PL], ...two(s => [tube([s * .72, Y + .26, .5], [s * .6, belt + roof + .03, .5], .035, D, PL)]), tube([-.6, belt + roof + .03, .5], [.6, belt + roof + .03, .5], .035, D, PL), ...[-.34, .34].map(x => [new THREE.TorusGeometry(.24, .1, 8, 18), 0x17161a, x, Y + .4, 1.35, 1.35, 0, 0, RUBS]));
    return join([...G, merge(P)]);
  });
}
const flameGeo = () => memo('flame', () => merge([-1, 1].flatMap(s => [[cone(.09, .75, 8), 0x3a8cff, s * .34, .36, .42, 1.5708, 0, 0, { m: [.5, 3, 0, 0] }], [cone(.05, .45, 8), 0xffe0a0, s * .34, .36, .3, 1.5708, 0, 0, { m: [.5, 3, 0, 0] }]])));
// look: { topper } from the shop sits on the roof
function makeCar(main, B, accent, look = {}) {
  const G = () => new THREE.Group(), root = G(), tilt = G(), spin = G(), bike = G(), man = G(), hd = G(), M = g => new THREE.Mesh(g, kitMat), [R, , W, , c0, c1, roof, , up] = B.shape;
  root.add(tilt); tilt.add(spin); spin.add(bike, man); spin.position.y = .6; bike.position.y = man.position.y = -.6;
  const body = M(carGeo(B, main, accent)), flame = M(flameGeo()), wheels = []; flame.position.z = -R; flame.position.y = up; flame.visible = false; bike.add(body, flame, hd); let blade = null;
  hd.position.set(0, .94 + up + roof - .36, -(c0 + c1) / 2 + .1); hd.scale.setScalar(2.1); if (look.topper) { hd.add(M(topperGeo(look.topper, main, accent))); if (look.topper === 3) { blade = M(bladeGeo()); blade.position.y = .242; hd.add(blade); } }
  for (const ax of [1, 0]) for (const s of [-1, 1]) { const piv = G(), w = M(carWheel(B.rim)); piv.position.set(s * (W - .05), TYRE, -AXLE[ax]); piv.add(w); bike.add(piv); wheels.push([piv, w, ax, s]); }
  root.traverse(o => { o.layers.enable(1); if (o.isMesh) o.castShadow = o.receiveShadow = true; }); flame.castShadow = false;
  return { root, tilt, spin, bike, man, body, hd, blade, flame, wheels, car: true, lean: 0, pitch: 0, roll: 0, s: 0, sv: 0, fall: 0, look: 0, squat: 0, was: 0, turn: 0 };
}
function poseCar(M, r, dt, t) {
  springs(M, r, dt, r.crash > 0); const air = !r.ground, k = 1 - Math.exp(-dt * 10), crash = r.crash > 0, nr = Math.abs(r.d - (poseRider.d || 0)) < 30;
  if (M.nr !== nr) { M.nr = nr; M.root.traverse(o => { if (o.isMesh && o !== M.flame) { o.castShadow = nr; if (nr) o.layers.enable(1); else o.layers.disable(1); } }); }
  // sit on the slope under the wheels, lean out of corners, squat and dive
  const hx = Math.cos(r.yaw) * .8, hz = Math.sin(r.yaw) * .8, side = air || crash ? M.roll : Math.atan2(ground(r.x + hx, r.d - hz) - ground(r.x - hx, r.d + hz), 1.6); M.roll += (cl(side, -.5, .5) - M.roll) * k;
  M.lean += (cl(r.steer * .07 * cl(r.v / 20, 0, 1) - (r.slip || 0) * .1, -.14, .14) - M.lean) * k; const acc = dt > 0 ? cl((r.v - M.was) / dt, -25, 25) : 0; M.was = r.v; M.squat += (acc * .0035 + (r.boost ? .03 : 0) - M.squat) * (1 - Math.exp(-dt * 6));
  M.pitch += (r.pitch - M.pitch) * (1 - Math.exp(-dt * (air ? 3 : 14))); M.turn += (cl(-r.steer * .42 - (r.slip || 0) * .7, -.6, .6) - M.turn) * k;
  M.root.position.set(r.x, r.y, -r.d); M.root.rotation.y = -r.yaw; M.tilt.rotation.set(M.pitch, 0, M.roll); M.body.rotation.set(M.squat, 0, M.lean); M.body.position.y = -cl(M.s * .5, -.04, .13); M.hd.rotation.z = M.lean;
  for (const [piv, w, ax] of M.wheels) { piv.rotation.y = ax ? M.turn : 0; if (!(r.hand && !ax)) w.rotation.x -= r.v * dt / TYRE; piv.position.y = TYRE - (air ? .07 : 0); }
  M.flame.visible = !!r.boost && !crash; if (M.flame.visible) M.flame.scale.set(1, 1, .7 + .5 * Math.abs(Math.sin(t * 47 + r.id)));
  if (crash) {           // barrel roll down the road, end over end for a big one
    const c = cl(1 - r.crash / r.crashDur, 0, 1), z = Math.min(1, c * 1.35), e = 1 - (1 - z) ** 2, h = Math.abs(Math.sin(z * Math.PI * 2)) * (1 - z) * 2.3, side = r.id % 2 ? 1 : -1; M.spin.position.y = .6 + h; M.spin.rotation.set(-e * 6.2832 * .5 * (r.hard ? 2 : 0), side * e * 2.2, side * e * Math.PI * 4);
  } else { M.spin.position.y = .6; M.spin.rotation.set(0, 0, 0); }
  M.root.visible = !(r.safe > 0 && !crash && Math.floor(t * 12) % 3 === 0);
}
const poser = M => M.car ? poseCar : M.board ? poseBoarder : poseRider;
