// Rules, physics, rivals, input, camera and screens.
{
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let GRAV = 15;                // a little lower on a snowboard, for longer air
const DT = 1 / 60;

// ---- saved progress -----------------------------------------------------
const UPS = [['speed', 'Drivetrain', 'Higher top speed'], ['accel', 'Legs', 'Faster out of crashes'], ['grip', 'Tyres', 'Sharper steering, less drag off trail'], ['power', 'Fists', 'Hits do more damage']];
const SNOW_UPS = [['Wax', 'Higher top speed'], ['Legs', 'Faster out of crashes'], ['Edges', 'Sharper carving, less drag in powder'], ['Fists', 'Hits do more damage']];
const save = { cash: 0, open: 1, up: { speed: 0, accel: 0, grip: 0, power: 0 }, best: {}, sound: true, course: 0, races: 0, bike: 0, weather: 0, time: 0, gfx: 0, tour: {}, hints: true, name: '', sport: 0, mode: 0, battle: {}, rivals: {}, look: [0, 0, 0, 0, 0], owned: {}, combo: 0, ghost: true, daily: { n: 0, done: [0, 0, 0], streak: 0, last: 0 }, snow: { best: {}, tour: {} }, rally: { best: {}, tour: {} } };
const SPORTS = ['Bike', 'Snowboard', 'Rally'], record = () => [save, save.snow, save.rally][save.sport];        // each sport has its own results; unlocked maps are shared
try { const s = JSON.parse(localStorage.getItem('gravity-grudge-v1')); if (s) Object.assign(save, s, { snow: { ...save.snow, ...s.snow }, rally: { ...save.rally, ...s.rally }, up: { ...save.up, ...s.up } }); } catch (e) {}
let own = null;               // your own map, weather and time, kept aside while a friend's room decides them
const store = () => { try { localStorage.setItem('gravity-grudge-v1', JSON.stringify({ ...save, ...own })); } catch (e) {} };
const boosts = () => Net.racing ? { speed: 2, accel: 2, grip: 2, power: 2 } : save.up;       // friends race on equal terms
const CAR_UPS = [['Engine', 'Higher top speed'], ['Gearbox', 'Faster out of crashes'], ['Tyres', 'Sharper steering, less drag off road'], ['Bumper', 'Rams do more damage']];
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
let mode = 'load', riders = [], me, time = 0, raceT = 0, count = 0, acc = 0, chunks = {}, courseGroup, picksIM = {}, goats = [], shots = [], shake = 0, slow = 0, camYaw = 0, camY = 0, earned = 0, stats, popT = 0, lastPick = 0, demo = false, resultT = 0, worldT = 0;
const inp = { x: 0, y: 0, down: new Set(), t: {}, load: false };

// ---- time crystal ---------------------------------------------------------
// For five seconds everything but the player runs slowly. In a friends' race the others really are slowed, on their own phones.
const WARP = 5, SLOW = .28, NETSLOW = .5, sunC = new THREE.Color(), COLD = new THREE.Color(.45, .75, 1.3);
let warpT = 0, lagT = 0, warpK = 0, ring = 9, quest = null;      // quest: today's challenge or a friend's ghost, when racing one
const twist = () => quest ? quest.twist : 0;
const rate = r => r === me ? warpT <= 0 && lagT > 0 ? NETSLOW : 1 : warpT > 0 || lagT > 0 ? Net.racing ? NETSLOW : SLOW : 1, worldRate = () => warpT > 0 || lagT > 0 ? Net.racing ? NETSLOW : SLOW : 1;
function startWarp() { warpT = WARP; ring = 0; Snd.play('warp'); Snd.warp(true); pop('Time crystal!'); if (Net.racing) Net.event({ k: 'warp', by: me.id }); }
function endWarp() { if (warpT > 0 || lagT > 0) Snd.play('unwarp'); warpT = lagT = 0; Snd.warp(false); }
function warpTick(real) {
  if (warpT > 0 && (warpT -= real) <= 0 && lagT <= 0 || lagT > 0 && (lagT -= real) <= 0 && warpT <= 0) { warpT = lagT = .001; endWarp(); }
  const on = warpT > 0 || lagT > 0; warpK += ((on ? 1 : 0) - warpK) * (1 - Math.exp(-real * (on ? 14 : 7))); if (warpK < .004) warpK = 0; ring += real * 1.5;
  sun.intensity = sunI * (1 - .6 * warpK); sun.color.copy(sunC).lerp(COLD, warpK * .7);
  if (warpT > 0 && me.crash <= 0) for (const s of [-1, 1]) puff(me.x + s * .25, me.y + .3 + Math.random() * 1.2, me.d - .5, 1, ARC, .5, .26, .8, 0);
  const e = $('warp'); e.hidden = !on; if (on) e.firstElementChild.style.transform = `scaleX(${Math.max(warpT, lagT) / WARP})`;
}
const ARC = new THREE.Color(.6, 2.6, 4.2);

function loadCourse(i) {
  if (courseGroup) { for (const k in chunks) dropChunk(k); scene.remove(courseGroup); }
  generate(i, save.sport, twist() === 3); useSport(C.board); GRAV = (C.board ? 13 : 15) * (twist() === 1 ? .62 : 1); makeTerrMat(); chunks = {};
  courseGroup = new THREE.Group(); scene.add(courseGroup); relight();
  courseGroup.add(gate(8, 'START', 0xffe14a), gate(C.len, 'FINISH', 0xff5a36));
  picksIM = {}; for (const kind of ['coin', 'bottle', 'can', 'crystal']) { const L = R.picks.filter(p => p.kind === kind); const im = new THREE.InstancedMesh(GEO[kind], propMat, Math.max(1, L.length)); im.frustumCulled = false; im.layers.enable(1); im.visible = L.length > 0; L.forEach((p, q) => { p.i = q; im.setColorAt(q, col.set(0xffffff)); setPick(im, p, 0); }); picksIM[kind] = im; courseGroup.add(im); }
  R.picks.sort((a, b) => a.d - b.d);
  goats = R.goats.map(g => { const m = new THREE.Mesh(GEO[g.kind], propMat); if (g.kind === 'boulder') m.scale.setScalar(1.35); m.castShadow = true; m.layers.enable(1); courseGroup.add(m); return { ...g, m, x: 0 }; });
  shots.forEach(s => scene.remove(s.m)); shots = [];
}
function relight() { setSky(ren, scene, sun, save.time, save.weather); lamp.visible = Sky.night; Fx.setAir(scene, save.weather); Snd.rain(save.weather === 2 ? C.soft === 'snow' ? .15 : 1 : 0); fresh = true; sunI = sun.intensity; sunC.copy(sun.color); }
let sunI = 1, fresh = true;
const setPick = (im, p, rot) => { const s = p.on ? 1.25 : 0; im.setMatrixAt(p.i, m4.compose(v1.set(p.x, p.y, -p.d), qt.setFromAxisAngle(UP, rot), v2.set(s, s, s))); im.instanceMatrix.needsUpdate = true; };
function dropChunk(k) { const g = chunks[k]; courseGroup.remove(g); g.own.forEach(o => o.dispose && o.dispose()); delete chunks[k]; }
function stream(d, all) {
  const a = Math.floor((d - 40) / CH), b = Math.floor((d + 335) / CH);
  for (const k in chunks) if (+k < a || +k > b) dropChunk(k);
  for (let c = Math.max(-1, a); c <= b; c++) if (!chunks[c]) { courseGroup.add(chunks[c] = buildChunk(c)); if (!all) break; }
  for (const k in chunks) detail(+k, chunks[k], d);
}
function lineUp() {
  const N = Net.racing, mine = N ? Net.slot : 0; riders.forEach(r => scene.remove(r.M.root)); riders = CAST.map((c, i) => {
    const q = N && Net.roster[i], K = kit(save.sport), B = q ? K[q.bike] : i ? K[i - 1] : K[save.bike], lk = i === mine ? trying || lookOf(save.look) : lookOf(q && q.human && q.lk), J = LOOKS.jersey[lk[0]], H = LOOKS.helmet[lk[1]], paint = lk[3], M = save.sport === 2 ? makeCar(paint ? LOOKS.paint[paint].c : i ? c[1] : B.a, B, lk[0] ? J.c : i ? CASTC[i][1] : B.b, { topper: lk[2] }) : (save.sport ? makeBoarder : makeRider)(lk[0] ? J.c : c[1], B, lk[1] ? H.c : c[3], paint ? LOOKS.paint[paint].c : i ? c[2] : null, !!save.sport, { seat: i, accent: J.a, fin: H.m, topper: lk[2] }); if (i && !(q && q.human)) M.body.scale.set(RIVALS[i].size, 1, (1 + RIVALS[i].size) / 2); scene.add(M.root); const slot = i ? i - 1 + (i > 2 ? 1 : 0) : 2, d = C.car ? 8 - (slot % 2) * 5.5 : 4 - (slot % 2) * 1.8, x = cx(d) + (slot - 2.5) * (C.car ? 3.1 : 2.5);
    return { id: i, B, trail: LOOKS.trail[lk[4]], puffT: 0, puffN: 0, name: i === mine ? 'You' : q ? q.name : c[0], human: q ? q.human : !i, ai: q ? !q.human && Net.host : i > 0, net: N && i !== mine && (q.human || !Net.host), tx: x, td: d, ty: y0(x, d), age: 0, sn: 0, M, x, d, y: surface(x, d), v: 0, vy: 0, yaw: 0, steer: 0, pitch: 0, ground: true, airT: 0, hp: 100, en: 45, crash: 0, crashDur: 1.8, safe: 0, punchT: 0, cool: 0, ammo: i && !C.car && !(q && q.human) && RIVALS[i].cans || 0, trick: null, pts: 0, combo: 0, score: 0, flow: 1, cut: 0, seen: {}, lane: (Math.random() - .5) * 1.2, laneT: 0, useAlt: false, skill: C.skill * (i ? RIVALS[i].skill : 1.035), done: 0, stagger: 0, slip: 0, push: 0, hitT: 0, hitBy: null, ram: {}, airBest: 0 };
  });
  me = riders[mine]; drawLine(); drawTags();
}
const y0 = (x, d) => surface(x, d);

// ---- rivals ---------------------------------------------------------------
// Computer riders keep their character in every race. Grudges belong to this player, so they only count away from friends' rooms.
const who = r => r.id && !r.human && !r.left && RIVALS[r.id] || PLAIN, past = id => save.rivals[id] || (save.rivals[id] = { won: 0, lost: 0, ko: 0, kod: 0, g: 0 }), grudge = id => (save.rivals[id] || {}).g || 0;
const remember = (r, k) => { if (!Net.racing && !after) past(r.id)[k]++; }, provoke = r => { if (!Net.racing && !after) past(r.id).g = Math.min(3, grudge(r.id) + 1); }, calmDown = r => { if (!Net.racing && !after) past(r.id).g = Math.max(0, grudge(r.id) - 1); };
let avenge = null, quiet = 0, sayT = 0, ahead = {};
// weight 2 = worth interrupting for
function talk(r, what, weight = 1) {
  const W = who(r), now = performance.now(); if (W === PLAIN || mode !== 'race' && mode !== 'count' || now < quiet - (weight > 1 ? 4500 : 0) || Math.abs(r.d - me.d) > 70) return; const L = W.say[what], k = Math.floor(Math.random() * L.length);
  quiet = now + 7000; sayT = now + 2600; const e = $('say'); e.style.setProperty('--c', '#' + CAST[r.id][1].toString(16).padStart(6, '0')); e.children[0].textContent = W.name + ':'; e.children[1].textContent = L[k]; Snd.voice(W.pitch);
}
function chatter() {
  const now = performance.now(), live = (mode === 'race' || mode === 'count') && now < sayT; $('say').hidden = !live || !$('tip').hidden; if (mode !== 'race' || raceT < 5 || me.done) return;
  for (const r of riders) { if (who(r) === PLAIN) continue; const gap = r.d - me.d, was = ahead[r.id]; if (Math.abs(gap) < 2) continue; ahead[r.id] = gap > 0; if (was !== undefined && was !== gap > 0 && Math.abs(gap) < 12 && me.crash <= 0 && r.crash <= 0) talk(r, gap > 0 ? 'pass' : 'passed'); }
}
function opening() {                // whoever holds the biggest grudge speaks first
  avenge = null; quiet = 0; ahead = {}; $('say').hidden = true; const L = riders.filter(r => who(r) !== PLAIN); if (!L.length) return; const top = L.reduce((a, b) => grudge(b.id) > grudge(a.id) ? b : a), mad = !Net.racing && grudge(top.id) > 0; talk(mad ? top : L[Math.floor(Math.random() * L.length)], mad ? 'mad' : 'start', 2); sayT += 1400;
}
function settle() {                 // after a race away from friends: update the history and pick a closing line
  const L = ranked(), p = L.indexOf(me); L.forEach((r, i) => { if (who(r) === PLAIN) return; remember(r, i > p ? 'won' : 'lost'); if (i < p && grudge(r.id)) calmDown(r); });
  const r = p ? L[0] : L.slice(1).reduce((a, b) => grudge(b.id) > grudge(a.id) ? b : a), W = who(r), S = W.say && W.say[p ? 'win' : 'lose']; $('rq').textContent = S ? W.name + ': \u201c' + S[Math.floor(Math.random() * S.length)] + '\u201d' : ''; $('say').hidden = true;
}
function rivalScreen() {
  show('rivals'); $('rvl').innerHTML = Object.entries(RIVALS).map(([id, W]) => { const h = save.rivals[id] || { won: 0, lost: 0, ko: 0, kod: 0, g: 0 }; return `<div class="rv" style="--c:#${CAST[id][1].toString(16).padStart(6, '0')}"><div><b>${W.name}</b>${W.style}</div><div>${W.about}<br>${h.won + h.lost ? `You finished ahead ${h.won} of ${h.won + h.lost}. Knockouts: you ${h.ko}, ${W.name} ${h.kod}` : 'You haven\'t raced yet'}</div><div>${MOOD[h.g]}<div class="pips">${[1, 2, 3].map(k => `<i class="${k <= h.g ? 'on' : ''}"></i>`).join('')}</div></div></div>`; }).join('');
}

// ---- combo meter ----------------------------------------------------------
// In races, every bit of style within five seconds of the last one grows a combo. It pays out when the time runs out and a crash
// loses it. Ten moves is a full combo, paid at once so one crash can't undo a whole run. Time stands still in the air and on rails. Trick battles have their own meter, flow.
const CHAIN = { time: 5, max: 5, full: 10, close: 15, hit: 10, ko: 40, pass: 20, slide: 15 }; let cb, cbShow = 0;
const comboX = () => Math.min(CHAIN.max, 1 + Math.floor(cb.n / 2)), comboPay = () => cb.n > 1 ? Math.round(cb.pot * comboX() / 5) * 5 : 0;
function comboReset() { cb = { n: 0, pot: 0, t: 0, last: '', slid: 0, d: me ? me.d : 0, pos: {} }; cbShow = 0; }
function combo(what, cash) { if (battle() || mode !== 'race' || me.done || me.crash > 0) return; cb.n++; cb.pot += cash; cb.t = CHAIN.time; cb.last = what; cbShow = 0; if (cb.n >= CHAIN.full) return comboBank(); if (cb.n > 1) Snd.combo(cb.n); }
function comboBank() {
  const pay = comboPay(), x = comboX(), full = cb.n >= CHAIN.full; if (pay) { gain(pay); stats.combos += pay; if (pay > stats.chain) { stats.chain = pay; stats.chainX = x; } save.combo = Math.max(save.combo, pay); me.en = Math.min(100, me.en + 4 * x); if (!me.done) pop((full ? 'Full combo x' : 'Combo x') + x, '+$' + pay); Snd.play('trick'); } comboReset();
}
function comboLose() { const n = comboPay(); comboReset(); if (n) { cb.last = 'Combo lost'; cb.was = n; cbShow = 1.6; } }
function comboStep(dt) {
  if (battle()) return; if (me.done) { if (cb.n) comboBank(); return; } if (me.crash > 0) { cb.d = me.d; return; }
  if (me.v > 12) for (const o of near(me.d)) { if (o.hidden || o.d <= cb.d || o.d > me.d) continue; const gap = Math.abs(o.x - me.x) - o.r; if (o.type !== 'log' && gap > (C.car ? .96 : .3) && gap < (C.car ? 2.1 : 1.3) && me.y - ground(me.x, me.d) < 1.6) combo('Near miss', CHAIN.close); } cb.d = me.d;
  if (me.ground && Math.abs(me.slip) > .22 && me.v > 9) { const was = cb.slid; cb.slid += dt; if (was < .4 && cb.slid >= .4) combo(C.car ? 'Drift' : 'Powerslide', CHAIN.slide); } else if (Math.abs(me.slip) < .1) cb.slid = 0;
  for (const r of riders) { if (r === me || raceT < 6) continue; const e = r.d - me.d; if (e > 2) cb.pos[r.id] = 1; else if (e < -2) { if (cb.pos[r.id] && r.crash <= 0 && e > -12) combo('Overtake', CHAIN.pass); cb.pos[r.id] = 0; } }
  if (cb.n && me.ground && !me.grind && (cb.t -= dt) <= 0) comboBank();
}
function comboHud() {
  const lost = cbShow > 0, on = mode === 'race' && (cb.n > 0 || lost), e = $('cmb'); e.hidden = !on; if (!on) return; const x = comboX(); e.classList.toggle('lost', lost); e.classList.toggle('hot', x >= CHAIN.max);
  e.children[0].children[0].textContent = lost ? '' : 'x' + x; e.children[0].children[1].textContent = lost ? '-$' + cb.was : cb.n > 1 ? '$' + comboPay() : ''; e.children[1].textContent = cb.last; e.children[2].firstElementChild.style.transform = `scaleX(${cl(cb.t / CHAIN.time, 0, 1)})`;
}
const carRow = ([a, b]) => !C.car ? [[a, b]] : a === 'Best jump' ? [['Longest jump', stats.air ? stats.air.toFixed(1) + ' s' : 'None']] : a === 'Stunts landed' || a === 'Different stunts' ? [] : [[a === 'Knockouts' ? 'Takedowns' : a, b]];      // results in rally words
const comboRow = () => ['Best combo', stats.chain ? 'x' + stats.chainX + ', $' + stats.chain : 'None'];

// ---- trails from the shop ---------------------------------------------------
const glow = new THREE.Color();
function trails(dt) {
  for (const r of riders) { const T = r.trail; if (!T || !T.c || r.crash > 0 || Math.abs(r.d - me.d) > 60) continue; const still = mode === 'shop'; if (!still && (mode !== 'race' || r.v < 6)) continue;
    if ((r.puffT -= dt) > 0) continue; r.puffT = still ? .05 : .028; glow.copy(lin(T.c[T.run ? Math.floor(r.puffN++ / 2) % T.c.length : Math.floor(Math.random() * T.c.length)])).multiplyScalar(T.k); const b = still ? .9 : .7; puff(r.x - Math.sin(r.yaw) * b, r.y + .1 + (still ? Math.random() * .5 : 0), r.d - Math.cos(r.yaw) * b, 1, glow, still ? .8 : .5, T.s * 1.5, .95, T.g, still ? null : [Math.sin(r.yaw) * r.v * .8, r.ground ? (ground(r.x, r.d + 1) - ground(r.x, r.d)) * r.v * .8 : r.vy * .5, Math.cos(r.yaw) * r.v * .8]); }
}

// ---- trick battle ---------------------------------------------------------
// Ninety seconds, most points wins. Points = stunts x stunts in that jump x flow. Flow grows with every clean landing and a crash
// resets it. Repeating a stunt pays less each time. Only the phone that owns a rider counts that rider's points.
const BATTLE = 90, FLOW = 4, KO = 200, FRESH = [1, .6, .35, .2], points = n => n.toLocaleString('en-US');
const battle = () => !quest && save.mode === 1, battleKey = () => save.sport + '-' + save.course, battleBest = () => save.battle[battleKey()] || 0;
function award(r, n) { if (!battle() || r.net || r.done) return 0; n = Math.round(n / 5) * 5; r.score += n; return n; }
function battleHud() {
  const on = battle() && (mode === 'race' || mode === 'count'), e = $('btl'); e.hidden = !on; if (!on) { if (!battle()) $('cash').textContent = '$' + earned; return; }
  const left = Math.max(0, Math.ceil(BATTLE - raceT)); $('btc').textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); e.classList.toggle('low', left <= 10); $('btf').textContent = me.flow > 1 ? 'Flow x' + me.flow : ''; $('cash').textContent = points(me.score) + ' pts';
}
// you can reach the bottom before the clock runs out: let the computer riders use the time they have left
function playOut() { const t = raceT; for (let i = 0; i < 3000 && riders.some(r => !r.done); i++) { raceT += 1 / 30; for (const r of riders) if (!r.done && !r.net) { ride(r, 1 / 30); if ((r.d >= C.len || raceT >= BATTLE) && (r.ground || r.crash > 0)) { if (r.d >= C.len) award(r, Math.max(0, Math.floor(BATTLE - raceT)) * 25); r.done = raceT; } } } raceT = t; }
const battleRows = () => [['Your score', points(me.score)], ['Best jump', points(stats.jump)], ['Different stunts', Object.keys(me.seen).length]];
function finishBattle() {
  endWarp(); playOut(); mode = 'done'; const L = ranked(), p = L.indexOf(me) + 1, was = battleBest(), prize = Math.round([400, 280, 180, 110, 60, 30][p - 1] * (1 + save.course * .25)); save.battle[battleKey()] = Math.max(was, me.score); save.cash += earned + prize; save.races++; store();
  $('rh').textContent = p === 1 ? 'You won' : 'You came ' + ord(p); $('bSend').hidden = true; $('bAgain').hidden = false; $('bAgain').textContent = 'Battle again'; $('bNext').textContent = 'Continue'; $('rl').innerHTML = L.map((r, i) => `<li class="${r === me ? 'me' : ''}"><span>${i + 1}</span><span>${r.name}</span><span>${points(r.score)}</span></li>`).join('');
  const rows = battleRows(); rows.splice(1, 0, me.score > was ? [was ? 'New best, up from' : 'First score on this map', was ? points(was) : ''] : ['Your best', points(was)]);
  $('rd').innerHTML = [...rows, ['Prize for ' + ord(p), '$' + prize], ['Earned on the way', '$' + earned], ['Stunts landed', stats.stunts], ['Knockouts', stats.ko], ['Crashes', stats.crash]].flatMap(carRow).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); $('hud').hidden = true; show('result'); Snd.music(false);
}

