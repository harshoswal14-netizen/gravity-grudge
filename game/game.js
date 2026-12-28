// Rules, physics, rivals, input, camera and screens.
{
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const GRAV = 15, DT = 1 / 60;

// ---- saved progress -----------------------------------------------------
const UPS = [['speed', 'Drivetrain', 'Higher top speed'], ['accel', 'Legs', 'Faster out of crashes'], ['grip', 'Tyres', 'Sharper steering, less drag off trail'], ['power', 'Fists', 'Hits do more damage']];
const save = { cash: 0, open: 1, up: { speed: 0, accel: 0, grip: 0, power: 0 }, best: {}, sound: true, course: 0, races: 0, bike: 0, weather: 0, time: 0, gfx: 0, tour: {}, hints: true };
try { const s = JSON.parse(localStorage.getItem('gravity-grudge-v1')); if (s) Object.assign(save, s, { up: { ...save.up, ...s.up } }); } catch (e) {}
const store = () => { try { localStorage.setItem('gravity-grudge-v1', JSON.stringify(save)); } catch (e) {} };
const price = l => 250 + l * 250;

// ---- renderer -----------------------------------------------------------
let ren;
try { ren = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' }); }
catch (e) { $('load').textContent = 'This browser can\'t show 3D graphics. Try a recent version of Chrome or Safari.'; throw e; }
if (!ren.capabilities.isWebGL2) $('load').textContent = 'This browser is too old for these graphics. Try a recent version of Chrome or Safari.';
ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap; ren.info.autoReset = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(65, 1, .3, 1500); scene.fog = new THREE.Fog(0, 1, 340);
const sun = new THREE.DirectionalLight(0xffffff, 1), lamp = new THREE.SpotLight(0xffe2b0, 5, 75, .52, .7, 1);
sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 34, bottom: -30, near: 1, far: 190 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .05; sun.layers.enable(1); lamp.layers.enable(1); lamp.visible = false;
scene.add(sun, sun.target, lamp, lamp.target, Fx.pts, Fx.chips); Post.init(ren); Fx.ratio(() => ren.getPixelRatio());
const phone = matchMedia('(pointer:coarse)').matches; let lvl = 2, squeeze = 1;
function quality() { const L = Post.level(lvl, squeeze); GRASS = L.grass; if (sun.shadow.mapSize.x !== L.shadow) { sun.shadow.mapSize.set(L.shadow, L.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } }
function pickQuality() { lvl = save.gfx ? save.gfx - 1 : phone ? 1 : 2; squeeze = 1; quality(); }
function resize() { VIEW.fit(); cam.aspect = VIEW.w / VIEW.h; cam.updateProjectionMatrix(); Post.size(squeeze); }
addEventListener('resize', resize); pickQuality(); resize();
const { puff, chip } = Fx;

// ---- race state ---------------------------------------------------------
const CAST = [['You', 0xffe14a, 0xff5a36, 0xffe14a], ['Moss', 0x3fa36a, 0xe8e4ee, 0x2c6f4a], ['Vex', 0xb04fd0, 0x36e0b8, 0x4a2560], ['Dozer', 0xff7a2a, 0x3a3542, 0xf0f0f0], ['Pike', 0x3f78e0, 0xffd23a, 0x3f78e0], ['Hexa', 0xe03a5a, 0xffffff, 0x26222c]];
let mode = 'load', riders = [], me, time = 0, raceT = 0, count = 0, acc = 0, chunks = {}, courseGroup, picksIM = {}, goats = [], shots = [], shake = 0, slow = 0, camYaw = 0, camY = 0, earned = 0, stats, popT = 0, lastPick = 0, demo = false, resultT = 0;
const inp = { x: 0, y: 0, down: new Set(), t: {}, load: false };

function loadCourse(i) {
  if (courseGroup) { for (const k in chunks) dropChunk(k); scene.remove(courseGroup); }
  generate(i); makeTerrMat(); chunks = {};
  courseGroup = new THREE.Group(); scene.add(courseGroup); relight();
  courseGroup.add(gate(8, 'START', 0xffe14a), gate(C.len, 'FINISH', 0xff5a36));
  picksIM = {}; for (const kind of ['coin', 'bottle', 'can']) { const L = R.picks.filter(p => p.kind === kind); const im = new THREE.InstancedMesh(GEO[kind], propMat, Math.max(1, L.length)); im.frustumCulled = false; im.layers.enable(1); L.forEach((p, q) => { p.i = q; im.setColorAt(q, col.set(0xffffff)); setPick(im, p, 0); }); picksIM[kind] = im; courseGroup.add(im); }
  R.picks.sort((a, b) => a.d - b.d);
  goats = R.goats.map(g => { const m = new THREE.Mesh(GEO[g.kind], propMat); if (g.kind === 'boulder') m.scale.setScalar(1.35); m.castShadow = true; m.layers.enable(1); courseGroup.add(m); return { ...g, m, x: 0 }; });
  shots.forEach(s => scene.remove(s.m)); shots = [];
}
function relight() { setSky(ren, scene, sun, save.time, save.weather); lamp.visible = Sky.night; Fx.setAir(scene, save.weather); Snd.rain(save.weather === 2 ? C.soft === 'snow' ? .15 : 1 : 0); fresh = true; }
let fresh = true;
const setPick = (im, p, rot) => { const s = p.on ? 1.25 : 0; im.setMatrixAt(p.i, m4.compose(v1.set(p.x, p.y, -p.d), qt.setFromAxisAngle(UP, rot), v2.set(s, s, s))); im.instanceMatrix.needsUpdate = true; };
function dropChunk(k) { const g = chunks[k]; courseGroup.remove(g); g.own.forEach(o => o.dispose && o.dispose()); delete chunks[k]; }
function stream(d, all) {
  const a = Math.floor((d - 40) / CH), b = Math.floor((d + 335) / CH);
  for (const k in chunks) if (+k < a || +k > b) dropChunk(k);
  for (let c = Math.max(-1, a); c <= b; c++) if (!chunks[c]) { courseGroup.add(chunks[c] = buildChunk(c)); if (!all) break; }
  for (const k in chunks) detail(+k, chunks[k], d);
}
function lineUp() {
  riders.forEach(r => scene.remove(r.M.root)); riders = CAST.map((c, i) => {
    const B = i ? BIKES[i - 1] : BIKES[save.bike], M = makeRider(c[1], B, c[3], i ? c[2] : null); scene.add(M.root); const slot = i ? i - 1 + (i > 2 ? 1 : 0) : 2, d = 4 - (slot % 2) * 1.8, x = cx(d) + (slot - 2.5) * 2.5;
    return { id: i, B, name: c[0], ai: i > 0, M, x, d, y: surface(x, d), v: 0, vy: 0, yaw: 0, steer: 0, pitch: 0, ground: true, airT: 0, hp: 100, en: 45, crash: 0, crashDur: 1.8, safe: 0, punchT: 0, cool: 0, ammo: 0, trick: null, pts: 0, combo: 0, lane: (Math.random() - .5) * 1.2, laneT: 0, useAlt: false, skill: C.skill * (1.035 - .018 * i), done: 0, stagger: 0 };
  });
  me = riders[0];
}

// ---- riding -------------------------------------------------------------
function wipe(r, why, by) {
  if (r.crash > 0 || r.safe > 0) return;
  r.crash = r.crashDur; r.trick = null; r.pts = 0; r.combo = 0; r.boost = false; puff(r.x, r.y + .4, r.d, 14, C.dirt, 3, 1, .4); chip(r.x, r.y + .3, r.d, 9, C.rock, 5);
  if (r === me) { pop(why); Snd.play('crash'); shake = 1; stats.crash++; }
  if (by === me) { me.en = Math.min(100, me.en + 40); gain(100); stats.ko++; pop('Knockout!', r.name + ' is down. +$100'); Snd.play('crash'); slow = .35; }
}
function recover(r) {
  const useAlt = Math.abs(alt(r.d)) > 12 && Math.abs(r.x - cx(r.d) - alt(r.d)) < Math.abs(r.x - cx(r.d)), f = d => cx(d) + (useAlt ? alt(d) : 0);
  // don't put anyone back on top of a boulder
  for (let k = 0; k < 6; k++) { const o = near(r.d + 5).some(o => !o.hidden && Math.abs(o.d - r.d - 5) < 11 && Math.abs(o.x - f(r.d)) < o.r + 1.2); if (!o) break; r.d += 5; }
  const G = R.feats.find(q => q.t === 'gap' && r.d > q.a - 42 && r.d < q.g1 + 4); if (G) r.d = r.d > G.g0 - 1 ? G.g1 + 6 : G.a - 42;       // past the gap, or back far enough for a run-up
  r.x = f(r.d); r.y = surface(r.x, r.d, ground(r.x, r.d)); r.yaw = Math.atan(tan(f, r.d)); r.v = 9; r.vy = 0; r.ground = true; r.safe = 1.6; r.hp = 100; r.crash = 0; r.steer = 0; r.trick = r.next = null; r.over = false; r.load = 0;
}
const near = d => { const c = Math.floor(d / CH), a = R.obs[c] || [], q = (d - c * CH) > CH - 8 ? R.obs[c + 1] : d - c * CH < 8 ? R.obs[c - 1] : null; return q ? a.concat(q) : a; };
function hop(r, load = .2) {      // holding the button longer loads a bigger hop
  if (r.crash > 0 || !r.ground) return; const k = Math.min(1, load / .35);
  r.ground = false; r.airT = 0; r.load = 0; r.vy += (r.onRamp > .45 ? 2.6 + k * 2.6 : 4.2 + k * 2.4) + (r === me ? (r.B.s[3] - 3) * .35 : 0); if (r === me) { Snd.play('hop'); if (r.onRamp > .45) pop('Big air!'); }
}
// how long until this rider touches down
function airLeft(r) { let y = r.y, vy = r.vy, x = r.x, d = r.d; const hx = Math.sin(r.yaw) * r.v * .08, hd = Math.cos(r.yaw) * r.v * .08; for (let t = 0; t < 4.5; t += .08) { vy -= GRAV * .08; y += vy * .08; x += hx; d += hd; if (y <= surface(x, d)) return t; } return 4.5; }
function stunt(r, T, side) {
  if (r.ground || r.crash > 0) return; if (r.trick) { r.next = [T, side]; return; }
  r.trick = { T, t: 0, dur: T.dur * (r === me ? 1 - (r.B.s[3] - 3) * .03 : 1), side }; if (r === me) { pop(T.name); Snd.play('swing'); }
}
const pickStunt = (pair, x, y) => { const F = STUNTS[pair], side = x < 0 ? -1 : 1; return Math.hypot(x, y) < .42 ? [F.n, 1] : Math.abs(x) >= Math.abs(y) ? [F.s, side] : [y > 0 ? F.u : F.d, 1]; };
function hit(r) {
  if (r.crash > 0 || r.cool > 0) return;
  if (!r.ground) return;
  let best = null, bd = 9;
  for (const o of riders) if (o !== r && o.crash <= 0) { const dx = o.x - r.x, dd = o.d - r.d; if (Math.abs(dx) < 3.6 && Math.abs(dd) < 3 && Math.abs(o.y - r.y) < 2.5) { const q = Math.abs(dx) + Math.abs(dd); if (q < bd) { bd = q; best = o; } } }
  if (!best && r.ammo > 0) return toss(r);
  r.punchT = .34; r.cool = .42; r.punchSide = best ? (best.x > r.x ? 1 : -1) : (r.steer < 0 ? -1 : 1);
  if (r === me) Snd.play('swing');
  if (best) hurt(best, r, 34 * (r === me ? 1 + save.up.power * .16 : .62), Math.sign(best.x - r.x) || 1);
}
function hurt(o, by, dmg, dir) {
  if (o.safe > 0) return;
  o.hp -= dmg * (o === me ? 1 - (me.B.s[4] - 3) * .1 : 1); o.stagger = .45; o.yaw += dir * .22; o.v *= .9; puff(o.x, o.y + 1.2, o.d, 5, 0xfff6e6, 2.5, .25, .5);
  if (o === me || by === me) { Snd.play('hit'); shake = Math.max(shake, .45); if (by === me) me.en = Math.min(100, me.en + 12); }
  if (o.hp <= 0) wipe(o, by.name + ' knocked you off!', by);
}
function toss(r) {
  r.ammo--; r.cool = .5; r.punchT = .34; r.punchSide = 1;
  let tg = null; for (const o of riders) if (o !== r && o.d > r.d + 2 && o.d < r.d + 75 && o.crash <= 0 && (!tg || o.d < tg.d)) tg = o;
  const m = new THREE.Mesh(GEO.can, propMat); scene.add(m); shots.push({ m, x: r.x, y: r.y + 1.4, d: r.d + 1, by: r, tg, t: 0, v: Math.max(r.v, 12) + 26, yaw: r.yaw }); if (r === me) Snd.play('swing');
}
function land(r) {
  const rough = r.airT > .5; r.ground = true;
  if (r.trick) { if (r.trick.t < r.trick.dur * .84) { wipe(r, 'Bailed the ' + r.trick.T.name.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase()) + '!'); return; } bank(r); }
  if (r.pts) {
    const p = r.pts * r.combo; r.en = Math.min(100, r.en + p * .3); r.v += 2.5;
    if (r === me) { gain(p); stats.trick += p; stats.stunts += r.combo; stats.best = Math.max(stats.best, p); pop(r.combo > 1 ? r.combo + '-stunt combo!' : r.last, '+$' + p); Snd.play('trick'); }
    r.pts = 0; r.combo = 0;
  }
  if (rough) { puff(r.x, r.y, r.d, 9, wet(r) ? 0x9fb4c0 : C.dirt, 2.6, .8, .38); chip(r.x, r.y, r.d, 5, C.rock, 3); if (r === me) { Snd.play('land'); shake = Math.max(shake, .3); } }
}
function bank(r) { r.pts += r.trick.T.pts; r.combo++; r.last = r.trick.T.name; r.trick = null; if (r.next && !r.ground) { const n = r.next; r.next = null; stunt(r, ...n); } }

const wet = r => save.weather === 2 && C.soft !== 'snow';
function ride(r, dt) {
  if (r.crash > 0) {
    r.crash -= dt; r.v *= Math.exp(-dt * 1.6); r.d += r.v * Math.cos(r.yaw) * dt; r.x += r.v * Math.sin(r.yaw) * dt; r.vy -= GRAV * dt; r.y += r.vy * dt;
    const g = surface(r.x, r.d, r.y); if (r.y < g && !r.over) { r.y = g; r.vy = 0; } if (r.crash <= 0) recover(r); return;
  }
  for (const k of ['safe', 'punchT', 'cool', 'stagger']) if (r[k] > 0) r[k] -= dt;
  r.hp = Math.min(100, r.hp + dt * 5); if (r.ai) think(r, dt);
  const up = r === me ? save.up : null, A = alt(r.d), offC = r.x - cx(r.d), onAlt = Math.abs(A) > 6 && Math.abs(offC - A) < Math.abs(offC);
  const tyaw = Math.atan(tan(cx, r.d + r.v * .22) + (onAlt ? tan(alt, r.d + r.v * .22) : 0));
  const st = r.stagger > 0 ? r.steer * .3 : r.steer, turn = (1.55 + (up ? up.grip * .09 + (r.B.s[2] - 3) * .09 : .2)) * (save.weather === 2 && up ? .9 : 1) * (r.ground ? 1 : .4);
  r.yaw += st * turn * dt; r.yaw += (tyaw - r.yaw) * (1 - Math.exp(-dt * (r.ground ? 1.5 : .7) * (1 - .55 * Math.abs(st)))); r.yaw = cl(r.yaw, -1.25, 1.25);
  // speed
  const g0 = surface(r.x, r.d, r.y), td = S.td, Z = r.ground && S.zone ? S.zone.t : '', hx = Math.sin(r.yaw), hd = Math.cos(r.yaw); r.onRamp = S.ramp;
  let rough = sm(0, 3, td); if (Z === 'garden') rough = Math.max(rough, .22); if (Z && r === me && Z !== 'gap') shake = Math.max(shake, { garden: .2, stairs: .16 }[Z] || 0);
  if (Z === 'ford') { r.v *= Math.exp(-dt * .9); if (Math.random() < .7) puff(r.x, r.y + .1, r.d, 3, 0xc4d6da, 3.2, .4, .5, .7); }
  r.boost = r.wantBoost && r.ground && r.en > 0 && !r.done; if (r.boost) r.en = Math.max(0, r.en - 24 * dt);
  if (r.ground) {
    const slope = ground(r.x + hx * 1.5, r.d + hd * 1.5) - ground(r.x - hx * 1.5, r.d - hd * 1.5), top = (up ? 25.5 + up.speed * .85 + (r.B.s[0] - 3) * .5 : 26.5 * r.pace) + (r.boost ? 11 : 0), P = (up ? 7 + up.accel * 1.1 + (r.B.s[1] - 3) * .7 : 8) + (r.boost ? 9 : 0);
    let a = P * Math.max(0, 1 - r.v / top) - slope / 3 * GRAV * .5 - .0026 * r.v * r.v - rough * r.v * (.3 - (up ? up.grip * .03 : 0));
    if (r.brake || r.done) a = -(r.done ? 9 : 15) + (r.v < 6 ? 6 : 0); r.v = Math.max(r.done || r.brake ? 0 : 4, r.v + a * dt);
    if (Math.random() < r.v * dt * (rough ? 1.4 : .5) && Math.abs(r.d - me.d) < 60) { const w = wet(r), bx = r.x - hx * .6, bd = r.d - hd * .6; puff(bx, r.y, bd, 1, w ? 0xa9bcc8 : rough > .5 ? C.b : C.dirt, w ? 2 : 1.2, w ? .3 : .75, w ? .42 : .3, w ? .7 : .06); if (Math.random() < .16) chip(bx, r.y, bd, 1, rough > .5 ? C.b : C.rock, 2.2); }
  }
  r.x += hx * r.v * dt; r.d += hd * r.v * dt; if (r.d > C.len + 105) r.v = 0;
  // height
  const g = surface(r.x, r.d, r.y), over = S.over, cliff = S.cliff; r.vy -= GRAV * dt; const ny = r.y + r.vy * dt;
  if (r.ground) {
    if (ny > g + .07) { r.ground = false; r.airT = 0; r.y = ny; if (r.load > .04 && ny > g + .3) { r.vy += 1.6 + Math.min(1, r.load / .35) * 2.6; pop('Perfect pop!'); Snd.play('hop'); } r.load = 0; }
    else { r.vy = cl((g - r.y) / dt, -r.v * 1.2, r.v * .62); r.y = g; r.pitch = Math.atan2(g - g0, Math.max(.05, r.v * dt)); if (r.v < 1) r.pitch = 0; }
  } else {
    r.airT += dt; r.y = ny; r.pitch = cl(r.vy / 30, -.5, .35); if (r.trick && (r.trick.t += dt) >= r.trick.dur) bank(r);
    if (ny <= g) { r.y = g; land(r); r.vy = cl(r.vy, -r.v * .5, 0); }
  }
  if (r.crash > 0) return;
  const G = inChasm(r.d); if (G && r.d > G.g0 + .4 && r.d < G.g1 - .2 && r.y < mix(G.y0, G.y1, (r.d - G.g0) / (G.g1 - G.g0)) - 1.7) { r.safe = 0; r.v = 3; wipe(r, C.lava ? 'Into the lava!' : 'Short of the gap!'); if (C.lava) puff(r.x, r.y + .5, r.d, 14, 0xff6a20, 3, 1.1, .8, -.1); return; }
  if (cliff && over > 7 && !r.done) { r.over = true; r.safe = 0; r.vy = Math.min(r.vy, 0); wipe(r, 'Over the edge!'); return; }
  if (over > 15) { r.x -= Math.sign(offC) * (over - 15) * .3; r.v *= .985; }
  // solid things
  if (r.safe <= 0 && !r.done) for (const o of near(r.d)) {
    const dx = r.x - o.x, dd = r.d - o.d; if (Math.abs(dd) > 3 || r.y > o.y + o.h) continue;
    const hitIt = o.type === 'log' ? Math.abs(dd - dx * -Math.sin(o.rot)) < .6 && Math.abs(dx) < 2.8 : dx * dx + dd * dd < (o.r + .3) ** 2;
    if (hitIt) { if (r.ai && o.pass !== r.id && Math.random() < .72) { o.pass = r.id; r.safe = .35; r.v *= .8; } else wipe(r, o.type === 'log' ? 'Hop over the logs!' : { cactus: 'Cactus!', pine: 'Tree!', snowpine: 'Tree!', leafy: 'Tree!', leafyG: 'Tree!', palm: 'Tree!', dead: 'Tree!', house: 'Brick wall!' }[o.type] || 'Rock!'); break; }
  }
  if (r.safe <= 0) for (const q of goats) if (Math.abs(q.d - r.d) < 1.1 && Math.abs(q.x - r.x) < 1.1 && r.y < q.y + 1.7) wipe(r, q.kind === 'goat' ? 'Goat!' : 'Rolling boulder!');
}
function think(r, dt) {
  const f = d => cx(d) + (r.useAlt ? alt(d) : 0); r.laneT -= dt;
  if (r.laneT <= 0) { r.laneT = 1.2 + Math.random() * 2; r.lane = (Math.random() - .5) * 1.3; }
  for (const s of C.splits) if (Math.abs(r.d - s[0]) < 1) r.useAlt = Math.random() < .4;
  if (!alt(r.d + 20)) r.useAlt = false;
  let want = r.lane * (r.useAlt ? 1.5 : wid(r.d) - 2.5);
  const la = r.d + 7 + r.v * .75; for (const o of near(la)) if (!o.hidden && o.d > r.d && o.d < la + 8) { const off = o.x - f(o.d); if (Math.abs(off - want) < o.r + 1.3) { want = off + (off > 0 ? -1 : 1) * (o.r + 2); if (o.type === 'log' && o.d - r.d < 7 && r.ground && Math.random() < .3) hop(r); } }
  const gap = me.d - r.d, dx = me.x - r.x; r.pace = r.skill + cl(gap / 160, -.13, .14);
  const beside = Math.abs(gap) < 6 && Math.abs(dx) < 9 && me.crash <= 0 && me.safe <= 0;
  if (beside && r.id % 2 && raceT > 6) want = me.x - f(r.d) - Math.sign(dx) * 1.7;
  const F = R.feats.find(q => q.off && r.d > q.a - 48 && r.d < (q.g0 || q.a + 14) && (q.t !== 'ladder' || r.id % 2)); if (F) { want = F.off; if (F.t === 'gap' && r.v < 23 && r.en > 5) r.en = Math.max(r.en, 51); }
  const aim = Math.atan(tan(f, r.d + 6) + cl((want - (r.x - f(r.d))) / 14, -.7, .7)); r.steer += (cl((aim - r.yaw) * 4.5, -1, 1) - r.steer) * (1 - Math.exp(-dt * 9));
  if (raceT > 6 && r.cool <= 0 && r.ground) { let foe = beside && Math.abs(gap) < 2.6 && Math.abs(dx) < 3.2; if (foe && Math.random() < dt * 1.5) hit(r); else if (r.ammo && gap > 8 && gap < 55 && Math.random() < dt * .25) hit(r); }
  r.wantBoost = r.en > 50 ? true : r.en < 6 ? false : r.wantBoost; r.en = Math.min(100, r.en + dt * 2.5);
  if (!r.ground && !r.trick && r.airT > .1 && r.airT < .12 && Math.random() < (demo && r === me ? .9 : .4)) { const left = airLeft(r) * .85, L = Object.values(STUNTS).flatMap(F => [F.n, F.s, F.u, F.d]).filter(T => T.dur < left); if (L.length) stunt(r, L[Math.floor(Math.random() * L.length)], Math.random() < .5 ? -1 : 1); }
}
function gain(n) { earned += n; $('cash').textContent = '$' + earned; }

function step(dt) {
  raceT += dt; time += dt;
  if (demo) { me.pace = 1; me.skill = 1; think(me, dt); inp.steer = me.steer; me.wantBoost = me.en > 30; }
  else { const t = Math.sign(inp.x) * Math.abs(inp.x) ** 1.25; me.steer += (t - me.steer) * (1 - Math.exp(-dt * 11)); me.wantBoost = inp.down.has('T'); me.brake = inp.down.has('C') && me.ground; if (inp.load && me.ground) me.load = Math.min(.5, (me.load || 0) + dt); }
  const wasB = me.boost;
  for (const q of goats) { const w = wid(q.d) + 1.5, s = Math.sin(raceT * .55 + q.ph); q.x = cx(q.d) + s * w; q.y = ground(q.x, q.d); }
  for (const r of riders) ride(r, dt);
  if (me.boost && !wasB) Snd.play('boost');
  // bumping
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { const a = riders[i], b = riders[j]; if (a.crash > 0 || b.crash > 0) continue; const dx = b.x - a.x, dd = b.d - a.d; if (Math.abs(dx) < 1 && Math.abs(dd) < 1.5 && Math.abs(a.y - b.y) < 1.2) { const p = (1 - Math.abs(dx)) * .12 * (dx < 0 ? -1 : 1); a.x -= p; b.x += p; } }
  // pickups
  for (const p of R.picks) { if (p.d < me.d - 60) continue; if (p.d > me.d + 60) break; if (p.on) for (const r of riders) if (Math.abs(p.d - r.d) < 1.3 && Math.abs(p.x - r.x) < 1.35 && Math.abs(p.y - r.y - .8) < 1.7 && r.crash <= 0 && (!r.ai || p.kind !== 'coin')) {
    p.on = false; setPick(picksIM[p.kind], p, 0);
    if (p.kind === 'bottle') r.en = Math.min(100, r.en + 35); if (p.kind === 'can') r.ammo = Math.min(5, r.ammo + 2);
    if (r === me) { if (p.kind === 'coin') { gain(10); Snd.play('coin'); } else { Snd.play('pick'); pop(p.kind === 'can' ? 'Cans to throw' : 'Energy'); } } break; } }
  // thrown cans
  shots = shots.filter(s => {
    s.t += dt; if (s.tg && s.tg.crash <= 0) { const a = Math.atan2(s.tg.x - s.x, Math.max(1, s.tg.d - s.d)); s.yaw += (a - s.yaw) * Math.min(1, dt * 9); } else s.yaw += (Math.atan(tan(cx, s.d)) - s.yaw) * dt * 4;
    s.x += Math.sin(s.yaw) * s.v * dt; s.d += Math.cos(s.yaw) * s.v * dt; s.y += ((s.tg ? s.tg.y : ground(s.x, s.d)) + 1.2 - s.y) * Math.min(1, dt * 8);
    s.m.position.set(s.x, s.y, -s.d); s.m.rotation.set(s.t * 14, 0, s.t * 9);
    for (const o of riders) if (o !== s.by && o.crash <= 0 && Math.abs(o.d - s.d) < 1.6 && Math.abs(o.x - s.x) < 1.1 && Math.abs(o.y + 1 - s.y) < 1.6) { hurt(o, s.by, s.by === me ? 60 + save.up.power * 8 : 40, Math.sin(s.yaw) || 1); scene.remove(s.m); return false; }
    if (s.t > 3) { scene.remove(s.m); return false; } return true;
  });
  for (const r of riders) if (!r.done && r.d >= C.len) { r.done = raceT; if (r === me) { const p = place1(); if (p <= 3) for (const c of [0xff5a36, 0xffe14a, 0x5fe0c0, 0x5a8cff]) puff(me.x, me.y + 2.5, me.d + 6, 22, c, 6, .22, 1, .25); pop(p === 1 ? 'You win!' : 'Finished ' + ord(p)); Snd.play('trick'); resultT = 2.6; } }
  if (resultT > 0 && (resultT -= dt) <= 0) finish();
}
const ranked = () => [...riders].sort((a, b) => (a.done || 1e9) - (b.done || 1e9) || b.d - a.d), place1 = () => ranked().indexOf(me) + 1;
const ord = n => n + (['th', 'st', 'nd', 'rd'][n] || 'th'), clock = s => Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0');

// ---- camera -------------------------------------------------------------
function camera(dt) {
  if (mode === 'setup') {
    const a = 1.25 + Math.sin(time * .35) * .5, tall = false, r = 4.7, rx = Math.cos(a), rz = Math.sin(a), sh = tall ? 0 : .75; cam.fov = 40;
    cam.position.set(me.x + Math.sin(a) * r, me.y + 1, -me.d - Math.cos(a) * r); cam.lookAt(me.x - rx * sh, me.y + .42, -me.d - rz * sh); cam.updateProjectionMatrix();
  } else if (mode === 'menu' || mode === 'load') {
    const a = .55 + Math.sin(time * .25) * .35, tall = false, r = tall ? 6.4 : 5.4; cam.fov = 52;
    cam.position.set(me.x + Math.sin(a) * r, me.y + 1.5, -me.d - Math.cos(a) * r); cam.lookAt(me.x + (tall ? 0 : 1.7 * Math.cos(a)), me.y + .12, -me.d + (tall ? 0 : 1.7 * Math.sin(a))); cam.updateProjectionMatrix();
  } else {
    const tall = false, back = tall ? 7.4 : 6.2, k = 1 - Math.exp(-dt * 5.5); camYaw += (me.yaw - camYaw) * k;
    const sx = Math.sin(camYaw), cd = Math.cos(camYaw); if (!me.over) camY += (me.y - camY) * (1 - Math.exp(-dt * (me.ground ? 14 : 9)));
    const bx = me.x - sx * back, bd = me.d - cd * back, y = Math.max(camY + 3.3, ground(bx, bd) + 1.5); shake *= Math.exp(-dt * 5); const j = calm ? 0 : shake * .22;
    cam.position.set(bx + (Math.random() - .5) * j, y + (Math.random() - .5) * j, -bd); cam.lookAt(me.x + sx * 7, camY + .1, -(me.d + cd * 7));
    if (!me.ground && !calm) { const z = sm(.5, 1.4, me.airT); cam.position.y += z * .5; }
    const f = 60 + (calm ? 0 : cl(me.v - 14, 0, 26) * .75); cam.fov += (f - cam.fov) * (1 - Math.exp(-dt * 4)); cam.updateProjectionMatrix();
  }
  Sky.group.position.copy(cam.position); const q = 60 / sun.shadow.mapSize.x * 8, sx = Math.round(me.x / q) * q, sz = Math.round((-me.d - 11) / q) * q; sun.target.position.set(sx, me.y, sz); sun.position.copy(sun.target.position).addScaledVector(Sky.dir, 90);
  lamp.visible = Sky.night || mode === 'setup' && save.weather === 2;
  if (mode === 'setup') { lamp.intensity = 2.2; lamp.position.copy(cam.position).add(v1.set(0, 2.2, 0)); lamp.target.position.set(me.x, me.y + .6, -me.d); }
  else if (lamp.visible) { lamp.intensity = 5; const hx = Math.sin(me.yaw), hd = Math.cos(me.yaw); lamp.position.set(me.x + hx * .6, me.y + 1.5, -me.d - hd * .6); lamp.target.position.set(me.x + hx * 14, me.y - 3.1, -me.d - hd * 14); }
}

// ---- heads-up display ---------------------------------------------------
function pop(t, s) { const e = $('pop'); e.textContent = t; if (s) { const k = document.createElement('small'); k.textContent = s; e.append(k); } e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); popT = 1.4; }
const TIPS = [[1, 'Left stick steers'], [5, 'Hold Cross, let go to hop. Let go at the lip of a ramp for a perfect pop'], [12, 'In the air: stick plus two buttons does a stunt'], [18, 'Try Cross and Square together for a backflip'], [25, 'Square hits a rival beside you'], [31, 'Hold Triangle to spend the green bar on boost']];
const SHAPE = { X: '<path d="m5 5 14 14M19 5 5 19"/>', S: '<path d="M4.5 4.5h15v15h-15z"/>', C: '<circle cx="12" cy="12" r="8.2"/>', T: '<path d="M12 4 21 19.5H3z"/>' }, sym = k => `<svg class="sy s${k}" viewBox="0 0 24 24" aria-hidden="true">${SHAPE[k]}</svg>`;
for (const [k, n] of [['T', 'Boost'], ['C', 'Brake'], ['X', 'Hop'], ['S', 'Hit']]) $('b' + k).innerHTML = sym(k) + `<span>${n}</span>`;
let hintKey = '';
function hints() {           // which stunts the current stick direction gives, and whether there is time
  const on = save.hints && !me.ground && me.crash <= 0 && mode === 'race', left = on ? airLeft(me) : 0, show = on && (left > .6 || !$('hint').hidden && left > .15); $('hint').hidden = !show; $('pad').classList.toggle('air', !me.ground); if (!show) return;
  const busy = me.trick ? me.trick.dur - me.trick.t : 0, L = Object.keys(STUNTS).map(k => [k, pickStunt(k, inp.x, inp.y)[0]]), key = L.map(([k, T]) => T.name + (T.dur * .84 + busy < left)).join(); if (key === hintKey) return; hintKey = key;
  $('hint').innerHTML = L.map(([k, T]) => `<div class="${T.dur * .84 + busy < left ? '' : 'no'}">${sym(k[0])}${sym(k[1])}<em>${T.name}</em></div>`).join('');
}
let hudT = 0;
function hud(dt) {
  if (popT > 0 && (popT -= dt) <= 0) $('pop').textContent = '';
  if ((hudT -= dt) > 0) return; hudT = .08;
  const p = place1(); if (hud.p !== p) { hud.p = p; $('pos').innerHTML = p + '<small>/6</small>'; }
  $('en').style.transform = `scaleX(${me.en / 100})`; $('hpi').style.transform = `scaleX(${Math.max(0, me.hp) / 100})`; $('spd').firstChild.data = Math.round(me.v * 2.6);
  riders.forEach((r, i) => $('line').children[5 - i].style.left = cl(r.d / C.len, 0, 1) * 100 + '%');
  $('ammo').textContent = me.ammo ? me.ammo + (me.ammo > 1 ? ' cans' : ' can') : ''; hints();
  let tip = ''; if (save.races < 1 && mode === 'race') for (const [t, s] of TIPS) if (raceT > t && raceT < t + 5) tip = s; $('tip').hidden = !tip; if (tip) $('tip').textContent = tip;
}
$('line').innerHTML = [...CAST].reverse().map((c, i) => `<i class="${i === 5 ? 'me' : ''}" style="background:#${c[1].toString(16).padStart(6, '0')}"></i>`).join('');

// ---- screens ------------------------------------------------------------
const show = id => ['menu', 'setup', 'garage', 'stunts', 'tour', 'pause', 'result'].forEach(s => $(s).hidden = s !== id);
function menu() {
  mode = 'menu'; Snd.music(false); $('hud').hidden = true; show('menu'); $('load').textContent = `Eight rounds, one world title. $${save.cash} in the bank`; $('foot').hidden = false; $('bSnd').textContent = save.sound ? 'Sound on' : 'Sound off'; $('bGfx').textContent = 'Graphics: ' + ['Auto', 'Low', 'Medium', 'High'][save.gfx]; riders.forEach(r => r.M.root.visible = true);
  $('courses').innerHTML = COURSES.map((c, i) => `<button data-i="${i}" id="course${i}" aria-pressed="${i === save.course}" ${i < save.open ? '' : 'disabled'}><b>${i + 1}</b><span>${c.name}</span><small>${i >= save.open ? 'Top 3 in round ' + i : (save.best[i] ? ord(save.best[i]) + ', ' : '') + c.place.split('.')[0]}</small></button>`).join('');
}
$('courses').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled || +b.dataset.i === save.course) return; save.course = +b.dataset.i; Object.assign(save, { weather: COURSES[save.course].weather, time: COURSES[save.course].time }); store(); prep(); menu(); };
function setup() {
  mode = 'setup'; show('setup'); const B = BIKES[save.bike]; $('bn').textContent = B.name; $('ba').textContent = B.about; $('cn').textContent = 'Round ' + (save.course + 1) + ': ' + C.name; $('cp').textContent = C.place; $('ca').textContent = C.about; $('cd').innerHTML = COURSES.map((_, i) => `<i class="${i < C.diff ? 'on' : ''}"></i>`).join('');
  $('bikes').innerHTML = BIKES.map((b, i) => `<button id="bike${i}" data-i="${i}" aria-pressed="${i === save.bike}" aria-label="${b.name}" style="--a:#${b.a.toString(16).padStart(6, '0')};--b:#${b.b.toString(16).padStart(6, '0')}"><i></i></button>`).join('');
  $('bs').innerHTML = ['Speed', 'Start', 'Steering', 'Hop', 'Tough'].map((n, i) => `<span>${n}</span><div class="pips">${[0, 1, 2, 3, 4].map(k => `<i class="${k < B.s[i] ? 'on' : ''}"></i>`).join('')}</div>`).join('');
  const seg = (id, L, v) => $(id).innerHTML = L.map((n, i) => `<button id="${id}${i}" data-i="${i}" aria-pressed="${i === v}">${n}</button>`).join('');
  seg('wx', WEATHER.map((w, i) => i === 2 && C.soft === 'snow' ? 'Snowfall' : w.name), save.weather); seg('tm', TIMES.map(t => t.name), save.time);
}
const choose = (id, k, f) => $(id).onclick = e => { const b = e.target.closest('button'); if (!b || +b.dataset.i === save[k]) return; save[k] = +b.dataset.i; store(); f(); setup(); $(id + (id === 'bikes' ? '' : save[k])); };
choose('bikes', 'bike', () => lineUp()); choose('wx', 'weather', relight); choose('tm', 'time', relight);
const turn = n => { save.bike = (save.bike + n + 5) % 5; store(); lineUp(); setup(); };
function prep() { loadCourse(save.course); lineUp(); stream(0, true); camYaw = 0; camY = me.y; }
function start() {
  Snd.init(); prep(); show(''); $('hud').hidden = false; earned = 0; gain(0); stats = { trick: 0, ko: 0, crash: 0, stunts: 0, best: 0 }; wide(); raceT = 0; count = 3.6; lastPick = 4; resultT = 0; acc = 0; hud.p = 0; shake = 0; mode = 'count'; $('pop').textContent = ''; $('tip').hidden = true; release(); Snd.music(true);
}
function wide() { if (!phone || !document.documentElement.requestFullscreen) return; try { document.documentElement.requestFullscreen().then(() => screen.orientation.lock('landscape')).catch(() => {}); } catch (e) {} }
const PTS = [25, 18, 15, 12, 10, 8];
function standings() { const t = CAST.map((c, i) => ({ id: i, name: c[0], p: 0 })); for (const k in save.tour) save.tour[k].forEach((id, i) => t[id].p += PTS[i] * (+k === COURSES.length - 1 ? 2 : 1)); return t.sort((a, b) => b.p - a.p || a.id - b.id); }
function finish() {
  mode = 'done'; const L = ranked(), p = L.indexOf(me) + 1, k = save.course, last = k === COURSES.length - 1, prize = Math.round([500, 350, 220, 120, 60, 30][p - 1] * (1 + k * .25)); save.cash += earned + prize; save.races++; if (p <= (save.best[k] || 9)) save.tour[k] = L.map(r => r.id); save.best[k] = Math.min(save.best[k] || 9, p);
  const opened = p <= 3 && save.open === k + 1 && save.open < COURSES.length; if (opened) save.open++; store(); const champ = last && standings()[0].id === 0;
  $('rh').textContent = champ ? 'World champion!' : p === 1 ? 'You won' : 'You came ' + ord(p); $('rl').innerHTML = L.map((r, i) => `<li class="${r === me ? 'me' : ''}"><span>${i + 1}</span><span>${r.name}</span><span>${r.done ? clock(r.done) : 'Still riding'}</span></li>`).join('');
  $('rd').innerHTML = [['Tour points', PTS[p - 1] * (last ? 2 : 1)], ['Prize for ' + ord(p), '$' + prize], ['Coins, stunts and knockouts', '$' + earned], ['Stunts landed', stats.stunts], ['Best jump', '$' + stats.best], ['Knockouts', stats.ko], ['Crashes', stats.crash], ...(opened ? [['Unlocked', COURSES[save.open - 1].name]] : last ? [['Tour position', ord(standings().findIndex(t => !t.id) + 1)]] : [])].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  $('hud').hidden = true; show('result'); Snd.music(false);
}
function tour() {
  show('tour'); const T = standings(); $('tl2').innerHTML = T.map((r, i) => `<li class="${r.id ? '' : 'me'}"><span>${i + 1}</span><span>${r.name}</span><span>${r.p}</span></li>`).join('');
  $('td').innerHTML = COURSES.map((c, i) => `<dt>${i + 1}. ${c.name}</dt><dd>${save.tour[i] ? ord(save.tour[i].indexOf(0) + 1) : 'Not raced'}</dd>`).join('') + '<dt>The final counts double</dt><dd></dd>';
}
function stuntList() {
  show('stunts'); $('bHint').textContent = save.hints ? 'In-race hints: on' : 'In-race hints: off';
  $('fam').innerHTML = Object.entries(STUNTS).map(([k, F]) => `<div><h3>${sym(k[0])}${sym(k[1])}${F.family}</h3>${[['No stick', F.n], ['Up', F.u], ['Down', F.d], ['Left, right', F.s]].map(([n, T]) => `<div><i>${n}</i><span>${T.name}</span><b>$${T.pts}</b></div>`).join('')}</div>`).join('');
}
function garage() {
  show('garage'); $('bank').textContent = '$' + save.cash;
  $('ups').innerHTML = UPS.map(([k, n, s]) => { const l = save.up[k], c = price(l); return `<div class="up"><div><b>${n}</b><span>${s}</span><div class="pips">${[0, 1, 2, 3, 4].map(i => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div></div><button id="up-${k}" data-k="${k}" ${l > 4 || save.cash < c ? 'disabled' : ''}>${l > 4 ? 'Maxed' : '$' + c}</button></div>`; }).join('');
}
$('ups').onclick = e => { const k = e.target.dataset.k; if (!k || e.target.disabled) return; const c = price(save.up[k]); if (save.up[k] < 5 && save.cash >= c) { save.cash -= c; save.up[k]++; store(); Snd.init(); Snd.play('pick'); garage(); } };
let was = '';
function pause() { if (mode !== 'race' && mode !== 'count') return; was = mode; mode = 'pause'; release(); show('pause'); $('hud').hidden = true; Snd.music(false); }
$('bGo').onclick = setup; $('bRide').onclick = start; $('bMenu').onclick = menu; $('prevB').onclick = () => turn(-1); $('nextB').onclick = () => turn(1); $('bGfx').onclick = () => { save.gfx = (save.gfx + 1) % 4; store(); pickQuality(); for (const k in chunks) dropChunk(k); stream(me.d, true); menu(); }; $('bGar').onclick = garage; $('bStu').onclick = stuntList; $('bTour').onclick = tour; $('bBack').onclick = $('bBack2').onclick = $('bBack3').onclick = menu; $('bHint').onclick = () => { save.hints = !save.hints; store(); stuntList(); }; $('bPause').onclick = pause;
$('bRes').onclick = () => { if (mode !== 'pause') return; mode = was; show(''); $('hud').hidden = false; Snd.music(true); };
$('bRe').onclick = start; const home = () => { prep(); menu(); }; $('bQuit').onclick = home; $('bNext').onclick = home;
$('bSnd').onclick = () => { save.sound = !save.sound; Snd.toggle(save.sound); store(); $('bSnd').textContent = save.sound ? 'Sound on' : 'Sound off'; };
document.addEventListener('visibilitychange', () => document.hidden && pause());

