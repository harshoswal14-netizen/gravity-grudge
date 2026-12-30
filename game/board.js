// Snowboarding: boards, stunts, the frozen version of each map, and the rider's pose.
// It shares the bike's race rules; anything that differs checks C.board.
// Boards line up with BIKES one for one (same strengths), so one saved choice and one network number cover both.
const BOARDS = [
  { name: 'Drifter', about: 'All-mountain twin. Good at everything.', a: 0xff5a36, b: 0xfff2dc, s: [3, 3, 3, 3, 3] },
  { name: 'Longshot', about: 'Stiff downhill board. Fastest flat out.', a: 0x2358e0, b: 0xffd21f, s: [5, 2, 2, 3, 3] },
  { name: 'Razorback', about: 'Deep sidecut. Carves the tightest lines.', a: 0x12a37a, b: 0x10241f, s: [3, 3, 5, 2, 2] },
  { name: 'Icebreaker', about: 'Heavy and hard to knock over.', a: 0x2c2e36, b: 0xff7a1f, s: [4, 2, 2, 2, 5] },
  { name: 'Feather', about: 'Soft park board. Quick start, huge air.', a: 0xf4f2ff, b: 0xd61f7c, s: [2, 4, 3, 5, 1] }
];
const kit = sport => sport ? BOARDS : BIKES;

// ---- stunts --------------------------------------------------------------
// grab: [front hand target, back hand target] on the board. pit / yaw / roll tilt the board under the rider.
const TOE = [.15, .05, .04], HEEL = [-.15, .05, -.05], NOSE = [0, .16, -.72], TAIL = [0, .16, .72], FREE = 0;
const BOARD_STUNTS = {
  XS: { family: 'Flips', n: { name: 'Backflip', dur: 1.05, pts: 90, flip: 1 }, u: { name: 'Frontflip', dur: 1.15, pts: 120, flip: -1 }, d: { name: 'Double backflip', dur: 1.8, pts: 260, flip: 2 }, s: { name: 'Rodeo', dur: 1.35, pts: 180, flip: 1, spin: 1 } },
  XC: { family: 'Spins', n: { name: '360', dur: .9, pts: 80, spin: 1 }, s: { name: '360 mute', dur: 1, pts: 110, spin: 1, grab: [TOE, FREE] }, u: { name: '1080', dur: 2.1, pts: 340, spin: 3 }, d: { name: '720', dur: 1.5, pts: 200, spin: 2 } },
  ST: { family: 'Grabs', n: { name: 'Indy grab', dur: .7, pts: 65, grab: [FREE, TOE] }, s: { name: 'Melon grab', dur: .75, pts: 75, grab: [HEEL, FREE] }, u: { name: 'Nose grab', dur: .8, pts: 90, grab: [NOSE, FREE], pit: .3 }, d: { name: 'Tail grab', dur: .8, pts: 90, grab: [FREE, TAIL], pit: -.3 } },
  TC: { family: 'Style', n: { name: 'Method', dur: .95, pts: 120, grab: [HEEL, FREE], roll: .9, yaw: .5 }, u: { name: 'Rocket air', dur: 1.05, pts: 150, grab: [NOSE, NOSE], pit: .75 }, d: { name: 'Stalefish', dur: .95, pts: 130, grab: [FREE, HEEL], roll: .5 }, s: { name: 'Shifty', dur: .7, pts: 60, yaw: 1.4 } },
  XT: { family: 'Corks', n: { name: 'Cork 360', dur: 1.2, pts: 170, spin: 1, lay: 1.1 }, s: { name: 'Cork 720', dur: 1.7, pts: 270, spin: 2, lay: 1.2 }, u: { name: 'Cork 1080', dur: 2.2, pts: 400, spin: 3, lay: 1.2 }, d: { name: 'Double cork', dur: 2.3, pts: 460, flip: 2, spin: 2 } },
  SC: { family: 'Signature', n: { name: 'Backflip Indy', dur: 1.25, pts: 190, flip: 1, grab: [FREE, TOE] }, s: { name: 'Backflip method', dur: 1.4, pts: 240, flip: 1, grab: [HEEL, FREE], roll: .6 }, u: { name: '720 nose grab', dur: 1.65, pts: 260, spin: 2, grab: [NOSE, FREE], pit: .3 }, d: { name: 'Frontflip tail grab', dur: 1.4, pts: 250, flip: -1, grab: [FREE, TAIL], pit: -.3 } }
};
let TRICKS = STUNTS, TRICK_LIST = [];         // the stunts of the sport being raced
function useSport(board) { TRICKS = board ? BOARD_STUNTS : STUNTS; TRICK_LIST = Object.values(TRICKS).flatMap(F => [F.n, F.u, F.d, F.s]); }