// ---- riding -------------------------------------------------------------
function wipe(r, why, by) {
  if (r.crash > 0 || r.safe > 0) return;
  if (C.car) { if (!by && r.hitT > 0 && r.hitBy && r.hitBy.crash <= 0) by = r.hitBy; r.hard = r.v > 24; r.hitT = r.push = 0; r.crashDur = 2.1; wreck(r); }
  r.crash = r.crashDur; r.trick = null; r.pts = r.cut = 0; r.combo = 0; r.flow = 1; r.boost = false; if (r === me) comboLose(); puff(r.x, r.y + .4, r.d, 14, C.dirt, 3, 1, .4); chip(r.x, r.y + .3, r.d, 9, C.rock, 5);
  if (r === me && !(r.done && battle())) { pop(why); Snd.play('crash'); shake = 1; stats.crash++; }
  if (r === me && by) { avenge = by; if (who(by) !== PLAIN) { remember(by, 'kod'); calmDown(by); talk(by, 'ko', 2); } } else if (!by && r !== me) talk(r, 'crash');
  if (by && !by.net) koPay(by); if (by && by.net) Net.event({ k: 'ko', to: by.id, by: r.id }); if (by === me) scored(r);
}
const koPay = r => { if (!C.car) return award(r, KO); if (award(r, KO * r.flow)) r.flow = Math.min(FLOW, r.flow + 1); };
function scored(r) {
  { me.en = Math.min(100, me.en + 40); gain(100); stats.ko++; combo(C.car ? 'Takedown' : 'Knockout', CHAIN.ko); const pay = avenge === r; if (pay) { avenge = null; gain(150); } if (who(r) !== PLAIN) { remember(r, 'ko'); provoke(r); talk(r, 'down', 2); } if (C.car) me.en = 100; pop(pay ? 'Payback!' : C.car ? 'Takedown!' : 'Knockout!', r.name + (C.car ? ' is wrecked. ' : ' is down. ') + (battle() ? '+' + KO * (C.car ? Math.max(1, me.flow - (me.flow < FLOW ? 1 : 0)) : 1) + ' points' : pay ? '+$250' : '+$100')); Snd.play('crash'); if (!Net.racing && warpT <= 0) slow = C.car ? .6 : .35; }
}
function recover(r) {
  const useAlt = Math.abs(alt(r.d)) > 12 && Math.abs(r.x - cx(r.d) - alt(r.d)) < Math.abs(r.x - cx(r.d)), f = d => cx(d) + (useAlt ? alt(d) : 0);
  // don't put anyone back on top of a boulder
  for (let k = 0; k < 6; k++) { const o = near(r.d + 5).some(o => !o.hidden && Math.abs(o.d - r.d - 5) < 11 && Math.abs(o.x - f(r.d)) < o.r + 1.2); if (!o) break; r.d += 5; }
  const G = R.feats.find(q => q.t === 'gap' && r.d > q.a - 42 && r.d < q.g1 + 4); if (G) r.d = r.d > G.g0 - 1 ? G.g1 + 6 : G.a - (C.car ? 80 : 42);       // past the gap, or back far enough for a run-up
  r.grind = null; r.x = f(r.d); r.y = surface(r.x, r.d, ground(r.x, r.d)); r.yaw = Math.atan(tan(f, r.d)); r.v = C.car ? 17 : 9; r.vy = 0; r.ground = true; r.safe = C.car ? 2 : 1.6; r.hp = 100; r.crash = 0; r.steer = 0; r.slip = 0; r.trick = r.next = null; r.over = false; r.load = 0;
}
const near = d => { const c = Math.floor(d / CH), a = R.obs[c] || [], q = (d - c * CH) > CH - 8 ? R.obs[c + 1] : d - c * CH < 8 ? R.obs[c - 1] : null; return q ? a.concat(q) : a; };
function hop(r, load = .2) {      // holding the button longer loads a bigger hop
  if (r.crash > 0 || !r.ground) return; const k = Math.min(1, load / .35);
  r.ground = false; r.airT = 0; r.load = 0; r.vy += (r.onRamp > .45 ? 2.6 + k * 2.6 : 4.2 + k * 2.4) + (r === me ? (r.B.s[3] - 3) * .35 : 0) + (C.board ? .8 : 0); r.grind = null; if (r === me) { Snd.play('hop'); if (r.onRamp > .45) pop('Big air!'); }
}
// how long until this rider touches down
function airLeft(r) { let y = r.y, vy = r.vy, x = r.x, d = r.d; const hx = Math.sin(r.yaw) * r.v * .08, hd = Math.cos(r.yaw) * r.v * .08; for (let t = 0; t < 4.5; t += .08) { vy -= GRAV * .08; y += vy * .08; x += hx; d += hd; if (y <= surface(x, d)) return t; } return 4.5; }
function stunt(r, T, side) {
  if (r.ground || r.crash > 0) return; if (r.trick) { r.next = [T, side]; return; }
  r.trick = { T, t: 0, dur: T.dur * (r === me ? 1 - (r.B.s[3] - 3) * .03 : 1), side }; if (r === me) { pop(T.name); Snd.play('swing'); }
}
const pickStunt = (pair, x, y) => { const F = TRICKS[pair], side = x < 0 ? -1 : 1; return Math.hypot(x, y) < .42 ? [F.n, 1] : Math.abs(x) >= Math.abs(y) ? [F.s, side] : [y > 0 ? F.u : F.d, 1]; };
function hit(r) {
  if (r.crash > 0 || r.cool > 0) return;
  if (!r.ground) return;
  let best = null, bd = 9;
  for (const o of riders) if (o !== r && o.crash <= 0) { const dx = o.x - r.x, dd = o.d - r.d; if (Math.abs(dx) < 3.6 && Math.abs(dd) < 3 && Math.abs(o.y - r.y) < 2.5) { const q = Math.abs(dx) + Math.abs(dd); if (q < bd) { bd = q; best = o; } } }
  if (!best && r.ammo > 0) return toss(r);
  r.punchT = .34; r.cool = .42; r.punchSide = best ? (best.x > r.x ? 1 : -1) : (r.steer < 0 ? -1 : 1);
  if (r === me) Snd.play('swing');
  if (best) hurt(best, r, 34 * (r === me ? 1 + boosts().power * .16 : .62 * who(r).power), Math.sign(best.x - r.x) || 1);
}
function hurt(o, by, dmg, dir) {
  if (o.safe > 0 || battle() && (o.done || by.done)) return;
  if (o.net) { Net.event({ k: 'hurt', to: o.id, by: by.id, dmg, dir }); puff(o.x, o.y + 1.2, o.d, 5, 0xfff6e6, 2.5, .25, .5); if (by === me) { Snd.play('hit'); shake = Math.max(shake, .45); me.en = Math.min(100, me.en + 12); } return; }
  if (C.car) { o.hitT = 3; o.hitBy = by; } if (twist() === 4) dmg *= 4; o.hp -= dmg * (o === me ? 1 - (me.B.s[4] - 3) * .1 : who(o).tough); if (o === me) talk(by, 'hit'); else if (by === me && o.hp > 0) talk(o, 'struck'); o.stagger = C.car ? .3 : .45; o.yaw += dir * (C.car ? .07 : .22); if (!C.car) o.v *= .9; puff(o.x, o.y + 1.2, o.d, 5, 0xfff6e6, 2.5, .25, .5);
  if (by === me && o.hp > 0) combo(C.car ? 'Slam' : 'Hit', CHAIN.hit); if (o === me || by === me) { Snd.play(C.car ? 'slam' : 'hit'); shake = Math.max(shake, .45); if (by === me) me.en = Math.min(100, me.en + 12); }
  if (o.hp <= 0) wipe(o, by.name + (C.car ? ' wrecked you!' : ' knocked you off!'), by);
}
function toss(r) {
  r.ammo--; r.cool = .5; r.punchT = .34; r.punchSide = 1;
  let tg = null; for (const o of riders) if (o !== r && o.d > r.d + 2 && o.d < r.d + 75 && o.crash <= 0 && (!tg || o.d < tg.d)) tg = o;
  if (Net.racing) Net.event({ k: 'toss', by: r.id, tg: tg ? tg.id : -1 }); launch(r, tg);
}
function launch(r, tg) {
  const m = new THREE.Mesh(GEO.can, propMat); scene.add(m); shots.push({ m, x: r.x, y: r.y + 1.4, d: r.d + 1, by: r, tg, t: 0, v: Math.max(r.v, 12) + 26, yaw: r.yaw }); if (r === me) Snd.play('swing');
}
function land(r) {
  const rough = r.airT > .5; r.ground = true;
  if (r.trick) { if (r.trick.t < r.trick.dur * .84) { wipe(r, 'Bailed the ' + r.trick.T.name.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase()) + '!'); return; } bank(r); }
  if (r.pts) {
    const p = Math.round(r.pts * r.combo / 5) * 5, flow = r.flow, won = award(r, (r.pts - r.cut) * r.combo * flow); if (won) r.flow = Math.min(FLOW, flow + 1); r.en = Math.min(100, r.en + p * .3); r.v += 2.5;
    if (r === me) { gain(p); stats.trick += p; stats.stunts += r.combo; stats.best = Math.max(stats.best, p); stats.jump = Math.max(stats.jump, won); if (!r.done || !battle()) pop(r.combo > 1 ? r.combo + ' stunts in one jump!' : r.last, battle() ? '+' + points(won) + (flow > 1 ? ' with flow x' + flow : ' points') : '+$' + p); Snd.play('trick'); combo(r.combo > 1 ? r.combo + ' stunts' : r.last, 10 + Math.min(100, r.pts * .1)); }
    r.pts = r.cut = 0; r.combo = 0;
  }
  if (rough) { puff(r.x, r.y, r.d, 9, wet(r) ? 0x9fb4c0 : C.dirt, 2.6, .8, .38); chip(r.x, r.y, r.d, 5, C.rock, 3); if (r === me) { Snd.play('land'); shake = Math.max(shake, .3); } }
}
function bank(r) { if (r === me) { const T = r.trick.T; if (T.flip) stats.flips += Math.abs(T.flip); if (T.spin) stats.spins++; if (T.grab) stats.grabs++; } const n = r.seen[r.trick.T.name] = (r.seen[r.trick.T.name] || 0) + 1; r.cut += r.trick.T.pts * (1 - FRESH[Math.min(n, FRESH.length) - 1]); r.pts += r.trick.T.pts; r.combo++; r.last = r.trick.T.name; r.trick = null; if (r.next && !r.ground) { const n = r.next; r.next = null; stunt(r, ...n); } }