// ---- input --------------------------------------------------------------
// Touch, keyboard and gamepad each report a stick and a set of held face buttons; they are merged here.
const src = { touch: { x: 0, y: 0, b: new Set() }, key: { x: 0, y: 0, b: new Set() }, pad: { x: 0, y: 0, b: new Set() } }, stick = $('stick'), held = new Set(), fingers = new Map();
let sid = null, s0 = [0, 0], lastAir = null;
function merge3() {
  let x = 0, y = 0; const now = new Set(); for (const k in src) { const q = src[k]; if (Math.hypot(q.x, q.y) > Math.hypot(x, y)) { x = q.x; y = q.y; } q.b.forEach(b => now.add(b)); } inp.x = x; inp.y = y;
  for (const b of ORDER) { const a = now.has(b), was = inp.down.has(b); if (a === was) continue; $('b' + b).classList.toggle('down', a); if (a) { inp.down.add(b); press(b); } else { inp.down.delete(b); lift(b); } }
}
function press(b) {
  Snd.init(); if (mode !== 'race' || me.crash > 0) return;
  if (!me.ground) { const t = performance.now(); if (lastAir && lastAir.b !== b && t - lastAir.t < 380) { const p = pairOf(lastAir.b, b); lastAir = null; stunt(me, ...pickStunt(p, inp.x, inp.y)); } else lastAir = { b, t }; return; }
  lastAir = null; if (b === 'X') { inp.load = true; me.load = .01; } if (b === 'S') hit(me);
}
function lift(b) { if (b !== 'X') return; if (inp.load && mode === 'race' && me.ground && me.load) hop(me, me.load); inp.load = false; me.load = 0; }
const knob = () => { const q = src.touch; stick.firstElementChild.style.transform = `translate(${q.x * 40}px,${-q.y * 40}px)`; };
const homeStick = () => { sid = null; src.touch.x = src.touch.y = 0; stick.classList.remove('on'); stick.style.cssText = ''; knob(); };
const release = () => { homeStick(); fingers.clear(); held.clear(); for (const k in src) { src[k].x = src[k].y = 0; src[k].b.clear(); } inp.load = false; lastAir = null; if (me) me.load = 0; inp.down.forEach(b => $('b' + b).classList.remove('down')); inp.down.clear(); inp.x = inp.y = 0; };
const cv = $('c');
cv.addEventListener('pointerdown', e => { Snd.init(); if (sid !== null || mode !== 'race' && mode !== 'count') return; const p = VIEW.point(e); if (p[0] > VIEW.w * .55) return; sid = e.pointerId; s0 = p; try { cv.setPointerCapture(sid); } catch (_) {} stick.classList.add('on'); stick.style.left = p[0] + 'px'; stick.style.bottom = 'auto'; stick.style.top = p[1] - 66 + 'px'; });
cv.addEventListener('pointermove', e => { if (e.pointerId !== sid) return; const p = VIEW.point(e); let x = (p[0] - s0[0]) / 46, y = (s0[1] - p[1]) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } src.touch.x = x; src.touch.y = y; knob(); merge3(); });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { if (e.pointerId === sid) { homeStick(); merge3(); } });
// One thumb can press two neighbouring buttons at once by landing between them.
const DIAG = { T: 90, C: 0, X: -90, S: 180 }, padEl = $('pad');
function touchPad(e) {
  const p = VIEW.point(e), k = VIEW.h <= 330 ? .86 : 1, st = getComputedStyle(padEl), x = p[0] - (VIEW.w - parseFloat(st.right) - 108 * k), y = VIEW.h - parseFloat(st.bottom) - 108 * k - p[1], a = Math.atan2(y, x) * 57.2958, s = new Set(); if (Math.hypot(x, y) > 18) for (const b in DIAG) { const q = Math.abs(((a - DIAG[b] + 540) % 360) - 180); if (q < 58) s.add(b); } return s;
}
const padSync = () => { src.touch.b = new Set([...fingers.values()].flatMap(s => [...s])); merge3(); };
padEl.addEventListener('pointerdown', e => { e.preventDefault(); try { padEl.setPointerCapture(e.pointerId); } catch (_) {} fingers.set(e.pointerId, touchPad(e)); padSync(); });
padEl.addEventListener('pointermove', e => { if (fingers.has(e.pointerId)) { fingers.set(e.pointerId, touchPad(e)); padSync(); } });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) padEl.addEventListener(n, e => { if (fingers.delete(e.pointerId)) padSync(); });
for (const n of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault());
const KEYS = { KeyK: 'X', Space: 'X', KeyJ: 'S', KeyX: 'S', KeyI: 'T', ShiftLeft: 'T', ShiftRight: 'T', KeyL: 'C' };
addEventListener('keydown', e => {
  if (e.code === 'Escape' || e.code === 'KeyP') return mode === 'pause' ? $('bRes').click() : pause();
  if (mode !== 'race' && mode !== 'count') return; if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (!e.repeat) { held.add(e.code); keys(); }
});
addEventListener('keyup', e => { if (held.delete(e.code)) keys(); });
function keys() { const h = (...a) => a.some(k => held.has(k)) ? 1 : 0; src.key.x = h('ArrowRight', 'KeyD') - h('ArrowLeft', 'KeyA'); src.key.y = h('ArrowUp', 'KeyW') - h('ArrowDown', 'KeyS'); src.key.b = new Set([...held].map(k => KEYS[k]).filter(Boolean)); merge3(); }
let padStart = false, padOK = true;
function gamepad() {        // a real controller, where the browser allows it
  if (!padOK) return; let g; try { g = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean); } catch (e) { padOK = false; return; } if (!g) return;
  const B = i => g.buttons[i] && g.buttons[i].pressed, ax = i => Math.abs(g.axes[i] || 0) > .16 ? g.axes[i] : 0, q = src.pad; q.x = ax(0) || (B(15) ? 1 : 0) - (B(14) ? 1 : 0); q.y = -ax(1) || (B(12) ? 1 : 0) - (B(13) ? 1 : 0);
  q.b = new Set([[0, 'X'], [1, 'C'], [2, 'S'], [3, 'T'], [7, 'T'], [6, 'C']].filter(([i]) => B(i)).map(a => a[1])); const st = B(9); if (st && !padStart) mode === 'pause' ? $('bRes').click() : pause(); padStart = st; if (mode === 'race' || mode === 'count') merge3();
}