// ---- maps in winter ------------------------------------------------------
const SNOW_ABOUT = ['Fresh powder between the pines, with easy rollers to learn on.', 'Snow on the red rock: jump lines, rails and a canyon gap.', 'The home of the superpipe. Watch for goats.', 'Snowed-in streets. Grind the handrails down the stairways.', 'The rainforest froze over. Long rails and icy rivers.', 'White snow, black rock, live lava. Clear the gaps.', 'The steepest faces on tour with the biggest jump lines.', 'Summit to stadium, with every rail, pipe and kicker there is.'];
const FROST = { pine: 'snowpine', leafy: 'snowpine', leafyG: 'snowpine', fern: 'snowpine', bush: 'snowpine' }, frost = L => L.map(t => FROST[t] || t);
const hexMix = (a, b, k) => [16, 8, 0].reduce((o, s) => o | Math.round(mix(a >> s & 255, b >> s & 255, k)) << s, 0);
function winter(B, i) {             // same route, new surface and more to jump off
  const more = ['line', 'rail', 'rollers', 'pipe'], swap = { whoops: 'rollers', garden: 'rail', table: 'line' };
  const run = B.run.flatMap((t, k) => [swap[t] || t, more[(k + i) % 4]]).filter((t, k, L) => t !== L[k - 1]);
  return { ...B, board: 1, about: SNOW_ABOUT[i], soft: 'snow', trail: 'snow', air: B.air === 'ember' ? 'ember' : 'powder', a: hexMix(0xf4f6ff, B.a, .05), b: hexMix(0xd2dcf4, B.b, .08), dirt: 0x96aeda, fog: hexMix(B.fog, 0xe4e8f6, .5), tuft: 0xb59a6a, tufts: Math.min(90, B.tufts * .2),
    scen: frost(B.scen), density: Math.min(B.density, 80), run, every: B.every * .5, zones: B.zones && B.zones.map(z => [z[0], hexMix(0xf4f6ff, z[1], .05), hexMix(0xd2dcf4, z[2], .08), frost(z[3])]) };
}