const wet = r => save.weather === 2 && C.soft !== 'snow';
function ride(r, dt) {
  if (r.crash > 0) {
    r.crash -= dt; r.v *= Math.exp(-dt * 1.6); if (C.car && Math.abs(r.d - me.d) < 70) { if (Math.random() < .6) puff(r.x, r.y + .8, r.d, 1, 0x3a3538, 1.2, 1.1, .5, -.12); if (r.v > 6 && Math.random() < .5) chip(r.x, r.y + .3, r.d, 1, 0xffb040, 5); } r.d += r.v * Math.cos(r.yaw) * dt; r.x += r.v * Math.sin(r.yaw) * dt; r.vy -= GRAV * dt; r.y += r.vy * dt;
    const g = surface(r.x, r.d, r.y); if (r.y < g && !r.over) { r.y = g; r.vy = 0; } if (r.crash <= 0) recover(r); return;
  }
  for (const k of ['safe', 'punchT', 'cool', 'stagger', 'hitT']) if (r[k] > 0) r[k] -= dt;
  r.hp = Math.min(100, r.hp + dt * 5); if (r.ai) think(r, dt);
  const up = r === me ? boosts() : null, A = alt(r.d), offC = r.x - cx(r.d), onAlt = Math.abs(A) > 6 && Math.abs(offC - A) < Math.abs(offC);
  const tyaw = Math.atan(tan(cx, r.d + r.v * .22) + (onAlt ? tan(alt, r.d + r.v * .22) : 0));
  const st = r.stagger > 0 ? r.steer * .3 : r.steer, turn = (1.55 + (up ? up.grip * .09 + (r.B.s[2] - 3) * .09 : .2)) * (save.weather === 2 && up ? .9 : 1) * (r.ground ? 1 : .4) * (C.board ? 1.18 : C.car ? r.hand ? 1.15 : .92 : 1), rider = Math.abs(r.d - me.d) < 60;
  // sliding: the bike points where you steer at once, but its weight takes a moment to follow
  if (r.ground) { const loose = cl((r.v - 5) / 12, 0, 1) * (r.hand ? 2.3 : r.brake && !C.car ? 1.5 : C.car ? wet(r) || C.soft === 'snow' ? 1.15 : .9 : C.board ? .6 : wet(r) ? .8 : .62), hold = r.hand ? 1.7 : r.brake && !C.car ? 2.4 : C.car ? wet(r) || C.soft === 'snow' ? 3.4 : 4.6 : C.board ? 6.5 : wet(r) ? 4.6 : 7; r.slip = cl((r.slip - st * turn * dt * loose) * Math.exp(-dt * hold), C.car ? -.75 : -.5, C.car ? .75 : .5); } else r.slip *= Math.exp(-dt * 1.5);
  r.yaw += st * turn * dt; r.yaw += (tyaw - r.yaw) * (1 - Math.exp(-dt * (r.ground ? C.board ? 1.25 : 1.5 : .7) * (1 - .55 * Math.abs(st)))); r.yaw = cl(r.yaw, -1.25, 1.25);
  if (C.car) { r.x += r.push * dt; r.push *= Math.exp(-dt * 3); if (r.ground && Math.abs(r.slip) > .16 && r.v > 14) r.en = Math.min(100, r.en + Math.abs(r.slip) * 34 * dt); }
  // speed
  const g0 = surface(r.x, r.d, r.y), td = S.td, Z = r.ground && S.zone ? S.zone.t : '', hx = Math.sin(r.yaw), hd = Math.cos(r.yaw); r.onRamp = S.ramp;
  const rail = r.ground && S.rail; if (r.ground && !rail) r.grind = null;
  if (rail) {               // locked on: slide to the end or hop off
    r.x += (rampX(rail, r.d) - r.x) * (1 - Math.exp(-dt * 14)); r.yaw += (Math.atan(tan(cx, r.d)) - r.yaw) * (1 - Math.exp(-dt * 14)); r.slip = 0; if (r.grind !== rail) { r.grind = rail; r.combo++; r.last = 'Rail grind'; r.grindT = 0; if (r === me) stats.rails++; } r.pts += dt * 90;
    if (rider && Math.random() < .5) chip(r.x, r.y, r.d, 1, 0xffc040, 3); if (r === me && (r.grindT -= dt) <= 0) { r.grindT = .11; Snd.play('grind'); }
  } else if (C.board && r.ground && rider && Math.abs(r.steer) > .45 && r.v > 9 && Math.random() < .8) puff(r.x - Math.sign(r.steer) * .3, r.y, r.d - .3, 2, 0xf2f6ff, 2.6, .5, .5, .3);
  let rough = sm(0, 3, td); if (Z === 'garden') rough = Math.max(rough, .22); if (Z && r === me && Z !== 'gap') shake = Math.max(shake, { garden: .2, stairs: .16 }[Z] || 0);
  if (Z === 'ford') { r.v *= Math.exp(-dt * .9); if (Math.random() < .7) puff(r.x, r.y + .1, r.d, 3, 0xc4d6da, 3.2, .4, .5, .7); }
  r.boost = r.wantBoost && r.ground && r.en > 0 && !r.done; if (r.boost) r.en = Math.max(0, r.en - 24 * dt);
  if (r.ground) {
    const slope = ground(r.x + hx * 1.5, r.d + hd * 1.5) - ground(r.x - hx * 1.5, r.d - hd * 1.5), top = (C.board ? 1 : C.car ? 15.5 : 0) + (up ? 25.5 + up.speed * .85 + (r.B.s[0] - 3) * .5 : C.car ? 26.5 + 42 * (r.pace - 1) : 26.5 * r.pace) + (r.boost ? C.car ? 14 : 11 : 0), P = (up ? 7 + up.accel * 1.1 + (r.B.s[1] - 3) * .7 : 8) + (r.boost ? 9 : 0);
    let a = C.car ? P * 1.5 * Math.max(0, 1 - r.v / top) - slope / 3 * 7 - .0016 * r.v * r.v - Math.abs(Math.sin(r.slip)) * r.v * .22 - (r.hand ? 4 : 0) - rough * r.v * (.3 - (up ? up.grip * .03 : 0)) : P * (C.board ? .8 : 1) * Math.max(0, 1 - r.v / top) - slope / 3 * (C.board ? 8.6 : 7.5) - .0026 * r.v * r.v - Math.abs(Math.sin(r.slip)) * r.v * .55 - rough * r.v * (.3 - (up ? up.grip * .03 : 0)) * (C.board ? .6 : 1);
    if (r.brake || r.done) a = -(r.done ? 9 : C.car ? 22 : 15) + (r.v < 6 ? 6 : 0); r.v = Math.max(r.done || r.brake ? 0 : 4, r.v + a * dt);
    if (Math.random() < r.v * dt * (rough ? 1.4 : .5) && Math.abs(r.d - me.d) < 60) { const w = wet(r), bx = r.x - hx * .6, bd = r.d - hd * .6; puff(bx, r.y, bd, 1, w ? 0xa9bcc8 : rough > .5 ? C.b : C.dirt, w ? 2 : 1.2, w ? .3 : .75, w ? .42 : .3, w ? .7 : .06); if (Math.random() < .16) chip(bx, r.y, bd, 1, rough > .5 ? C.b : C.rock, 2.2); }
  }
  if (C.car && r.ground && rider && r.v > 12 && Math.random() < .55) for (const s of [-.7, .7]) puff(r.x - hx * 1.4 + s * hd, r.y, r.d - hd * 1.4, 1, C.soft === 'snow' ? 0xf2f6ff : wet(r) ? 0x9fb0ba : rough > .5 ? C.b : C.dirt, 1.3, 1 + Math.abs(r.slip), .34, .05);
  if (r.ground && rider && Math.abs(r.slip) > .1 && r.v > 9) { const k = Math.abs(r.slip) * 3, o = Math.sign(r.slip) * .4; if (Math.random() < k) puff(r.x + o, r.y, r.d - .7, 2, C.soft === 'snow' ? 0xf2f6ff : wet(r) ? 0x9fb0ba : C.dirt, 2.4, .75, .4, .2); if (Math.random() < k * .5) chip(r.x + o, r.y, r.d - .7, 1, C.soft === 'snow' ? 0xffffff : C.dirt, 4); }
  r.x += Math.sin(r.yaw + r.slip) * r.v * dt; r.d += Math.cos(r.yaw + r.slip) * r.v * dt; if (r.d > C.len + 105) r.v = 0;
  // height
  const g = surface(r.x, r.d, r.y), over = S.over, cliff = S.cliff; r.vy -= GRAV * (C.car && !r.ground ? 1 - (r.B.s[3] - 3) * .07 : 1) * dt; const ny = r.y + r.vy * dt;
  if (r.ground) {
    const held = r.grind && S.rail; if (ny > g + .07 && !held) { r.ground = false; r.airT = 0; r.y = ny; if (r.load > .04 && ny > g + .3) { r.vy += 1.6 + Math.min(1, r.load / .35) * 2.6; pop('Perfect pop!'); Snd.play('hop'); } r.load = 0; }
    else { r.vy = held ? 3 : cl((g - r.y) / dt, -r.v * 1.2, r.v * .62); r.y = g; r.pitch = Math.atan2(g - g0, Math.max(.05, r.v * dt)); if (r.v < 1) r.pitch = 0; }
  } else {
    r.airT += dt; r.y = ny; r.pitch = cl(r.vy / 30, -.5, .35); if (r.trick && (r.trick.t += dt) >= r.trick.dur) bank(r);
    if (ny <= g) {
      if (C.car && r.airT > .9) flew(r);
      // matching the slope keeps your speed; slamming into flat ground costs some
      const rise = (surface(r.x + hx * .8, r.d + hd * .8, g + .5) - surface(r.x - hx * .8, r.d - hd * .8, g + .5)) / 1.6 * r.v, slam = rise - r.vy; if (r.airT > .5) { if (slam > 15) { r.v *= 1 - cl((slam - 15) * .014, 0, .2); if (r === me) shake = Math.max(shake, .6); } else if (slam < 7 && r.airT > .8) r.v += 1.2; } if (window.__slam) window.__slam.push([r.airT, slam]);
      r.y = g; land(r); r.vy = cl(r.vy, -r.v * .5, 0); }
  }
  if (r.crash > 0) return;
  const G = inChasm(r.d); if (G && r.d > G.g0 + .4 && r.d < G.g1 - .2 && r.y < mix(G.y0, G.y1, (r.d - G.g0) / (G.g1 - G.g0)) - 1.7) { r.safe = 0; r.v = 3; wipe(r, C.lava ? 'Into the lava!' : 'Short of the gap!'); if (C.lava) puff(r.x, r.y + .5, r.d, 14, 0xff6a20, 3, 1.1, .8, -.1); return; }
  if (cliff && over > 7 && !r.done) { r.over = true; r.safe = 0; r.vy = Math.min(r.vy, 0); wipe(r, 'Over the edge!'); return; }
  if (over > 15) { r.x -= Math.sign(offC) * (over - 15) * .3; r.v *= .985; }
  // solid things
  if (r.safe <= 0 && !r.done) for (const o of near(r.d)) {
    const dx = r.x - o.x, dd = r.d - o.d; if (Math.abs(dd) > (C.car ? 4.6 : 3) || r.y > o.y + o.h) continue;
    const hitIt = o.type === 'log' ? Math.abs(dd - dx * -Math.sin(o.rot)) < .6 && Math.abs(dx) < 2.8 : dx * dx + dd * dd < (o.r + (C.car ? .95 : .3)) ** 2;
    if (hitIt && C.car && (r.v < 11 || Math.abs(dx) > o.r + .55)) { const s = Math.sign(dx) || 1; r.x = o.x + s * (o.r + 1); r.push = s * 2; r.v *= .8; chip(r.x - s, r.y + .4, r.d, 5, 0xffb040, 5); if (r === me) { Snd.play('hit'); shake = Math.max(shake, .4); } break; }      // a glancing blow only scrapes
    if (hitIt) { if (r.ai && r.hitT <= 0 && o.pass !== r.id && Math.random() < who(r).calm) { o.pass = r.id; r.safe = .35; r.v *= .8; } else wipe(r, o.type === 'log' ? 'Hop over the logs!' : { cactus: 'Cactus!', pine: 'Tree!', snowpine: 'Tree!', leafy: 'Tree!', leafyG: 'Tree!', palm: 'Tree!', dead: 'Tree!', house: 'Brick wall!' }[o.type] || 'Rock!'); break; }
  }
  if (r.safe <= 0) for (const q of goats) if (Math.abs(q.d - r.d) < (C.car ? 2.4 : 1.1) && Math.abs(q.x - r.x) < (C.car ? 1.7 : 1.1) && r.y < q.y + 1.7) wipe(r, q.kind === 'goat' ? 'Goat!' : 'Rolling boulder!');
}
// ---- ramming ---------------------------------------------------------------
// Cars touch like boxes. The one closing in faster is the attacker; how hard it closes in decides the damage. Whoever is shoved into a
// rock or off a cliff within three seconds counts as the attacker's takedown. Each phone moves only the cars it owns.
const RAM = { w: 1.9, l: 4.1, side: 10, rear: 6.5, min: 16 };
function ram() {
  // steering at a car beside you throws your weight into it
  for (const r of riders) { if (r.net || r.crash > 0 || !r.ground || Math.abs(r.steer) < .45 || r.ai && !r.after) continue; const s = Math.sign(r.steer); if (riders.some(o => { const g = (o.x - r.x - tan(cx, r.d) * (o.d - r.d)) * s; return o !== r && o.crash <= 0 && Math.abs(o.d - r.d) < 4.5 && g > 1 && g < 5.5; })) r.push = cl(r.push + s * 26 * DT, -7, 7); }
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
    const a = riders[i], b = riders[j]; if (a.crash > 0 || b.crash > 0 || a.net && b.net || Math.abs(b.d - a.d) > 6) continue;
    const t = tan(cx, (a.d + b.d) / 2), q = Math.hypot(1, t), co = 1 / q, si = t / q, ex = b.x - a.x, ed = b.d - a.d, dx = ex * co - ed * si, dd = ed * co + ex * si, px =      // measured across and along the road, so bends count too
      RAM.w - Math.abs(dx), pd = RAM.l - Math.abs(dd); if (px <= 0 || pd <= 0 || Math.abs(a.y - b.y) > 1.5) continue;
    const vel = r => { const h = r.yaw + (r.slip || 0), X = Math.sin(h) * r.v + (r.push || 0), D = Math.cos(h) * r.v; return [X * co - D * si, D * co + X * si]; }, move = (r, m) => { if (flank) { r.x += m * co; r.d -= m * si; } else { r.x += m * si; r.d += m * co; } }, A = vel(a), B = vel(b), flank = px * 2.4 < pd, k = flank ? 0 : 1, n = Math.sign(flank ? dx : dd) || 1, c = (A[k] - B[k]) * n, ma = .7 + a.B.s[4] * .1, mb = .7 + b.B.s[4] * .1, fa = mb / (ma + mb);
    const deep = flank ? px : pd; if (!a.net) move(a, -n * deep * (b.net ? 1 : fa)); if (!b.net) move(b, n * deep * (a.net ? 1 : 1 - fa));
    if (c <= .4) continue; const first = flank ? A[0] * n > -B[0] * n : n > 0, atk = first ? a : b, vic = first ? b : a, dir = first ? n : -n, s1 = atk === a ? fa : 1 - fa;
    if (flank) { if (!vic.net) { vic.push = cl(vic.push + dir * c * 1.5 * (1 - s1) * 1.2, -13, 13); } if (!atk.net) { atk.push -= dir * c * .5 * s1; atk.slip *= .5; } } else { if (!vic.net) vic.v += c * .75 * (1 - s1); if (!atk.net) atk.v = Math.max(4, atk.v - c * .7 * s1); }
    const mx = (a.x + b.x) / 2, md = (a.d + b.d) / 2, my = (a.y + b.y) / 2 + .5; if (Math.abs(md - me.d) < 60) chip(mx, my, md, Math.min(6, 1 + c * .5 | 0), 0xffb040, 5);
    if (atk.net || raceT < 3 || raceT - (atk.ram[vic.id] || -9) < .45 || vic.safe > 0 || atk.safe > 0) continue;
    const power = atk === me ? 1 + boosts().power * .1 : .75 * who(atk).power, mine = atk === me || vic === me || vic.human, dmg = c * (flank ? RAM.side : RAM.rear) * (atk.boost ? 1.35 : 1) * (1 + (atk.B.s[4] - 3) * .06) * power * (mine ? 1 : .45); if (dmg < RAM.min) continue;
    atk.ram[vic.id] = raceT; if (battle() && vic.hp > dmg) award(atk, 20 * atk.flow); hurt(vic, atk, Math.min(95, dmg), flank ? dir : 0);
    if (vic === me || atk === me) { shake = Math.max(shake, .35 + Math.min(.5, c * .05)); if (atk === me && vic.hp > 0 && c > 5) pop('Slam!'); }
  }
}
function wreck(r) { if (Math.abs(r.d - me.d) > 90) return; puff(r.x, r.y + .6, r.d, 10, 0xff8a30, 3.5, 1.2, .8, -.1); puff(r.x, r.y + .8, r.d, 8, 0x38343a, 3, 1.6, .6, -.1); chip(r.x, r.y + .6, r.d, 14, CAST[r.id][1], 7); r.vy = 3; }
function flew(r) { if (r !== me) { if (battle()) award(r, Math.round(r.airT * 20) * r.flow); return; } const t = r.airT; stats.air = Math.max(stats.air, t); r.en = Math.min(100, r.en + t * 14); const won = award(r, t * 40 * r.flow); pop('Big air!', t.toFixed(1) + ' s' + (won ? ', +' + won + ' points' : '')); combo('Big air', CHAIN.slide); }
function honk() { Snd.play('horn'); for (const r of riders) if (r.ai && !r.after && r.d > me.d && r.d < me.d + 32) { r.lane = (r.x > me.x ? 1 : -1) * .62; r.laneT = 2; } }      // polite drivers pull over
function human(r) { if (!Net.racing || r === me) return me; let b = me; for (const o of riders) if (o.human && Math.abs(o.d - r.d) < Math.abs(b.d - r.d)) b = o; return b; }      // whoever this computer rider should race against
function think(r, dt) {
  const me = human(r);
  const f = d => cx(d) + (r.useAlt ? alt(d) : 0); r.laneT -= dt;
  if (r.laneT <= 0) { r.laneT = 1.2 + Math.random() * 2; r.lane = (Math.random() - .5) * 1.3; r.after = Math.random() < who(r).hunt * (C.car ? 1.2 : 1) + (C.car ? battle() ? .4 : .12 : 0) + .22 * (Net.racing ? 0 : grudge(r.id)); }
  for (const s of C.splits) if (Math.abs(r.d - s[0]) < 1) r.useAlt = Math.random() < .4;
  if (!alt(r.d + 20)) r.useAlt = false;
  let want = r.lane * (r.useAlt ? 1.5 : wid(r.d) - 2.5);
  const la = r.d + 7 + r.v * .75; for (const o of near(la)) if (!o.hidden && o.d > r.d && o.d < la + 8) { const off = o.x - f(o.d); if (Math.abs(off - want) < o.r + (C.car ? 2.3 : 1.3)) { want = off + (off > 0 ? -1 : 1) * (o.r + (C.car ? 3.2 : 2)); if (o.type === 'log' && o.d - r.d < 7 && r.ground && Math.random() < .3) hop(r); } }
  const gap = me.d - r.d, dx = me.x - r.x; const W = who(r), part = cl(r.d / C.len, 0, 1), g = Net.racing || r === riders[0] ? 0 : grudge(r.id);
  r.pace = r.skill + cl(gap / 160, -.13, .14) + W.late * sm(.3, .8, part) * (part < .3 ? 0 : 1) - Math.max(0, W.late) * .6 * (1 - sm(.2, .6, part)) - (g > 1 && gap < -6 && gap > -45 ? .03 * g : 0);      // a rider with a grudge waits for you
  const chase = C.car && r.after && raceT > 5 && gap > -7 && gap < 24 && Math.abs(dx) < 13 && me.crash <= 0 && me.safe <= 0 && !me.done; if (chase) { want = me.x + me.v * .12 * Math.sin(me.yaw) - f(r.d); if (gap > 3 && Math.abs(dx) < 2.5 && r.en > 20) r.en = Math.max(r.en, 51); }
  const beside = !C.car && Math.abs(gap) < 6 && Math.abs(dx) < 9 && me.crash <= 0 && me.safe <= 0;
  if (beside && r.after && raceT > 6) want = me.x - f(r.d) - Math.sign(dx) * 1.7;
  const F = R.feats.find(q => q.off && r.d > q.a - (C.car ? 95 : 48) && r.d < (q.g0 || q.a + 14) && (q.t !== 'ladder' || r.id % 2)); if (F) { want = F.off; if (F.t === 'gap' && r.v < (C.car ? 30 : 23) && r.en > 5) r.en = Math.max(r.en, 51); }
  const aim = Math.atan(tan(f, r.d + 6) + cl((want - (r.x - f(r.d))) / (C.car ? chase ? 11 : 24 : 14), C.car ? -.4 : -.7, C.car ? .4 : .7)); r.steer += (cl((aim - r.yaw) * 4.5, -1, 1) - r.steer) * (1 - Math.exp(-dt * 9));
  if (!C.car && raceT > 6 && r.cool <= 0 && r.ground) { let foe = beside && Math.abs(gap) < 2.6 && Math.abs(dx) < 3.2; if (foe && Math.random() < dt * W.hit * (1 + g * .35)) hit(r); else if (r.ammo && gap > 8 && gap < 55 && Math.random() < dt * W.toss) hit(r); }
  r.wantBoost = r.en > 50 ? true : r.en < 6 ? false : r.wantBoost; r.en = Math.min(100, r.en + dt * 2.5);
  if (!r.ground && !r.trick && r.airT > .1 && r.airT < .12 && Math.random() < (demo && r.human ? .9 : W.trick + (battle() ? .18 : 0))) { const left = airLeft(r) * W.risk, L = TRICK_LIST.filter(T => T.dur < left); if (L.length) stunt(r, W.risk > 1 && L.length > 3 ? L.sort((a, b) => b.pts - a.pts)[Math.floor(Math.random() * 3)] : L[Math.floor(Math.random() * L.length)], Math.random() < .5 ? -1 : 1); }
}
function gain(n) { earned += n; if (!battle()) $('cash').textContent = '$' + earned; }

