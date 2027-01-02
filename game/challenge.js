// Ghosts and the daily challenge: the parts that need no graphics. game.js draws and scores them.
// A ghost is a run sampled four times a second. It is packed small enough to travel inside a link, so no server is needed.
// Links come from other people, so everything unpacked here is checked before use.
const Ghost = (() => {
  const FORMAT = 1, STEP = .25, UNIT = [.05, .05, .02];        // raise FORMAT whenever the tracks change shape
  const GROUND = 0, AIR = 30, GRIND = 31, CRASH = 32;          // codes 1 to 24 are stunts; +64 = to the left, +128 = boosting
  const b64 = a => { let s = ''; for (let i = 0; i < a.length; i += 4096) s += String.fromCharCode(...a.subarray(i, i + 4096)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const pass = async (a, S, kind) => new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new S(kind))).arrayBuffer());
  const blank = () => ({ d: [], x: [], h: [], c: [] });
  // info: sport, course, weather, time, twist, secs, name
  async function pack(run, info) {
    const n = run.d.length, nm = new TextEncoder().encode(info.name.slice(0, 12)).slice(0, 48), ms = Math.round(info.secs * 1000), a = [FORMAT, info.sport & 1 | info.twist << 1 | (info.sport >> 1) << 4, info.course | info.weather << 3 | info.time << 5, ms >> 16 & 255, ms >> 8 & 255, ms & 255, nm.length, ...nm, n >> 8, n & 255];
    [run.d, run.x, run.h].forEach((L, k) => { let was = 0; const hi = [], lo = []; for (const v of L) { const q = Math.round(v / UNIT[k]), e = cl(q - was, -32000, 32000), z = e < 0 ? -2 * e - 1 : 2 * e; was += e; hi.push(z >> 8 & 255); lo.push(z & 255); } a.push(...hi, ...lo); });
    a.push(...run.c); const raw = Uint8Array.from(a);
    try { return '1' + b64(await pass(raw, CompressionStream, 'deflate-raw')); } catch (e) { return '0' + b64(raw); }       // older browsers send it unpacked
  }
  async function unpack(s) {
    try {
      if (typeof s !== 'string' || s.length > 14000 || !/^[01][\w-]+$/.test(s)) return null; let a = un64(s.slice(1)); if (s[0] === '1') a = await pass(a, DecompressionStream, 'deflate-raw');
      const nl = a[6], o = 7 + nl; if (a[0] !== FORMAT || nl > 48) return null; const n = a[o] << 8 | a[o + 1]; if (n < 20 || n > 1400 || a.length !== o + 2 + n * 7) return null;
      const info = { sport: a[1] & 1 | (a[1] >> 4 & 1) << 1, twist: a[1] >> 1 & 7, course: a[2] & 7, weather: a[2] >> 3 & 3, time: a[2] >> 5, secs: (a[3] << 16 | a[4] << 8 | a[5]) / 1000, name: Net.name(new TextDecoder().decode(a.subarray(7, o))) }, run = blank(); let p = o + 2;
      if (info.sport > 2 || info.twist >= TWISTS.length || info.weather > 2 || info.time > 3 || info.secs < 10 || Math.abs(info.secs - n * STEP) > 4) return null;
      ['d', 'x', 'h'].forEach((k, i) => { let was = 0; for (let j = 0; j < n; j++) { const z = a[p + j] << 8 | a[p + n + j]; was += z & 1 ? -(z + 1) / 2 : z / 2; run[k].push(was * UNIT[i]); } p += 2 * n; });
      for (let j = 0; j < n; j++) run.c.push(a[p + j]); if (run.d.some(v => v < -40 || v > (info.sport === 2 ? 9000 : 4200)) || run.x.some(v => Math.abs(v) > 200) || run.h.some(v => Math.abs(v) > 300)) return null;
      return { info, run };
    } catch (e) { return null; }
  }
  const curve = (L, i, f) => { const b = L[i], c = L[Math.min(i + 1, L.length - 1)], a = L[Math.max(0, i - 1)], e = L[Math.min(i + 2, L.length - 1)]; return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - e + f * (3 * (b - c) + e - a))); };
  function at(run, t, o) {          // where the ghost was at time t
    const n = run.d.length, q = cl(t / STEP, 0, n - 1.001), i = Math.floor(q), f = q - i, jump = k => Math.abs(run.d[k + 1] - run.d[k]) > (C.car ? 24 : 16) || run.d[k + 1] < run.d[k] - 2 || Math.abs(run.x[k + 1] - run.x[k]) > 9;
    const cut = i > 0 && jump(i - 1) || jump(i) || i + 2 < n && jump(i + 1), g = L => cut ? jump(i) ? L[i] : mix(L[i], L[i + 1], f) : curve(L, i, f); o.d = g(run.d); o.x = cx(o.d) + g(run.x); o.h = g(run.h); const c = run.c[i], k = c & 63; let j = i; while (j > 0 && (run.c[j - 1] & 63) === k) j--;
    o.code = k; o.next = run.c[i + 1] & 63; o.side = c & 64 ? -1 : 1; o.boost = !!(c & 128); o.held = (q - j) * STEP; o.over = t > (n - 1) * STEP; return o;
  }
  // the best run on each map, kept on this device
  const KEY = 'gravity-grudge-ghosts-v1'; let box = {}; try { box = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  return { STEP, GROUND, AIR, GRIND, CRASH, blank, pack, unpack, at, best: k => box[k] || null, keep(k, secs, s, n) { box[k] = { t: secs, s, n }; try { localStorage.setItem(KEY, JSON.stringify(box)); } catch (e) {} } };
})();

// ---- daily challenge -------------------------------------------------------
const TWISTS = [null, ['Low gravity', 'Jumps last much longer'], ['Endless boost', 'Your green bar never runs out'], ['Crystal rush', 'Time crystals all over the mountain'], ['Glass riders', 'One good hit knocks anyone down']];
const REWARD = [150, 250, 400], today = () => Math.floor(Date.now() / 864e5);        // the same day, and so the same challenge, for everyone
// goal: [text, reached yet?, only settled at the finish?]. s = race stats, p = finishing place
function daily(n) {
  const r = rng(n * 7919 + 13), pick = L => L[Math.floor(r() * L.length)]; for (let i = 0; i < 3; i++) r(); const sport = r() < .5 ? 0 : 1, course = Math.floor(r() * 8), twist = 1 + Math.floor(r() * (TWISTS.length - 1));
  const easy = [['Finish in the top 4', (s, p) => p <= 4, 1], ['Pick up 12 coins', s => s.coins >= 12], ['Land 5 stunts', s => s.stunts >= 5]], mid = [['Land 3 flips', s => s.flips >= 3], ['Land 3 spins', s => s.spins >= 3], ...(sport ? [['Land 3 grabs', s => s.grabs >= 3], ['Grind a rail', s => s.rails >= 1]] : [['Crash no more than twice', s => s.crash <= 2, 1]])];
  const hard = [['Win the race', (s, p) => p === 1, 1], ['Land one jump worth $300', s => s.best >= 300], ['Knock out 2 rivals', s => s.ko >= 2], ['Finish without crashing', s => s.crash === 0, 1]];
  return { kind: 'daily', n, sport, course, twist, weather: Math.floor(r() * 3), time: Math.floor(r() * 4), goals: [pick(easy), pick(mid), pick(hard)] };
}