// ---- model ---------------------------------------------------------------
function deck(B, colour) {
  return memo('deck' + B.name + colour, () => {
    const p = [], c = [], q = [], N = 26, L = .84, H = .028, top = lin(colour), acc = lin(B.b), edge = lin(0xc9ccd6);
    const hw = z => { const a = Math.abs(z), w = .125 + .035 * (a / .62) ** 2; return a < .62 ? w : .16 * Math.sqrt(Math.max(.02, 1 - ((a - .62) / (L - .62 + .004)) ** 2)); }, lift = z => .025 + .13 * sm(.52, .9, Math.abs(z)) ** 1.5;
    const put = (v, K, m) => { for (const e of v) { p.push(...e); c.push(K.r, K.g, K.b); q.push(...m); } }, GL = [.2, .2, 0, .05];
    for (let i = 0; i < N; i++) {
      const z0 = mix(-L, L, i / N), z1 = mix(-L, L, (i + 1) / N), w0 = hw(z0), w1 = hw(z1), y0 = lift(z0), y1 = lift(z1), X = [-1, -.35, .35, 1];
      for (let j = 0; j < 3; j++) { const P = (z, w, y, s) => [s * w, y, z], a = X[j], b = X[j + 1], K = (j === 1) !== (Math.abs(z0) > .5) ? acc : top; for (const [h, f] of [[H, 1], [0, 0]]) { const A = P(z0, w0, y0 + h, a), E = P(z0, w0, y0 + h, b), F = P(z1, w1, y1 + h, b), G = P(z1, w1, y1 + h, a); put(f ? [A, G, F, A, F, E] : [A, F, G, A, E, F], f ? K : j === 1 ? top : acc, GL); } }
      for (const s of [-1, 1]) { const T0 = [s * w0, y0 + H, z0], T1 = [s * w1, y1 + H, z1], B1 = [s * w1, y1, z1], B0 = [s * w0, y0, z0]; put(s > 0 ? [T0, T1, B1, T0, B1, B0] : [T0, B1, T1, T0, B0, B1], edge, [.3, .9, 0, 0]); }
    }
    const g = build(p, null, c, q); g.computeVertexNormals(); const D = 0x23222b, M2 = { m: [.6, .1, 0, .3] };
    return join([g, merge([-1, 1].flatMap(s => [[box(.25, .025, .15), D, 0, .066, s * .27, 0, 0, 0, M2], [box(.03, .2, .14), D, -.13, .17, s * .27, 0, 0, .16, M2], [box(.05, .03, .16), B.b, .06, .16, s * .27, 0, 0, -.35, M2]]))]);
  });
}
function makeBoarder(shirt, B, helmet, frameCol) {
  const M = makeRider(shirt, BIKES[0], helmet, null), PANTS = 0x2f3040, m = new THREE.Mesh(deck(B, frameCol == null ? B.a : frameCol), kitMat); m.castShadow = m.receiveShadow = true; m.layers.enable(1);
  M.bike.remove(...M.bike.children.slice()); M.bike.add(m); M.board = true;
  const boot = memo('boot', () => merge([[ball(.075, 12), 0x3a3844, 0, .06, -.04, 0, 0, 0, { m: [.7, 0, 0, .6], k: 1, s: [.8, .85, 1.8] }], [cyl(.06, .07, .16, 12), 0x3a3844, 0, .14, .02, 0, 0, 0, { m: [.7, 0, 0, .6], k: 1 }]]));
  for (const l of M.L) { l.thigh.geometry = limbGeo('bt', PANTS, .105, .085, CLOTH); l.shin.geometry = limbGeo('bs', PANTS, .085, .075, CLOTH); l.fore.geometry = limbGeo('bf', shirt, .055, .046, CLOTH); l.foot.geometry = boot; l.pad.visible = false; }
  return M;
}