function step(dt) {
  raceT += dt; const W = worldRate(); time += dt * W; worldT = Net.racing ? raceT : worldT + dt * W; if (twist() === 2) me.en = 100;
  if (demo) { me.hand = false; me.pace = 1; me.skill = 1; think(me, dt); inp.steer = me.steer; me.wantBoost = me.en > 30; }
  else { const t = Math.sign(inp.x) * Math.abs(inp.x) ** 1.25; me.steer += (t - me.steer) * (1 - Math.exp(-dt * 11)); me.wantBoost = inp.down.has('T'); me.brake = inp.down.has('C') && me.ground; me.hand = C.car && inp.down.has('X') && me.ground && me.v > 6; if (inp.load && me.ground) me.load = Math.min(.5, (me.load || 0) + dt); }
  const wasB = me.boost;
  for (const q of goats) { const w = wid(q.d) + 1.5, s = Math.sin(worldT * .55 + q.ph); q.x = cx(q.d) + s * w; q.y = ground(q.x, q.d); }
  for (const r of riders) r.net ? remote(r, dt) : ride(r, dt * rate(r));
  record1(); comboStep(dt); if (cbShow > 0) cbShow -= dt;
  if (me.boost && !wasB) Snd.play('boost');
  // bumping
  if (C.car) ram(); else for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { const a = riders[i], b = riders[j]; if (a.crash > 0 || b.crash > 0) continue; const dx = b.x - a.x, dd = b.d - a.d; if (Math.abs(dx) < 1 && Math.abs(dd) < 1.5 && Math.abs(a.y - b.y) < 1.2) { const p = (1 - Math.abs(dx)) * .12 * (dx < 0 ? -1 : 1); if (!a.net) a.x -= p; if (!b.net) b.x += p; } }
  // pickups
  for (const p of R.picks) { if (p.d < me.d - 60) continue; if (p.d > me.d + 60) break; if (p.on) for (const r of riders) if (Math.abs(p.d - r.d) < 1.3 && Math.abs(p.x - r.x) < 1.35 && Math.abs(p.y - r.y - .8) < 1.7 && r.crash <= 0 && !r.net && (r === me ? p.kind !== 'crystal' || warpT <= 0 : p.kind === 'bottle' || p.kind === 'can')) {
    p.on = false; setPick(picksIM[p.kind], p, 0);
    if (p.kind === 'bottle') r.en = Math.min(100, r.en + 35); if (p.kind === 'can') r.ammo = Math.min(5, r.ammo + 2);
    if (r === me) { if (p.kind === 'coin') { gain(10); stats.coins++; if (cb.n) cb.t = Math.min(CHAIN.time, cb.t + .8); Snd.play('coin'); } else if (p.kind === 'crystal') startWarp(); else { Snd.play('pick'); pop(p.kind === 'can' ? 'Cans to throw' : 'Energy'); } } break; } }
  // thrown cans
  const fly = (s, dt) => {
    s.t += dt; if (s.tg && s.tg.crash <= 0) { const a = Math.atan2(s.tg.x - s.x, Math.max(1, s.tg.d - s.d)); s.yaw += (a - s.yaw) * Math.min(1, dt * 9); } else s.yaw += (Math.atan(tan(cx, s.d)) - s.yaw) * dt * 4;
    s.x += Math.sin(s.yaw) * s.v * dt; s.d += Math.cos(s.yaw) * s.v * dt; s.y += ((s.tg ? s.tg.y : ground(s.x, s.d)) + 1.2 - s.y) * Math.min(1, dt * 8);
    s.m.position.set(s.x, s.y, -s.d); s.m.rotation.set(s.t * 14, 0, s.t * 9);
    for (const o of riders) if (o !== s.by && o.crash <= 0 && Math.abs(o.d - s.d) < 1.6 && Math.abs(o.x - s.x) < 1.1 && Math.abs(o.y + 1 - s.y) < 1.6) { if (!s.by.net) hurt(o, s.by, s.by === me ? 60 + boosts().power * 8 : 40, Math.sin(s.yaw) || 1); scene.remove(s.m); return false; }
    if (s.t > 3) { scene.remove(s.m); return false; } return true;
  }; shots = shots.filter(s => fly(s, dt * (s.by === me ? 1 : W)));
  for (const r of riders) if (!r.net && !r.done && (battle() ? (r.d >= C.len || raceT >= BATTLE) && (r.ground || r.crash > 0) : r.d >= C.len)) { if (battle() && r.d >= C.len) award(r, Math.max(0, Math.floor(BATTLE - raceT)) * 25); r.done = Net.racing ? r3((performance.now() - goAt) / 1000) : raceT; if (r === me) { const p = place1(); if (p <= 3) for (const c of [0xff5a36, 0xffe14a, 0x5fe0c0, 0x5a8cff]) puff(me.x, me.y + 2.5, me.d + 6, 22, c, 6, .22, 1, .25); if (battle()) pop(r.d >= C.len ? 'Made it down!' : 'Time\'s up!', points(me.score) + ' points'); else pop(p === 1 ? 'You win!' : 'Finished ' + ord(p)); Snd.play('trick'); resultT = 2.6; } }
  if (resultT > 0 && (resultT -= dt) <= 0) finish();
  if (Net.racing && (sendT += dt) > .06) { sendT = 0; Net.states(riders.filter(r => !r.net).map(pack)); }
}
// ---- racing with friends -------------------------------------------------
// pack / state: one rider's position as a short list of numbers. The other phones roll it forward between updates.
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
let goAt = 0, sendT = 0, listT = 0, after = false;
const pack = r => [r.id, r2(r.x), r2(r.d), r2(r.y), r2(r.v * rate(r)), r2(r.vy * rate(r)), r3(r.yaw), r2(r.pitch), r2(r.steer), (r.ground ? 1 : 0) | (r.boost ? 2 : 0) | (r.brake ? 4 : 0) | (r.grind && r.ground ? 8 : 0), r2(Math.max(0, r.crash)), r2(Math.max(0, r.safe)), r.trick ? TRICK_LIST.indexOf(r.trick.T) : -1, r.trick ? r2(r.trick.t) : 0, r.trick ? r.trick.side : 1, r2(Math.max(0, r.punchT)), r.punchSide || 1, r3(r.done), r.score];
Net.on.state = (a, n) => {
  const r = riders[a[0]], q = (i, lo, hi) => Net.num(a[i], lo, hi); if (!r || !r.net || n < r.sn && r.sn - n < 1e6 || mode === 'menu' || a.length < 19) return;
  r.sn = n; r.age = 0; r.td = q(2, -20, C.len + 200); r.tx = Net.num(a[1], cx(r.td) - 90, cx(r.td) + 90); r.ty = q(3, -2000, 400); r.v = q(4, 0, 60); r.vy = q(5, -60, 40); r.tyaw = q(6, -1.3, 1.3); r.pitch = q(7, -1.5, 1.5); r.steer = q(8, -1, 1);
  const f = q(9, 0, 15) | 0; r.grind = !!(f & 8); if (r.ground && !(f & 1)) r.airT = 0; r.ground = !!(f & 1); r.boost = !!(f & 2); r.brake = !!(f & 4);
  const c = q(10, 0, 3); if (c > 0 && r.crash <= 0) { puff(r.x, r.y + .4, r.d, 14, C.dirt, 3, 1, .4); chip(r.x, r.y + .3, r.d, 9, C.rock, 5); } r.crash = c; r.safe = q(11, 0, 3);
  const T = TRICK_LIST[q(12, -1, TRICK_LIST.length - 1) | 0]; r.trick = T && !r.ground ? { T, t: q(13, 0, T.dur * 1.2), dur: T.dur, side: a[14] < 0 ? -1 : 1 } : null; r.punchT = q(15, 0, .4); r.punchSide = a[16] < 0 ? -1 : 1; r.done = q(17, 0, 3600); r.score = Math.round(q(18, 0, 1e6));
};
function remote(r, dt) {
  r.age += dt; const go = r.age < .4 ? 1 : Math.max(0, 1.8 - r.age * 2), k = 1 - Math.exp(-dt * 11), v = r.v * go; r.airT += dt;
  r.tx += Math.sin(r.tyaw || 0) * v * dt; r.td += Math.cos(r.tyaw || 0) * v * dt; if (r.ground) r.ty += (surface(r.tx, r.td, r.ty) - r.ty) * k; else { r.vy -= GRAV * dt * go; r.ty = Math.max(r.ty + r.vy * dt * go, surface(r.tx, r.td, r.ty) - (r.crash > 0 ? 9 : 0)); }
  r.x += Math.sin(r.yaw) * v * dt; r.d += Math.cos(r.yaw) * v * dt; if (Math.abs(r.td - r.d) + Math.abs(r.tx - r.x) > 12) { r.x = r.tx; r.d = r.td; r.y = r.ty; }
  r.x += (r.tx - r.x) * k; r.d += (r.td - r.d) * k; r.y += (r.ty - r.y) * Math.min(1, k * 2.2); r.yaw += ((r.tyaw || 0) - r.yaw) * k;
  if (r.crash > 0) r.crash = Math.max(.02, r.crash - dt); for (const q of ['safe', 'punchT']) if (r[q] > 0) r[q] -= dt; if (r.trick) r.trick.t = Math.min(r.trick.dur, r.trick.t + dt);
  if (r.ground && r.crash <= 0 && Math.random() < v * dt * .5 && Math.abs(r.d - me.d) < 60) puff(r.x, r.y, r.d - .6, 1, wet(r) ? 0xa9bcc8 : C.dirt, 1.2, .7, .3, .06);
}
Net.on.event = m => {
  const o = riders[m.to], by = riders[m.by]; if (!by || mode !== 'race' && mode !== 'done') return;
  if (m.k === 'warp') { if (by !== me && by.net && lagT <= 0) { lagT = WARP; ring = 0; Snd.play('warp'); Snd.warp(true); if (warpT <= 0) pop(by.name + ' slowed time!'); } return; }
  if (m.k === 'toss') { if (by.net) launch(by, riders[m.tg] || null); } else if (!o || o.net) return; else if (m.k === 'hurt') { if (o !== by && !o.done) hurt(o, by, m.dmg, m.dir); } else { koPay(o); if (o === me) scored(by); }
};
Net.on.dropped = slot => { const r = riders[slot]; if (!r || !r.net || !r.human) return; if (Net.host) takeOver(r); else { r.left = true; r.human = false; } if (mode !== 'menu') pop(r.name + ' left', 'A computer rider takes over'); };
function takeOver(r) { r.left = r.left || r.human; r.net = r.human = false; r.ai = true; r.vy = 0; r.trick = null; r.hp = 100; if (r.crash > 0) r.crash = Math.max(r.crash, .1); r.pace = r.skill; }
Net.on.start = () => { keepOwn(); after = false; Object.assign(save, Net.pick); start(); mode = 'wait'; if (document.activeElement) document.activeElement.blur(); };
Net.on.go = () => { if (mode !== 'wait') return; mode = 'count'; count = 3.6; goAt = performance.now() + 3600; };
Net.on.ended = () => { if (mode === 'race' || mode === 'count') { save.cash += earned; store(); } prep(); lobby(); };
Net.on.lobby = () => { if (!$('lobby').hidden) lobby(); };
Net.on.lost = racing => {
  if (racing && mode !== 'menu') { for (const r of riders) if (r.net) takeOver(r); after = true; if (mode === 'wait') { mode = 'count'; count = 3.6; } if (mode !== 'done') { raceT = Math.max(0, (performance.now() - goAt) / 1000) || raceT; pop('Lost the room', 'Finish against the computer'); return; } netList(); return; }
  leaveRoom(); prep(); friends('The room closed.');
};
function keepOwn() { own = own || { course: save.course, weather: save.weather, time: save.time, sport: save.sport, mode: save.mode }; }
function leaveQuest() { quest = null; ghostOff(); }
function leaveRoom() { leaveQuest(); endWarp(); if (Net.room) Net.leave(); after = false; if (own) { Object.assign(save, own); own = null; store(); } }
function finishNet() {
  $('rq').textContent = ''; $('say').hidden = true;
  endWarp(); ghostOff(); $('bSend').hidden = $('bAgain').hidden = true; if (battle() && !Net.racing) playOut();
  mode = 'done'; const p = place1(), prize = [500, 350, 220, 120, 60, 30][p - 1]; save.cash += earned + prize; save.races++; store(); show('result'); $('hud').hidden = true; Snd.music(false);
  $('rd').innerHTML = [...(battle() ? battleRows() : []), ['Prize for ' + ord(p), '$' + prize], ['Earned on the way', '$' + earned], ['Stunts landed', stats.stunts], ...battle() ? [] : [['Best jump', '$' + stats.best], comboRow()], ['Knockouts', stats.ko], ['Crashes', stats.crash]].flatMap(carRow).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); netList();
}
const allIn = () => riders.every(r => !r.human || r.done);
function netList() {
  const L = ranked(), p = L.indexOf(me) + 1; $('rh').textContent = p === 1 ? 'You won' : 'You came ' + ord(p); $('rl').replaceChildren(...L.map((r, i) => { const li = document.createElement('li'); if (r === me) li.className = 'me'; for (const t of [i + 1, r.name + (r.human || after ? '' : ' (computer)'), battle() ? points(r.score) + (r.done ? '' : ' so far') : r.done ? clock(r.done) : 'Still riding']) { const s = document.createElement('span'); s.textContent = t; li.append(s); } return li; }));
  $('bNext').textContent = Net.room && Net.host && !allIn() ? 'End race for all' : Net.room ? 'Back to room' : 'Continue';
}
function nextNet() { $('bNext').textContent = 'Continue'; if (!Net.room) return home(); if (Net.host) Net.end(); else Net.back(); prep(); lobby(); }
// name tags float over friends
function drawTags() { $('tags').replaceChildren(...riders.map(r => { const b = document.createElement('b'); b.textContent = r.name; b.hidden = true; return b; })); const g = document.createElement('b'); g.dataset.g = 1; g.hidden = true; $('tags').append(g); }
const tv = V(); function tags() { const on = Net.racing && (mode === 'race' || mode === 'count' || mode === 'wait') && $('pause').hidden; riders.forEach((r, i) => { const b = $('tags').children[i]; if (!b) return; let s = on && r.human && r !== me && Math.abs(r.d - me.d) < 110; if (s) { tv.set(r.x, r.y + 2.5, -r.d).project(cam); s = tv.z < 1 && Math.abs(tv.x) < 1.05 && Math.abs(tv.y) < 1.05; if (s) b.style.transform = `translate(${(tv.x + 1) / 2 * VIEW.w}px,${(1 - tv.y) / 2 * VIEW.h}px) translate(-50%,-100%)`; } if (b.hidden === !!s) b.hidden = !s; });
  const b = $('tags').lastElementChild; if (!b || !b.dataset.g) return; let s = ghost && ghost.on && mode === 'race' && $('pause').hidden && Math.abs(ghost.r.d - me.d) < 70; if (s) { tv.set(ghost.r.x, ghost.r.y + 2.4, -ghost.r.d).project(cam); s = tv.z < 1 && Math.abs(tv.x) < 1.05 && Math.abs(tv.y) < 1.05; if (s) { b.textContent = ghost.label; b.style.transform = `translate(${(tv.x + 1) / 2 * VIEW.w}px,${(1 - tv.y) / 2 * VIEW.h}px) translate(-50%,-100%)`; } } b.hidden = !s; }