// ---- main loop ----------------------------------------------------------
let last = 0, slowF = 0, frames = 0;
function tick(real) {
  gamepad();
  if (mode === 'pause') return;
  let dt = real; if (slow > 0) { slow -= real; if (!calm) dt *= .35; }
  if (mode === 'count') {
    const b = Math.ceil(count); count -= real; const a = Math.ceil(count); time += real;
    if (count <= 0) { mode = 'race'; pop('Go!'); Snd.play('go'); riders.forEach(r => r.v = 8); } else if (a !== b && a <= 3) { pop(String(a)); Snd.play('beep'); }
  } else if (mode === 'race') { acc += dt; while (acc >= DT && mode === 'race') { step(DT); acc -= DT; } Snd.ride(me.v, me.ground && me.crash <= 0); }
  else time += real; U.uTime.value = time;
  poseRider.d = me.d; for (const r of riders) { poseRider(r.M, r, mode === 'done' ? 0 : dt, time); r.M.man.visible = mode !== 'setup'; if (mode === 'setup') r.M.root.visible = r === me; }
  for (const g of goats) { const w = wid(g.d) + 1.5; if (mode !== 'race') { g.x = cx(g.d) + Math.sin(raceT * .55 + g.ph) * w; g.y = ground(g.x, g.d); } if (g.kind === 'boulder') { g.m.position.set(g.x, g.y + .9, -g.d); g.m.rotation.z = -g.x * .8; continue; } g.m.position.set(g.x, g.y + Math.abs(Math.sin(time * 7)) * .12, -g.d); g.m.rotation.y = Math.cos(raceT * .55 + g.ph) > 0 ? -1.57 : 1.57; }
  for (const p of R.picks) { if (p.d < me.d - 8) continue; if (p.d > me.d + 110) break; if (p.on) setPick(picksIM[p.kind], p, time * 2.6 + p.d); }
  stream(me.d); camera(dt || real); Fx.update(dt, cam, ground); if (!$('hud').hidden) hud(real);
}
const pn = V(0, 1, 0), pp = V(); let lastMode = '';
function render() {       // the reflection plane follows the slope of the trail just ahead
  const d = me.d + (mode === 'race' ? 9 : 0), c = cx(d), h = ground(c, d); pn.set((ground(c - 4, d) - ground(c + 4, d)) / 8, 1, -(ground(c, d - 5) - ground(c, d + 5)) / 10).normalize(); pp.set(c, h, -d);
  ren.info.reset(); Post.draw(scene, cam, { normal: pn, point: pp, time, cut: fresh || mode !== lastMode, blur: mode === 'race' && !calm ? sm(12, 30, me.v) * .75 : 0 }); fresh = false; lastMode = mode;
}
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; tick(Math.min(raw, .05)); render();
  // step quality down on slow phones
  if (mode === 'race' && raw < .2) { frames++; if (raw > .026) slowF++; if (frames > 150) { if (slowF > 75 && !save.gfx) { if (lvl) lvl--; else if (squeeze > .7) squeeze -= .15; quality(); } frames = slowF = 0; } }
}
Snd.toggle(save.sound); if (save.course >= save.open) save.course = 0;
setTimeout(() => { prep(); menu(); requestAnimationFrame(t => { last = t; frame(t); }); }, 30);
// test hook: run a race without waiting for real time
window.GG = { sim(sec) { for (let i = 0; i < sec * 60; i++) tick(DT); }, get s() { return { mode, raceT, me, riders, stats, earned, C, R }; }, auto(v) { demo = v; }, run(sec) { for (let i = 0; i < sec * 60; i++) tick(DT); render(); }, render, relight, Post, scene, cam, setLevel(i) { lvl = i; quality(); }, stunt(T, s = 1) { stunt(me, T, s); }, airLeft, standings, inp, save, ren };
}