// The rider stands side-on, chest towards +x (toe side). Limb 0 is the front foot and hand, limb 1 the back.
const bq = new THREE.Quaternion(), SIDEWAYS = new THREE.Quaternion().setFromAxisAngle(UP, -1.35), bPos = V(), bk = V();
function poseBoarder(M, r, dt, t) {
  const air = !r.ground, k = 1 - Math.exp(-dt * 12), crash = r.crash > 0, tr = !crash && r.trick, T = tr ? tr.T : 0, sd = tr ? tr.side : 1, q = tr ? cl(tr.t / tr.dur, 0, 1) : 0, turn = q * q * (3 - 2 * q) * 6.2832, e = T ? Math.pow(Math.sin(Math.PI * q), .6) : 0;
  M.lean += (cl(-r.steer * .85 * cl(r.v / 14, .2, 1), -.8, .8) * (air ? .4 : 1) - M.lean) * k; M.pitch += (r.pitch - M.pitch) * (1 - Math.exp(-dt * (air ? 5 : 16)));
  M.slide = (M.slide || 0) + ((r.grind && !crash ? 1.45 : r.brake && !air ? 1.1 : 0) - (M.slide || 0)) * k; M.air = (M.air || 0) + ((air ? 1 : 0) - (M.air || 0)) * k;
  M.root.position.set(r.x, r.y, -r.d); M.root.rotation.y = -r.yaw; M.tilt.rotation.set(M.pitch, 0, M.lean); M.spin.rotation.set((T.flip || 0) * turn, -(T.spin || 0) * sd * turn, (T.lay || 0) * sd * e); M.spin.position.y = .95;
  const nr = Math.abs(r.d - (poseRider.d || 0)) < 24; if (M.nr !== nr) { M.nr = nr; M.root.traverse(o => { if (o.isMesh) { o.castShadow = nr; if (nr) o.layers.enable(1); else o.layers.disable(1); } }); }
  // board under the feet
  const load = r.load ? Math.min(1, r.load / .35) * .2 : 0, bob = r.ground ? Math.sin(t * 17 + r.id) * .012 * r.v / 20 : 0, grab = T.grab ? e : 0, up = M.air * .1 + e * .1 + grab * .16;
  bq.setFromEuler(eu2.set((T.pit || 0) * e, -M.slide - (T.yaw || 0) * sd * e, (T.roll || 0) * -e, 'YXZ')); bPos.set((T.roll || 0) * -.22 * e, up, 0); M.bike.quaternion.copy(bq); M.bike.position.copy(bPos); M.bike.position.y -= .95;
  const onBoard = p => p.applyQuaternion(bq).add(bPos);
  const low = load + M.air * .08 + grab * .2 + (r.boost ? .14 : 0) + (M.slide > .5 ? .08 : 0), reach = T.grab ? (T.grab[0] === NOSE ? -.2 : T.grab[1] === TAIL ? .2 : 0) * e : 0;
  hip.set(-.12 - load * .3, .86 + bob - low * .75, .03 + reach * .3); chest.set(.05 + low * .3, 1.24 + bob - low, -.06 + reach);
  M.body.position.lerpVectors(hip, chest, .62); v1.subVectors(chest, hip).normalize(); M.body.quaternion.setFromUnitVectors(UP, v1).multiply(SIDEWAYS); M.hd.position.set(chest.x + .02, chest.y + .29, chest.z - .05); M.hd.rotation.set(-.05, -.25 + (r.look || 0), 0);
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1, l = M.L[i];
    pa.set(hip.x, hip.y - .06, hip.z + s * .1); onBoard(pb.set(0, .075, s * .27)); bk.set(1, .15, s * .55); joint(pa, pb, .43, .43, bk); place(l.thigh, pa, pj); v3.set(0, .1, 0).applyQuaternion(bq); place(l.shin, pj, v3.add(pb)); l.foot.position.copy(pb); l.foot.quaternion.copy(bq).multiply(SIDEWAYS);
    pa.set(chest.x + .02, chest.y + .06, chest.z + s * .2); const w = Math.sin(t * 3 + i * 2) * .04 + M.air * .16;
    pb.set(.2 - r.steer * s * .12, .98 + w - low * .6, chest.z + s * .58); const G = T.grab && T.grab[i]; if (G) pb.lerp(onBoard(v3.set(...G)), e); else if (T) pb.y += .3 * e;
    if ((r.punchT || 0) > 0 && !i) { const z = Math.sin(Math.min(1, r.punchT / .34) * Math.PI); pb.lerp(v3.set((r.punchSide || 1) * 1.05, 1.3, -.35), z); }
    if (crash) pb.set(.3 * Math.sin(t * 15 + i), 1.45 + .3 * Math.sin(t * 17 + i * 2), s * .7);
    bendE.set(-.3, -.5, s * .8); joint(pa, pb, .36, .36, bendE); place(l.up, pa, pj); place(l.fore, pj, pb); l.hand.position.copy(pb);
  }
  if (crash) { const z = Math.min(1, (1 - r.crash / r.crashDur) * 1.7); M.spin.rotation.set(-z * 7.4, z * 2, z * 1.2); M.spin.position.y = .95 + Math.sin(z * Math.PI) * 1.2 - z * .6; }
  M.man.position.set(0, -.95, 0); M.man.rotation.set(0, 0, 0); M.root.visible = !(r.safe > 0 && !crash && Math.floor(t * 12) % 3 === 0);
}