const ranked = () => [...riders].sort((a, b) => battle() ? b.score - a.score || a.id - b.id : (a.done || 1e9) - (b.done || 1e9) || (a.done ? a.id - b.id : b.d - a.d)), place1 = () => ranked().indexOf(me) + 1;
const ord = n => n + (['th', 'st', 'nd', 'rd'][n] || 'th'), clock = s => Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0');

// ---- camera -------------------------------------------------------------
function camera(dt) {
  if (mode === 'setup') {
    const a = 1.25 + Math.sin(time * .35) * .5, tall = false, r = C.car ? 10 : 4.7, rx = Math.cos(a), rz = Math.sin(a), sh = C.car ? 2.25 : .75; cam.fov = 40;
    cam.position.set(me.x + Math.sin(a) * r, me.y + (C.car ? 2 : 1), -me.d - Math.cos(a) * r); cam.lookAt(me.x - rx * sh, me.y + .42, -me.d - rz * sh); cam.updateProjectionMatrix();
  } else if (mode === 'shop') {      // the rider stands left of the shelves; helmets and toppers get a closer look
    const a = kindI === 0 ? time * .6 : kindI === 4 ? 2 + Math.sin(time * .4) * .4 : .75 + Math.sin(time * .5) * .75, near = !C.car && (kindI === 1 || kindI === 2), r = C.car ? 8.4 : near ? 2.7 : 5, sh = r * .42, rx = Math.cos(a), rz = Math.sin(a), h = near ? 1.42 : .78; cam.fov = 40;
    cam.position.set(me.x + Math.sin(a) * r, me.y + h + .35, -me.d - Math.cos(a) * r); cam.lookAt(me.x - rx * sh, me.y + h, -me.d - rz * sh); cam.updateProjectionMatrix();
  } else if (mode === 'menu' || mode === 'load') {
    const a = .55 + Math.sin(time * .25) * .35, tall = false, r = C.car ? 8 : 5.4; cam.fov = 52;
    cam.position.set(me.x + Math.sin(a) * r, me.y + 1.5, -me.d - Math.cos(a) * r); cam.lookAt(me.x + (tall ? 0 : 1.7 * Math.cos(a)), me.y + .12, -me.d + (tall ? 0 : 1.7 * Math.sin(a))); cam.updateProjectionMatrix();
  } else {
    const tall = false, back = C.car ? 8.6 : 6.2, k = 1 - Math.exp(-dt * 5.5); camYaw += (me.yaw - camYaw) * k;
    const sx = Math.sin(camYaw), cd = Math.cos(camYaw); if (!me.over) camY += (me.y - camY) * (1 - Math.exp(-dt * (me.ground ? 14 : 9)));
    const bx = me.x - sx * back, bd = me.d - cd * back, y = Math.max(camY + (C.car ? 3.7 : 3.3), ground(bx, bd) + 1.5); shake *= Math.exp(-dt * 5); const j = calm ? 0 : shake * .22;
    cam.position.set(bx + (Math.random() - .5) * j, y + (Math.random() - .5) * j, -bd); cam.lookAt(me.x + sx * 7, camY + .1, -(me.d + cd * 7));
    if (!me.ground && !calm) { const z = sm(.5, 1.4, me.airT); cam.position.y += z * .5; }
    const f = 60 + (calm ? 0 : (C.car ? cl(me.v - 22, 0, 30) * .7 : cl(me.v - 14, 0, 26) * .75)); cam.fov += (f - cam.fov) * (1 - Math.exp(-dt * 4)); cam.updateProjectionMatrix();
  }
  Sky.group.position.copy(cam.position); const q = 60 / sun.shadow.mapSize.x * 8, sx = Math.round(me.x / q) * q, sz = Math.round((-me.d - 11) / q) * q; sun.target.position.set(sx, me.y, sz); sun.position.copy(sun.target.position).addScaledVector(Sky.dir, 90);
  lamp.visible = Sky.night || mode === 'setup' && save.weather === 2;
  if (mode === 'setup') { lamp.intensity = 2.2; lamp.position.copy(cam.position).add(v1.set(0, 2.2, 0)); lamp.target.position.set(me.x, me.y + .6, -me.d); }
  else if (lamp.visible) { lamp.intensity = 5; const hx = Math.sin(me.yaw), hd = Math.cos(me.yaw); lamp.position.set(me.x + hx * .6, me.y + 1.5, -me.d - hd * .6); lamp.target.position.set(me.x + hx * 14, me.y - 3.1, -me.d - hd * 14); }
}

// ---- heads-up display ---------------------------------------------------
function pop(t, s) { const e = $('pop'); e.textContent = t; if (s) { const k = document.createElement('small'); k.textContent = s; e.append(k); } e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); popT = 1.4; }
const TIPS = [[1, 'Left stick steers'], [5, 'Hold Cross, let go to hop. Let go at the lip of a ramp for a perfect pop'], [12, 'In the air: stick plus two buttons does a stunt'], [18, 'Try Cross and Square together for a backflip'], [25, 'Square hits a rival beside you'], [31, 'Hold Triangle to spend the green bar on boost']];
const SNOW_TIPS = [[1, 'Left stick carves'], [5, 'Hold Cross, let go to hop. Let go at the lip of a ramp for a perfect pop'], [12, 'Ride onto a yellow rail to grind it for cash'], [18, 'In the air, Square and Triangle together does a grab'], [25, 'Try Cross and Circle together for a 360'], [31, 'Hold Triangle to spend the green bar on boost']];
const CAR_TIPS = [[1, 'Left stick steers'], [5, 'There is no hit button: steer into a rival to slam them'], [12, 'Hold Cross and steer to drift. Drifting fills your boost'], [18, 'Push rivals into rocks or off a cliff for a takedown'], [25, 'Hold Triangle to boost. A boosted ram hits harder'], [31, 'Every takedown refills your boost']];
const SHAPE = { X: '<path d="m5 5 14 14M19 5 5 19"/>', S: '<path d="M4.5 4.5h15v15h-15z"/>', C: '<circle cx="12" cy="12" r="8.2"/>', T: '<path d="M12 4 21 19.5H3z"/>' }, sym = k => `<svg class="sy s${k}" viewBox="0 0 24 24" aria-hidden="true">${SHAPE[k]}</svg>`;
function labels() { for (const [k, n] of [['T', 'Boost'], ['C', 'Brake'], ['X', C.car ? 'Drift' : 'Hop'], ['S', C.car ? 'Horn' : 'Hit']]) $('b' + k).innerHTML = sym(k) + `<span>${n}</span>`; }
let hintKey = '';
function hints() {           // which stunts the current stick direction gives, and whether there is time
  const on = save.hints && !C.car && !me.ground && me.crash <= 0 && mode === 'race', left = on ? airLeft(me) : 0, show = on && (left > .6 || !$('hint').hidden && left > .15); $('hint').hidden = !show; $('pad').classList.toggle('air', !me.ground); if (!show) return;
  const busy = me.trick ? me.trick.dur - me.trick.t : 0, L = Object.keys(TRICKS).map(k => [k, pickStunt(k, inp.x, inp.y)[0]]), key = L.map(([k, T]) => T.name + (T.dur * .84 + busy < left)).join(); if (key === hintKey) return; hintKey = key;
  $('hint').innerHTML = L.map(([k, T]) => `<div class="${T.dur * .84 + busy < left ? '' : 'no'}">${sym(k[0])}${sym(k[1])}<em>${T.name}</em></div>`).join('');
}
let hudT = 0;
function hud(dt) {
  if (popT > 0 && (popT -= dt) <= 0) $('pop').textContent = '';
  if ((hudT -= dt) > 0) return; hudT = .08;
  const p = place1(); if (hud.p !== p) { hud.p = p; $('pos').innerHTML = p + '<small>/6</small>'; }
  $('en').style.transform = `scaleX(${me.en / 100})`; $('hpi').style.transform = `scaleX(${Math.max(0, me.hp) / 100})`; $('spd').firstChild.data = Math.round(me.v * (C.car ? 4.2 : 2.6));
  battleHud(); comboHud(); ghostHud(); chatter(); riders.forEach((r, i) => $('line').children[5 - i].style.left = cl(r.d / C.len, 0, 1) * 100 + '%');
  $('ammo').textContent = me.ammo ? me.ammo + (me.ammo > 1 ? ' cans' : ' can') : ''; hints();
  let tip = ''; if ((save.races < 1 || save.sport && !Object.keys(record().best).length) && mode === 'race') for (const [t, s] of C.car ? CAR_TIPS : C.board ? SNOW_TIPS : TIPS) if (raceT > t && raceT < t + 5) tip = s; if (quest && quest.goals && mode === 'race' && raceT < 7) tip = 'Goals: ' + quest.goals.map(g => g[0]).join('. ') + '.'; if (battle() && mode === 'race') tip = raceT < 9 && !Object.keys(save.battle).some(k => C.car ? k[0] === '2' : k[0] !== '2') ? C.car ? raceT < 4.5 ? 'Wreck rivals for points. Ramming is the only weapon' : 'Every takedown raises your flow. Getting wrecked loses it' : raceT < 4.5 ? 'Land stunts for points. A new stunt scores more than a repeat' : 'Every clean landing builds your flow. Crashing loses it' : ''; if (mode === 'wait') tip = 'Waiting for everyone to load'; $('tip').hidden = !tip; if (tip) $('tip').textContent = tip;
}
const drawLine = () => $('line').innerHTML = [...CAST].reverse().map((c, i) => `<i class="${riders[5 - i] === me ? 'me' : ''}" style="background:#${c[1].toString(16).padStart(6, '0')}"></i>`).join('');

// ---- screens ------------------------------------------------------------
const show = id => ['menu', 'setup', 'garage', 'stunts', 'tour', 'pause', 'result', 'friends', 'lobby', 'daily', 'rivals', 'shop'].forEach(s => $(s).hidden = s !== id);
function menu() {
  if (quest) { leaveRoom(); prep(); }        // backing out of a challenge puts your own map and sport back
  mode = 'menu'; Snd.music(false); $('hud').hidden = true; show('menu'); $('load').textContent = `Eight rounds, one world title. $${save.cash} in the bank`; $('foot').hidden = false; $('bSnd').textContent = save.sound ? 'Sound on' : 'Sound off'; $('bGfx').textContent = 'Graphics: ' + ['Auto', 'Low', 'Medium', 'High'][save.gfx]; riders.forEach(r => r.M.root.visible = true); dailyButton();
  $('bStu').hidden = save.sport === 2; $('sp').innerHTML = SPORTS.map((n, i) => `<button id="sp${i}" data-i="${i}" aria-pressed="${i === save.sport}">${n}</button>`).join('');
  $('courses').innerHTML = COURSES.map((c, i) => `<button data-i="${i}" id="course${i}" aria-pressed="${i === save.course}" ${i < save.open ? '' : 'disabled'}><b>${i + 1}</b><span>${c.name}</span><small>${i >= save.open ? 'Top 3 in round ' + i : (record().best[i] ? ord(record().best[i]) + ', ' : '') + c.place.split('.')[0]}</small></button>`).join('');
}
$('courses').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled || +b.dataset.i === save.course) return; save.course = +b.dataset.i; Object.assign(save, { weather: COURSES[save.course].weather, time: COURSES[save.course].time }); store(); prep(); menu(); };
$('sp').onclick = e => { const b = e.target.closest('button'); if (!b || +b.dataset.i === save.sport) return; save.sport = +b.dataset.i; store(); prep(); menu(); };
function setup() {
  mode = 'setup'; show('setup'); const B = kit(save.sport)[save.bike]; $('bn').textContent = B.name; $('ba').textContent = B.about; $('cn').textContent = 'Round ' + (save.course + 1) + ': ' + C.name; $('cp').textContent = C.place; $('ca').textContent = C.about; $('cd').innerHTML = COURSES.map((_, i) => `<i class="${i < C.diff ? 'on' : ''}"></i>`).join('');
  $('bikes').innerHTML = kit(save.sport).map((b, i) => `<button id="bike${i}" data-i="${i}" aria-pressed="${i === save.bike}" aria-label="${b.name}" style="--a:#${b.a.toString(16).padStart(6, '0')};--b:#${b.b.toString(16).padStart(6, '0')}"><i></i></button>`).join('');
  $('bs').innerHTML = ['Speed', 'Start', 'Steering', C.car ? 'Jumps' : 'Hop', 'Tough'].map((n, i) => `<span>${n}</span><div class="pips">${[0, 1, 2, 3, 4].map(k => `<i class="${k < B.s[i] ? 'on' : ''}"></i>`).join('')}</div>`).join('');
  const seg = (id, L, v) => $(id).innerHTML = L.map((n, i) => `<button id="${id}${i}" data-i="${i}" aria-pressed="${i === v}">${n}</button>`).join('');
  seg('md', ['Race', C.car ? 'Takedown battle' : 'Trick battle'], save.mode); setupExtras(); seg('wx', WEATHER.map((w, i) => i === 2 && C.soft === 'snow' ? 'Snowfall' : w.name), save.weather); seg('tm', TIMES.map(t => t.name), save.time);
}
const choose = (id, k, f) => $(id).onclick = e => { const b = e.target.closest('button'); if (!b || +b.dataset.i === save[k]) return; save[k] = +b.dataset.i; store(); f(); setup(); $(id + (id === 'bikes' ? '' : save[k])); };
choose('bikes', 'bike', () => lineUp()); choose('wx', 'weather', relight); choose('tm', 'time', relight); choose('md', 'mode', () => {});
const turn = n => { save.bike = (save.bike + n + 5) % 5; store(); lineUp(); setup(); };
function prep() { loadCourse(save.course); lineUp(); stream(0, true); camYaw = 0; camY = me.y; }
function start() {
  Snd.init(); prep(); show(''); $('hud').hidden = false; earned = 0; gain(0); stats = { trick: 0, ko: 0, crash: 0, stunts: 0, best: 0, coins: 0, flips: 0, spins: 0, grabs: 0, rails: 0, jump: 0, air: 0, combos: 0, chain: 0, chainX: 0 }; comboReset(); labels(); $('cmb').hidden = true; endWarp(); warpK = 0; worldT = 0; said = [0, 0, 0]; run = Ghost.blank(); runN = 0; callGhost(); wide(); raceT = 0; count = 3.6; lastPick = 4; resultT = 0; acc = 0; hud.p = 0; shake = 0; mode = 'count'; $('pop').textContent = ''; $('tip').hidden = true; opening(); release(); Snd.music(true);
}
function wide() { if (!phone || !document.documentElement.requestFullscreen) return; try { document.documentElement.requestFullscreen().then(() => screen.orientation.lock('landscape')).catch(() => {}); } catch (e) {} }
const PTS = [25, 18, 15, 12, 10, 8];
function standings() { const t = CAST.map((c, i) => ({ id: i, name: c[0], p: 0 })); const R1 = record(); for (const k in R1.tour) R1.tour[k].forEach((id, i) => t[id].p += PTS[i] * (+k === COURSES.length - 1 ? 2 : 1)); return t.sort((a, b) => b.p - a.p || a.id - b.id); }
function finish() {
  if (Net.racing || after) return finishNet();
  if (battle()) playOut(); settle();
  if (battle()) return finishBattle();
  endWarp(); keepRun(); if (quest) return finishQuest();
  mode = 'done'; const L = ranked(), p = L.indexOf(me) + 1, k = save.course, last = k === COURSES.length - 1, prize = Math.round([500, 350, 220, 120, 60, 30][p - 1] * (1 + k * .25)); save.cash += earned + prize; save.races++; const R1 = record(); if (p <= (R1.best[k] || 9)) R1.tour[k] = L.map(r => r.id); R1.best[k] = Math.min(R1.best[k] || 9, p);
  const opened = p <= 3 && save.open === k + 1 && save.open < COURSES.length; if (opened) save.open++; store(); const champ = last && standings()[0].id === 0;
  $('rh').textContent = champ ? 'World champion!' : p === 1 ? 'You won' : 'You came ' + ord(p); $('rl').innerHTML = L.map((r, i) => `<li class="${r === me ? 'me' : ''}"><span>${i + 1}</span><span>${r.name}</span><span>${r.done ? clock(r.done) : 'Still riding'}</span></li>`).join('');
  $('rd').innerHTML = [['Tour points', PTS[p - 1] * (last ? 2 : 1)], ['Prize for ' + ord(p), '$' + prize], ['Earned on the way', '$' + earned], ['Stunts landed', stats.stunts], ['Best jump', '$' + stats.best], comboRow(), ['Knockouts', stats.ko], ['Crashes', stats.crash], ...timeRow(), ...(opened ? [['Unlocked', COURSES[save.open - 1].name]] : last ? [['Tour position', ord(standings().findIndex(t => !t.id) + 1)]] : [])].flatMap(carRow).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  $('hud').hidden = true; show('result'); Snd.music(false);
}
function tour() {
  show('tour'); $('th').textContent = ['World tour standings', 'Snowboard tour standings', 'Rally tour standings'][save.sport]; const T = standings(); $('tl2').innerHTML = T.map((r, i) => `<li class="${r.id ? '' : 'me'}"><span>${i + 1}</span><span>${r.name}</span><span>${r.p}</span></li>`).join('');
  $('td').innerHTML = COURSES.map((c, i) => `<dt>${i + 1}. ${c.name}</dt><dd>${record().tour[i] ? ord(record().tour[i].indexOf(0) + 1) : 'Not raced'}</dd>`).join('') + '<dt>The final counts double</dt><dd></dd>';
}
function stuntList() {
  show('stunts'); $('bHint').textContent = save.hints ? 'In-race hints: on' : 'In-race hints: off';
  $('fam').innerHTML = Object.entries(TRICKS).map(([k, F]) => `<div><h3>${sym(k[0])}${sym(k[1])}${F.family}</h3>${[['No stick', F.n], ['Up', F.u], ['Down', F.d], ['Left, right', F.s]].map(([n, T]) => `<div><i>${n}</i><span>${T.name}</span><b>$${T.pts}</b></div>`).join('')}</div>`).join('');
}
function garage() {
  show('garage'); $('bank').textContent = '$' + save.cash;
  $('ups').innerHTML = UPS.map(([k, n, s], i) => { if (save.sport) [n, s] = (save.sport === 2 ? CAR_UPS : SNOW_UPS)[i]; const l = save.up[k], c = price(l); return `<div class="up"><div><b>${n}</b><span>${s}</span><div class="pips">${[0, 1, 2, 3, 4].map(i => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div></div><button id="up-${k}" data-k="${k}" ${l > 4 || save.cash < c ? 'disabled' : ''}>${l > 4 ? 'Maxed' : '$' + c}</button></div>`; }).join('');
}
$('ups').onclick = e => { const k = e.target.dataset.k; if (!k || e.target.disabled) return; const c = price(save.up[k]); if (save.up[k] < 5 && save.cash >= c) { save.cash -= c; save.up[k]++; store(); Snd.init(); Snd.play('pick'); garage(); } };
// ---- shop: tap to try on, pay to keep ----
let trying = null, kindI = 0;
const owns = (k, i) => !i || !!save.owned[KINDS[k] + i];
function shop() {
  if (mode !== 'shop') { mode = 'shop'; kindI = 0; trying = lookOf(save.look); lineUp(); } show('shop'); $('sm').textContent = '$' + save.cash; const k = KINDS[kindI], i = trying[kindI], it = LOOKS[k][i], own = owns(kindI, i);
  $('sk').innerHTML = [save.sport === 2 ? 'Livery' : 'Jersey', 'Helmet', 'Topper', ['Bike', 'Board', 'Car'][save.sport], 'Trail'].map((n, j) => `<button id="sk${j}" data-i="${j}" aria-pressed="${j === kindI}">${n}</button>`).join('');
  const hex = c => '#' + c.toString(16).padStart(6, '0'), base = kindI === 0 ? [CAST[0][1], CASTC[0][1]] : kindI === 1 ? [CAST[0][3]] : kindI === 3 ? [kit(save.sport)[save.bike].a] : [0x8a7a68], sw = t => { const L = Array.isArray(t.c) ? t.c : t.c == null ? base : t.a == null ? [t.c] : [t.c, t.a]; return L.length > 1 ? `linear-gradient(105deg,${L.map((c, j) => hex(c) + ' ' + j / L.length * 100 + '% ' + (j + 1) / L.length * 100 + '%').join(',')})` : hex(L[0]); };
  $('goods').innerHTML = LOOKS[k].map((t, j) => { const o = owns(kindI, j), on = lookOf(save.look)[kindI] === j; return `<button id="good${j}" data-i="${j}" aria-pressed="${j === i}">${kindI === 2 ? '' : `<i style="background:${sw(t)}"></i>`}<span>${t.n}</span><small class="${o ? 'own' : ''}">${on ? 'Wearing' : o ? 'Yours' : '$' + t.p}</small></button>`; }).join('');
  const b = $('sb'); b.disabled = own || save.cash < it.p; b.textContent = own ? 'Wearing ' + it.n : save.cash < it.p ? '$' + (it.p - save.cash) + ' more to buy ' + it.n : 'Buy ' + it.n + ' for $' + it.p;
}
$('sk').onclick = e => { const b = e.target.closest('button'); if (!b) return; kindI = +b.dataset.i; trying = lookOf(save.look); lineUp(); shop(); };
$('goods').onclick = e => { const b = e.target.closest('button'); if (!b) return; trying[kindI] = +b.dataset.i; if (owns(kindI, trying[kindI])) { save.look = [...trying]; store(); } lineUp(); shop(); };
$('sb').onclick = () => { const i = trying[kindI], it = LOOKS[KINDS[kindI]][i]; if (owns(kindI, i) || save.cash < it.p) return; save.cash -= it.p; save.owned[KINDS[kindI] + i] = 1; save.look = [...trying]; store(); Snd.init(); Snd.play('trick'); shop(); };
$('bShop').onclick = shop; $('bBack7').onclick = () => { trying = null; lineUp(); menu(); };
let was = '';
function pause() { if (Net.racing) { if (mode !== 'race' && mode !== 'count' && mode !== 'wait') return; release(); show('pause'); $('hud').hidden = true; $('bRe').hidden = true; $('pt').textContent = 'The race goes on'; return; } $('bRe').hidden = after; $('pt').textContent = 'Paused'; if (mode !== 'race' && mode !== 'count') return; was = mode; mode = 'pause'; release(); show('pause'); $('hud').hidden = true; Snd.music(false); }
$('bGo').onclick = setup; $('bRide').onclick = start; $('bMenu').onclick = () => quest ? home() : menu(); $('prevB').onclick = () => turn(-1); $('nextB').onclick = () => turn(1); $('bGfx').onclick = () => { save.gfx = (save.gfx + 1) % 4; store(); pickQuality(); for (const k in chunks) dropChunk(k); stream(me.d, true); menu(); }; $('bGar').onclick = garage; $('bStu').onclick = stuntList; $('bTour').onclick = tour; $('bRiv').onclick = rivalScreen; $('bBack6').onclick = tour; $('bBack').onclick = $('bBack2').onclick = $('bBack3').onclick = menu; $('bHint').onclick = () => { save.hints = !save.hints; store(); stuntList(); }; $('bPause').onclick = pause;
$('bRes').onclick = () => { if (Net.racing) { if ($('pause').hidden) return; } else if (mode !== 'pause') return; else mode = was; show(''); $('hud').hidden = false; Snd.music(true); };
$('bRe').onclick = $('bAgain').onclick = start; const home = () => { leaveRoom(); prep(); menu(); }; $('bQuit').onclick = home; $('bNext').onclick = () => Net.room || after ? nextNet() : home();
$('bSnd').onclick = () => { save.sound = !save.sound; Snd.toggle(save.sound); store(); $('bSnd').textContent = save.sound ? 'Sound on' : 'Sound off'; };
document.addEventListener('visibilitychange', () => document.hidden && !Net.racing && pause());

// ---- friends and room screens ---------------------------------------------
const busy = (on, t) => { $('bMake').disabled = $('bJoin').disabled = on; $('fm').textContent = t || ''; };
function friends(msg) { mode = 'menu'; $('hud').hidden = true; show('friends'); $('nm').value = save.name; busy(false, msg); }
function keepName() { save.name = Net.name($('nm').value); if (save.name === 'Rider' && !/rider/i.test($('nm').value)) save.name = ''; store(); return save.name || 'Rider'; }
let tryN = 0;
async function connect(f, t) { const n = ++tryN; Snd.init(); busy(true, t); try { await f(); if (n !== tryN) return Net.leave(); keepOwn(); busy(false); lobby(); } catch (e) { if (n !== tryN) return; Net.leave(); busy(false, Net.why(e)); } }
$('bFri').onclick = () => friends(); $('bBack4').onclick = () => { tryN++; if (!Net.room) Net.leave(); keepName(); menu(); };
$('bMake').onclick = () => { const n = keepName(); connect(async () => { await Net.create(n, save.bike, save.look); Net.setPick({ course: save.course, weather: save.weather, time: save.time, sport: save.sport, mode: save.mode }); }, 'Making a room…'); };
$('bJoin').onclick = () => { const n = keepName(); connect(() => Net.join($('cde').value, n, save.bike, save.look), 'Finding the room…'); };
$('cde').oninput = () => { const v = Net.cleanCode($('cde').value); if (v !== $('cde').value) $('cde').value = v; }; $('cde').onkeydown = e => { if (e.key === 'Enter') $('bJoin').click(); };
function lobby() {
  mode = 'menu'; $('hud').hidden = true; Snd.music(false); show('lobby'); const P = Net.pick, H = Net.host, c = COURSES[P.course]; $('rc').textContent = Net.code;
  $('who').replaceChildren(...Array.from({ length: 6 }, (_, i) => { const m = Net.members[i], li = document.createElement('li'); if (m && m.id === Net.me) li.className = 'me'; if (!m) li.style.opacity = .55; for (const t of [i + 1, m ? m.name + (m.id === Net.me ? ' (you)' : '') : 'Computer rider', m ? m.busy ? 'Racing' : kit(Net.pick.sport)[m.bike].name : '']) { const s = document.createElement('span'); s.textContent = t; li.append(s); } return li; }));
  $('ls').innerHTML = SPORTS.map((n, i) => `<button id="ls${i}" data-i="${i}" aria-pressed="${i === P.sport}" ${H ? '' : 'disabled'}>${n}</button>`).join('');
  $('lb').innerHTML = kit(P.sport).map((b, i) => `<button id="lb${i}" data-i="${i}" aria-pressed="${i === save.bike}" aria-label="${b.name}" style="--a:#${b.a.toString(16).padStart(6, '0')};--b:#${b.b.toString(16).padStart(6, '0')}"></button>`).join('');
  $('lc').textContent = (P.course + 1) + '. ' + c.name; $('lp').textContent = c.place.split('.')[0]; for (const b of ['lcp', 'lcn']) $(b).hidden = !H;
  const seg = (id, L, v) => $(id).innerHTML = L.map((n, i) => `<button id="${id}${i}" data-i="${i}" aria-pressed="${i === v}" ${H ? '' : 'disabled'}>${n}</button>`).join(''); seg('lw', WEATHER.map((w, i) => i === 2 && (P.sport === 1 || c.soft === 'snow') ? 'Snowfall' : w.name), P.weather); seg('lt', TIMES.map(t => t.name), P.time);
  seg('lg', ['Race', P.sport === 2 ? 'Takedown battle' : 'Trick battle'], P.mode); $('bLgo').textContent = P.mode ? 'Start battle' : 'Start race';
  const wait = Net.members.some(m => m.busy); $('bLgo').hidden = !H; $('bLgo').disabled = wait; $('lm').textContent = H ? wait ? 'Waiting for riders to come back' : Net.members.length < 2 ? 'Send your friends the code or link' : '' : wait ? 'A race is on. You\'re in the next one' : 'Waiting for ' + (Net.members[0] ? Net.members[0].name : 'the host') + ' to start';
}
$('lb').onclick = e => { const b = e.target.closest('button'); if (!b) return; save.bike = +b.dataset.i; store(); Net.setBike(save.bike); lobby(); };
const pickMap = n => { const i = (Net.pick.course + n + COURSES.length) % COURSES.length; Net.setPick({ course: i, weather: COURSES[i].weather, time: COURSES[i].time }); }; $('lcp').onclick = () => pickMap(-1); $('lcn').onclick = () => pickMap(1);
$('lg').onclick = e => { const b = e.target.closest('button'); if (b) Net.setPick({ mode: +b.dataset.i }); };
$('ls').onclick = e => { const b = e.target.closest('button'); if (b) Net.setPick({ sport: +b.dataset.i }); };
$('lw').onclick = e => { const b = e.target.closest('button'); if (b) Net.setPick({ weather: +b.dataset.i }); }; $('lt').onclick = e => { const b = e.target.closest('button'); if (b) Net.setPick({ time: +b.dataset.i }); };
$('bLgo').onclick = () => { if (Net.host && !Net.racing) { $('bLgo').disabled = true; $('lm').textContent = 'Loading the mountain…'; Net.start(i => ({ name: CAST[i][0], bike: i - 1, human: false })); } };
$('bLx').onclick = () => { leaveRoom(); prep(); menu(); };
$('bShare').onclick = async () => { const url = Net.link(), text = 'Race me in Gravity Grudge. Room code: ' + Net.code; try { if (phone && navigator.share) await navigator.share({ title: 'Gravity Grudge', text, url }); else { await navigator.clipboard.writeText(url); $('lm').textContent = 'Link copied'; } } catch (e) { if (e.name !== 'AbortError') $('lm').textContent = 'Share this code: ' + Net.code; } };
function invited() {
  const g = /^#ghost-([01][\w-]{40,14000})$/.exec(location.hash); if (g) { history.replaceState(null, '', location.pathname + location.search); return void dare(g[1]); }
  const m = /^#join-([a-z0-9]{5})$/i.exec(location.hash); if (!m) return; history.replaceState(null, '', location.pathname + location.search); friends('Enter your name, then join.'); $('cde').value = Net.cleanCode(m[1]); }
addEventListener('hashchange', () => { if (!Net.room && mode === 'menu') invited(); });
if (!canPlay()) $('bFri').hidden = true;
function canPlay() { try { return self === top && !!window.RTCPeerConnection; } catch (e) { return false; } }

// ---- ghosts ---------------------------------------------------------------
let run = Ghost.blank(), runN = 0, ghost = null, link = '', said = [0, 0, 0];
const ghostMat = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .5, depthWrite: false, fog: false }), GMAT = [ghostMat(0x6fe6ff), ghostMat(0xffa548)], gKey = () => quest && quest.kind === 'daily' ? 'daily' + quest.n % 2 : save.sport + '-' + save.course;
function myBest() { const b = Ghost.best(gKey()); return b && (!quest || quest.kind !== 'daily' || b.n === quest.n) ? b : null; }
function record1() {               // four samples a second of your own run
  if (Net.racing || after || battle() || me.done || runN++ % 15 || run.d.length > 1390) return;
  run.d.push(me.d); run.x.push(me.x - cx(me.d)); run.h.push(me.y - base(me.d)); const i = me.trick ? TRICK_LIST.indexOf(me.trick.T) : -1;
  run.c.push((me.crash > 0 ? Ghost.CRASH : i >= 0 ? i + 1 : !me.ground ? Ghost.AIR : me.grind ? Ghost.GRIND : Ghost.GROUND) | (me.trick && me.trick.side < 0 ? 64 : 0) | (me.boost ? 128 : 0));
}
function ghostOff() { if (ghost) scene.remove(ghost.M.root); ghost = null; $('gap').hidden = true; }
function summon(g, label, kind) {
  ghostOff(); const B = kit(save.sport)[0], M = save.sport === 2 ? makeCar(0xffffff, B, 0xffffff) : (save.sport ? makeBoarder : makeRider)(0xffffff, B, 0xffffff, null); M.root.traverse(o => { if (o.isMesh) { o.material = GMAT[kind]; o.castShadow = o.receiveShadow = false; o.layers.disable(1); } }); M.root.visible = false; scene.add(M.root);
  ghost = { M, run: g.run, secs: g.info.secs, label, k: 0, on: false, r: { id: 9, x: 0, d: 0, y: 0, v: 0, yaw: 0, pitch: 0, steer: 0, ground: true, crash: 0, crashDur: 1.8, safe: 0, trick: null, punchT: 0 }, o: {} };
}
let called = 0;
async function callGhost() {
  const n = ++called; ghostOff(); if (Net.racing || battle()) return; if (quest && quest.ghost) return summon(quest.ghost, quest.ghost.info.name, 1);
  const b = save.ghost && myBest(), g = b && await Ghost.unpack(b.s); if (g && n === called && !Net.racing && (mode === 'count' || mode === 'race')) summon(g, 'Your best', 0);
}
function poseGhost(dt) {
  if (!ghost) return; const g = ghost, r = g.r, o = Ghost.at(g.run, mode === 'count' ? 0 : raceT, g.o); g.on = (mode === 'race' || mode === 'count') && !o.over; g.M.root.visible = false; if (!g.on) return;
  const pd = r.d, px = r.x, py = r.yaw, air = o.code !== Ghost.GROUND && o.code !== Ghost.GRIND || o.next !== Ghost.GROUND && o.next !== Ghost.GRIND; r.d = o.d; r.x = o.x; const y = base(o.d) + o.h; r.y = air ? o.code === Ghost.CRASH ? y : Math.max(y, surface(r.x, r.d, y)) : surface(r.x, r.d, y + .3);
  const dd = r.d - pd, dx = r.x - px; if (dt > 0 && dd > 0 && dd < 3) { r.v = Math.hypot(dd, dx) / dt; r.yaw += (Math.atan2(dx, dd) - r.yaw) * (1 - Math.exp(-dt * 12)); r.steer = cl((r.yaw - py) / dt * .8, -1, 1); }
  r.ground = o.code === Ghost.GROUND || o.code === Ghost.GRIND; r.grind = o.code === Ghost.GRIND; r.boost = o.boost; r.pitch = r.ground ? Math.atan((ground(r.x, r.d + 1) - ground(r.x, r.d - 1)) / 2) : -.1; r.crash = o.code === Ghost.CRASH ? Math.max(.05, 1.8 - o.held) : 0;
  const T = o.code > 0 && o.code < 25 && TRICK_LIST[o.code - 1]; r.trick = T ? { T, t: (o.held + .1) % T.dur, dur: T.dur, side: o.side } : null; g.M.nr = Math.abs(r.d - (poseRider.d || 0)) < 24; poser(g.M)(g.M, r, dt, time);
  const far = Math.abs(r.d - me.d); g.M.root.visible = far < 160 && far + Math.abs(r.x - me.x) > .9;
}
function ghostHud() {               // seconds ahead of or behind the ghost at this point of the trail
  const g = ghost, e = $('gap'); if (!g || mode !== 'race' || me.done || raceT < 2) { e.hidden = true; return; } const L = g.run.d; if (g.k > 0 && L[g.k - 1] > me.d) g.k = 0; while (g.k < L.length - 1 && L[g.k] < me.d) g.k++;
  const a = L[g.k - 1] || 0, s = (g.k - 1 + cl((me.d - a) / Math.max(.1, L[g.k] - a), 0, 1)) * Ghost.STEP, q = raceT - s; e.hidden = false; e.textContent = g.label + (q <= 0 ? ' \u2212' : ' +') + Math.abs(q).toFixed(1) + ' s'; e.className = q <= 0 ? 'up' : '';
}
let beat = null;                   // how this run compared with your best
function keepRun() {
  const t = me.done, b = myBest(), key = gKey(), n = quest && quest.n, mine = run, info = { sport: save.sport, course: save.course, weather: save.weather, time: save.time, twist: twist(), secs: t, name: save.name || 'A friend' }, skip = quest && quest.kind === 'ghost' && quest.twist;
  beat = { t, was: b && b.t, better: !b || t < b.t }; link = ''; $('bSend').hidden = false; $('bSend').textContent = 'Dare a friend'; $('bAgain').hidden = false; $('bAgain').textContent = 'Race again';
  Ghost.pack(mine, info).then(s => { link = location.origin + location.pathname + '#ghost-' + s; if (!skip && (!b || t < b.t)) Ghost.keep(key, t, s, n || 0); });
}
const timeRow = () => [[beat.better ? beat.was ? 'New best time' : 'Best time set' : 'Time (best ' + clock(beat.was) + ')', clock(beat.t) + (beat.better && beat.was ? ' (\u2212' + (beat.was - beat.t).toFixed(1) + ' s)' : '')]];
$('bSend').onclick = async () => {
  if (!link) return; const text = 'Beat my ' + clock(me.done) + ' on ' + C.name + [' (bike)', ' (snowboard)', ' (rally car)'][save.sport] + ' in Gravity Grudge. You race my ghost:', url = link;
  try { if (phone && navigator.share) await navigator.share({ title: 'Gravity Grudge', text, url }); else { await navigator.clipboard.writeText(text + ' ' + url); $('bSend').textContent = 'Link copied'; } } catch (e) { if (e.name !== 'AbortError') $('bSend').textContent = 'Couldn\'t share'; }
};
function begin(q) { keepOwn(); quest = q; Object.assign(save, { course: q.course, weather: q.weather, time: q.time, sport: q.sport }); prep(); setup(); }
async function dare(s) {           // opened from a friend's link
  const g = await Ghost.unpack(s); if (mode !== 'menu' || Net.room) return; if (!g) { $('load').textContent = 'That challenge link doesn\'t work. It may be cut short or from another version.'; return; } begin({ kind: 'ghost', ...g.info, ghost: g });
}
function setupExtras() {
  const b = myBest(); $('wx').hidden = $('tm').hidden = $('md').hidden = !!quest; $('bRide').textContent = battle() ? 'Start battle' : 'Start race'; $('bGh').hidden = !b || battle() || !!(quest && quest.ghost); $('bGh').textContent = save.ghost ? 'Ghost on' : 'Ghost off';
  $('cg').textContent = (quest && quest.twist ? TWISTS[quest.twist].join(': ') + '. ' : '') + (battle() ? 'Most points in 90 seconds wins.' + (battleBest() ? ' Your best: ' + points(battleBest()) : '') : b ? 'Your best: ' + clock(b.t) : ''); if (!quest) return;
  $('cn').textContent = quest.kind === 'daily' ? 'Daily: ' + C.name : 'Beat ' + quest.ghost.info.name + ': ' + clock(quest.ghost.info.secs); $('cp').textContent = C.place + '. ' + (save.weather === 2 && C.soft === 'snow' ? 'Snowfall' : WEATHER[save.weather].name) + ', ' + TIMES[save.time].name.toLowerCase();
}
$('bGh').onclick = () => { save.ghost = !save.ghost; store(); setupExtras(); };

// ---- daily challenge --------------------------------------------------------
const dayLog = () => { const n = today(), D = save.daily; if (D.n !== n) { D.n = n; D.done = [0, 0, 0]; } return D; }, streak = () => { const D = dayLog(); return D.last >= D.n - 1 ? D.streak : 0; }, STAR = on => `<svg class="star${on ? ' on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 3 7 7.5.6-5.7 5 1.8 7.4L12 18l-6.6 4 1.8-7.4-5.7-5L9 9z"/></svg>`;
function dailyButton() { const D = dayLog(); $('bDay').innerHTML = '<span>Daily challenge</span>' + D.done.map(STAR).join(''); $('bDay').setAttribute('aria-label', 'Daily challenge, ' + D.done.filter(Boolean).length + ' of 3 goals done'); }
function dailyScreen() {
  const D = dayLog(), q = daily(D.n), c = COURSES[q.course], b = Ghost.best('daily' + q.n % 2); show('daily'); $('dt').textContent = c.name + (q.sport ? ' by snowboard' : ' by bike'); $('dw').textContent = TWISTS[q.twist].join(': ') + '.';
  $('dg').innerHTML = q.goals.map((g, i) => `<li>${STAR(D.done[i])}<span>${g[0]}</span><b>${D.done[i] ? 'Done' : '$' + REWARD[i]}</b></li>`).join(''); $('ds').textContent = (streak() ? streak() + (streak() > 1 ? ' days' : ' day') + ' in a row. ' : '') + (b && b.n === q.n ? 'Your best today: ' + clock(b.t) + '. ' : '') + 'A new challenge starts at ' + new Date((D.n + 1) * 864e5).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '.';
}
$('bDay').onclick = dailyScreen; $('bBack5').onclick = menu; $('bDgo').onclick = () => begin(daily(dayLog().n));
function checkGoals() { if (!quest || !quest.goals || mode !== 'race' || me.done) return; quest.goals.forEach((g, i) => { if (!said[i] && !g[2] && g[1](stats, 6)) { said[i] = 1; pop('Goal done!', g[0]); Snd.play('trick'); } }); }
setInterval(checkGoals, 400);
function finishQuest() {
  mode = 'done'; const L = ranked(), p = L.indexOf(me) + 1, q = quest, prize = [300, 200, 140, 90, 60, 30][p - 1]; let extra = 0, rows = [];
  if (q.goals) {
    const D = save.daily, same = D.n === q.n, was = D.done.some(Boolean); q.goals.forEach((g, i) => { const ok = g[1](stats, p), now = ok && same && !D.done[i]; if (now) { D.done[i] = 1; extra += REWARD[i]; } rows.push([g[0], now ? '+$' + REWARD[i] : ok ? 'Done' : 'Missed']); });
    if (same && !was && D.done.some(Boolean)) { D.streak = D.last === D.n - 1 ? D.streak + 1 : 1; D.last = D.n; const s = 50 * Math.min(7, D.streak); extra += s; rows.push(['Day ' + D.streak + ' streak', '+$' + s]); }
    $('rh').textContent = p === 1 ? 'You won' : 'You came ' + ord(p);
  } else { const g = q.ghost.info, e = g.secs - me.done; $('rh').textContent = e > 0 ? 'You beat ' + g.name : g.name + ' still leads'; rows.push([g.name, clock(g.secs)], [e > 0 ? 'You were faster by' : 'You were slower by', Math.abs(e).toFixed(1) + ' s']); }
  save.cash += earned + prize + extra; save.races++; store();
  $('rl').innerHTML = L.map((r, i) => `<li class="${r === me ? 'me' : ''}"><span>${i + 1}</span><span>${r.name}</span><span>${r.done ? clock(r.done) : 'Still riding'}</span></li>`).join('');
  $('rd').innerHTML = [...rows, ...timeRow(), ['Prize for ' + ord(p), '$' + prize], ['Earned on the way', '$' + earned], ['Stunts landed', stats.stunts], comboRow(), ['Crashes', stats.crash]].flatMap(carRow).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); $('hud').hidden = true; show('result'); Snd.music(false);
}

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
  if (C.car) { if (b === 'S') honk(); return; }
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
  if (e.code === 'Escape' || e.code === 'KeyP') return !$('pause').hidden ? $('bRes').click() : pause();
  if (mode !== 'race' && mode !== 'count') return; if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (!e.repeat) { held.add(e.code); keys(); }
});
addEventListener('keyup', e => { if (held.delete(e.code)) keys(); });
function keys() { const h = (...a) => a.some(k => held.has(k)) ? 1 : 0; src.key.x = h('ArrowRight', 'KeyD') - h('ArrowLeft', 'KeyA'); src.key.y = h('ArrowUp', 'KeyW') - h('ArrowDown', 'KeyS'); src.key.b = new Set([...held].map(k => KEYS[k]).filter(Boolean)); merge3(); }
let padStart = false, padOK = true;
function gamepad() {        // a real controller, where the browser allows it
  if (!padOK) return; let g; try { g = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean); } catch (e) { padOK = false; return; } if (!g) return;
  const B = i => g.buttons[i] && g.buttons[i].pressed, ax = i => Math.abs(g.axes[i] || 0) > .16 ? g.axes[i] : 0, q = src.pad; q.x = ax(0) || (B(15) ? 1 : 0) - (B(14) ? 1 : 0); q.y = -ax(1) || (B(12) ? 1 : 0) - (B(13) ? 1 : 0);
  q.b = new Set([[0, 'X'], [1, 'C'], [2, 'S'], [3, 'T'], [7, 'T'], [6, 'C']].filter(([i]) => B(i)).map(a => a[1])); const st = B(9); if (st && !padStart) !$('pause').hidden ? $('bRes').click() : pause(); padStart = st; if (mode === 'race' || mode === 'count') merge3();
}

// ---- main loop ----------------------------------------------------------
let last = 0, slowF = 0, frames = 0;
function tick(real) {
  gamepad();
  if (mode === 'pause') return;
  if (mode === 'race' || mode === 'done') warpTick(real); else if (warpK && mode !== 'pause') { warpK = 0; endWarp(); sun.intensity = sunI; sun.color.copy(sunC); $('warp').hidden = true; } const wr = worldRate();
  let dt = real; if (slow > 0) { slow -= real; if (!calm) dt *= .35; }
  if (mode === 'count') {
    const b = Math.ceil(count); count -= real; const a = Math.ceil(count); time += real;
    if (count <= 0) { mode = 'race'; pop('Go!'); Snd.play('go'); riders.forEach(r => r.v = 8); } else if (a !== b && a <= 3) { pop(String(a)); Snd.play('beep'); }
  } else if (mode === 'race' || Net.racing && mode === 'done') { acc += dt; while (acc >= DT && (mode === 'race' || mode === 'done')) { step(DT); acc -= DT; } Snd.ride(me.v, me.ground && me.crash <= 0); if (C.car) Snd.engine(mode === 'race' && me.crash <= 0, me.v, me.boost ? 1 : me.brake ? 0 : .5); }
  else time += real; U.uTime.value = time;
  poseRider.d = me.d; for (const r of riders) { poser(r.M)(r.M, r, mode === 'done' && !Net.racing ? 0 : dt * (r.net ? 1 : rate(r)), time); r.M.man.visible = mode !== 'setup'; if (mode === 'shop') r.M.root.visible = r === me; if (mode === 'setup') { r.M.root.visible = r === me; if (r.M.board) { r.M.bike.position.set(0, -.08, 0); r.M.bike.rotation.set(1.5, 0, .12); } } }
  trails(dt); poseGhost(dt); for (const g of goats) { const w = wid(g.d) + 1.5; if (mode !== 'race') { g.x = cx(g.d) + Math.sin(worldT * .55 + g.ph) * w; g.y = ground(g.x, g.d); } if (g.kind === 'boulder') { g.m.position.set(g.x, g.y + .9, -g.d); g.m.rotation.z = -g.x * .8; continue; } g.m.position.set(g.x, g.y + Math.abs(Math.sin(time * 7)) * .12, -g.d); g.m.rotation.y = Math.cos(worldT * .55 + g.ph) > 0 ? -1.57 : 1.57; }
  for (const p of R.picks) { if (p.d < me.d - 8) continue; if (p.d > me.d + 110) break; if (p.on) setPick(picksIM[p.kind], p, time * 2.6 + p.d); }
  stream(me.d); camera(dt || real); Fx.update(dt * wr, cam, ground); if (!$('hud').hidden) hud(real); tags(); if (mode === 'done' && Net.racing && (listT -= real) < 0) { listT = .5; netList(); }
}
const pn = V(0, 1, 0), pp = V(); let lastMode = '';
function render() {       // the reflection plane follows the slope of the trail just ahead
  const d = me.d + (mode === 'race' ? 9 : 0), c = cx(d), h = ground(c, d); pn.set((ground(c - 4, d) - ground(c + 4, d)) / 8, 1, -(ground(c, d - 5) - ground(c, d + 5)) / 10).normalize(); pp.set(c, h, -d);
  ren.info.reset(); Post.draw(scene, cam, { warp: warpK, ring, normal: pn, point: pp, time, cut: fresh || mode !== lastMode, blur: mode === 'race' && !calm ? sm(12, 30, me.v) * .75 : 0 }); fresh = false; lastMode = mode;
}
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; tick(Math.min(raw, Net.racing ? .12 : .05)); render();
  // step quality down on slow phones
  if (mode === 'race' && raw < .2) { frames++; if (raw > .026) slowF++; if (frames > 150) { if (slowF > 75 && !save.gfx) { if (lvl) lvl--; else if (squeeze > .7) squeeze -= .15; quality(); } frames = slowF = 0; } }
}
Snd.toggle(save.sound); if (save.course >= save.open) save.course = 0;
setTimeout(() => { prep(); menu(); invited(); requestAnimationFrame(t => { last = t; frame(t); }); }, 30);
// test hook: run a race without waiting for real time
window.GG = { sim(sec, dt = DT) { for (let i = Math.round(sec / dt); i > 0; i--) tick(dt); }, get s() { return { mode, raceT, me, riders, stats, earned, C, R }; }, auto(v) { demo = v; }, run(sec) { for (let i = 0; i < sec * 60; i++) tick(DT); render(); }, render, relight, Post, scene, cam, setLevel(i) { lvl = i; quality(); }, stunt(T, s = 1) { stunt(me, T, s); }, airLeft, standings, inp, save, ren, startWarp, get fun() { return { warpT, lagT, warpK, ghost, quest, run, link, worldT }; }, battle, record, CHAIN, get cb() { return cb; }, combo, shop, who, grudge, talk, get avenge() { return avenge; }, setQuest(q) { quest = q; } };
}
