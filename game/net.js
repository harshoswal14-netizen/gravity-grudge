// Racing with friends. Phones connect straight to each other (WebRTC, through PeerJS); there is no game server.
// The player who makes the room is the host: everyone connects to the host, who passes messages on and runs the
// computer riders. Each phone works out its own rider and sends the result, so controls never wait for the network.
// Everything that arrives came from someone else's device, so every value is checked before it is used.
const Net = (() => {
  const LIB = 'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.5/peerjs.min.js', SRI = 'sha512-XEKeWX+mI3Ov+tg2evDlVQFzVOIp4T8J3cNcCEPaEUGpxJV3eZaN8rHuvnFPvQpGJBHPmrozJDMpm2xcDvtmyQ==';
  // These only help phones find a direct route. There is no relay, so two phones on strict mobile networks may not connect.
  const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
  const VERSION = 4, MAX = 6, SIGNS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', QUIET = 12000;
  const num = (v, a, b) => typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : a, int = (v, a, b) => Math.round(num(v, a, b));
  const name = v => String(v == null ? '' : v).replace(/[^\p{L}\p{M}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12) || 'Rider';
  const cleanCode = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const N = { room: false, host: false, racing: false, code: '', slot: 0, members: [], pick: { course: 0, weather: 0, time: 0, sport: 0, mode: 0 }, roster: [], on: {}, name, cleanCode, num, int };
  let peer = null, up = null, beat = 0, seq = 0, myName = '', myBike = 0, myLook = [], goT = 0, uid = 0, waiting = null;      // up = a guest's line to the host

  const load = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = LIB; s.integrity = SRI; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => { s.remove(); no(Error('offline')); }; document.head.append(s); });
  const say = (m, msg) => { if (m.c && m.c.open) try { m.c.send(msg); } catch (e) {} };
  const all = (msg, but) => { for (const m of N.members) if (m.c && m !== but) say(m, msg); };
  const lobby = () => { const L = N.members.map(m => ({ id: m.id, name: m.name, bike: m.bike, busy: !!m.busy })), msg = { k: 'lobby', n: ++seq, L, pick: N.pick }; for (const m of N.members) say(m, { ...msg, you: m.id }); N.on.lobby(); };
  function shut() { clearInterval(beat); clearTimeout(goT); const p = peer; peer = up = null; N.room = N.host = N.racing = false; N.members = []; N.roster = []; if (p) setTimeout(() => { try { p.destroy(); } catch (e) {} }, 150); }
  const why = e => e && e.message === 'offline' || e && /network|server|socket/.test(e.type || '') ? 'Can\'t reach the matchmaking service. Check your internet connection.' : e && e.type === 'peer-unavailable' ? 'No room with that code. Check it, or ask your friend to make a new one.' : e && e.type === 'browser-incompatible' ? 'This browser can\'t connect to friends. Try Chrome or Safari.' : e && e.say || 'Couldn\'t connect. Try again, or put both phones on the same Wi-Fi.';
  function open(id) { return new Promise((ok, no) => { const o = { debug: 0, config: { iceServers: ICE } }, p = id ? new Peer(id, o) : new Peer(o); peer = p; const t = setTimeout(() => no(Error('offline')), 15000); p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', e => { clearTimeout(t); no(e); if (waiting) waiting(e); }); p.on('disconnected', () => { if (peer === p && N.room) setTimeout(() => { try { peer === p && !p.destroyed && p.disconnected && p.reconnect(); } catch (e) {} }, 2000); }); }); }

  // ---- host ---------------------------------------------------------------
  async function create(nm, bike, look) {
    shut(); myName = name(nm); myBike = bike; myLook = lookOf(look); await load();
    for (let k = 0; ; k++) {
      const a = crypto.getRandomValues(new Uint8Array(5)), code = [...a].map(v => SIGNS[v % SIGNS.length]).join('');
      try { await open('gravity-grudge-' + code); N.code = code; break; } catch (e) { const p = peer; peer = null; try { p && p.destroy(); } catch (_) {} if (e.type !== 'unavailable-id' || k > 3) throw e; }
    }
    uid = 1; N.room = N.host = true; N.members = [{ id: 0, name: myName, bike, lk: myLook }]; N.me = 0; peer.on('connection', greet); beat = setInterval(hostBeat, 1500); lobby();
  }
  function greet(c) {
    let m = null; const t = setTimeout(() => m || c.close(), 10000);
    c.on('data', d => {
      if (!d || typeof d !== 'object') return;
      if (!m) {
        if (d.k !== 'hi') return; clearTimeout(t); const no = d.v !== VERSION ? 'You and your friend have different versions. Close the game on both phones, open it again, then retry.' : N.members.length >= MAX ? 'That room is full.' : !N.room ? 'That room has closed.' : '';
        if (no) { try { c.send({ k: 'no', say: no }); } catch (e) {} return void setTimeout(() => c.close(), 500); }
        m = { id: uid++, name: name(d.name), bike: int(d.bike, 0, 4), lk: lookOf(d.lk), c, seen: Date.now(), slot: -1 }; N.members.push(m); return lobby();
      }
      if (!N.members.includes(m)) return; m.seen = Date.now();
      if (d.k === 'bike') { m.bike = int(d.bike, 0, 4); lobby(); }
      else if (d.k === 'ready') { m.ready = true; allReady(); }
      else if (d.k === 'back') { m.busy = false; lobby(); }
      else if (d.k === 'bye') drop(m);
      else if (N.racing && m.slot >= 0) {
        if (d.k === 's' && Array.isArray(d.r) && Array.isArray(d.r[0]) && d.r[0][0] === m.slot) { const msg = { k: 's', n: int(d.n, 0, 1e9), r: [d.r[0]] }; N.on.state(msg.r[0], msg.n); msg.n = ++seq; all(msg, m); }
        else if (d.k === 'hurt' && d.by === m.slot || d.k === 'ko' && d.by === m.slot) route(d, m);
        else if (d.k === 'warp' && d.by === m.slot) { if (Date.now() - (m.warpAt || 0) < 4800) return; m.warpAt = Date.now(); const msg = { k: 'warp', by: m.slot }; N.on.event(msg); all(msg, m); }
        else if (d.k === 'toss' && d.by === m.slot) { const msg = { k: 'toss', by: m.slot, tg: int(d.tg, -1, MAX - 1) }; N.on.event(msg); all(msg, m); }
      }
    });
    c.on('close', () => m && drop(m)); c.on('error', () => m && drop(m));
  }
  // a hit is settled by the phone that owns the rider who was hit
  function route(d) { const to = int(d.to, 0, MAX - 1), msg = { k: d.k, to, by: int(d.by, 0, MAX - 1), dmg: num(d.dmg, 0, 120), dir: num(d.dir, -1, 1) }, o = N.members.find(m => m.c && m.slot === to); if (o) say(o, msg); else N.on.event(msg); }
  function drop(m) { const i = N.members.indexOf(m); if (i < 0) return; N.members.splice(i, 1); try { m.c.close(); } catch (e) {} if (N.racing && m.slot >= 0) { N.on.dropped(m.slot); all({ k: 'gone', slot: m.slot }); allReady(); } lobby(); }
  function hostBeat() { all({ k: 'ping' }); for (const m of [...N.members]) if (m.c && Date.now() - m.seen > QUIET) drop(m); }
  function start(cast) {          // cast(slot) gives the computer rider for an empty place
    N.members.forEach((m, i) => { m.slot = i; m.ready = !m.c; m.busy = true; }); N.roster = Array.from({ length: MAX }, (_, i) => N.members[i] ? { name: N.members[i].name, bike: N.members[i].bike, lk: N.members[i].lk, human: true } : cast(i));
    N.slot = 0; N.racing = true; N.ready0 = false; for (const m of N.members) say(m, { k: 'start', pick: N.pick, roster: N.roster, slot: m.slot }); lobby(); goT = setTimeout(go, 20000); setTimeout(() => { if (!N.racing) return; N.on.start(); N.ready0 = true; allReady(); }, 60);
  }
  function allReady() { if (N.host && N.racing && !N.went && N.ready0 && N.members.every(m => m.ready || m.slot < 0)) go(); }
  function go() { clearTimeout(goT); if (N.went || !N.racing) return; N.went = true; all({ k: 'go' }); N.on.go(); }
  function end() { if (!N.host) return; N.racing = N.went = false; clearTimeout(goT); for (const m of N.members) { m.slot = -1; m.busy = false; } all({ k: 'end' }); lobby(); }

  // ---- guest --------------------------------------------------------------
  async function join(code, nm, bike, look) {
    shut(); code = cleanCode(code); if (code.length < 5) throw { say: 'A room code has 5 letters or numbers.' }; myName = name(nm); await load(); await open();
    const c = peer.connect('gravity-grudge-' + code, { serialization: 'json', reliable: false }); up = { c, seen: Date.now() };
    await new Promise((ok, no) => {
      const t = setTimeout(() => no({ say: 'Your friend\'s phone didn\'t answer. Some mobile networks block this: try the same Wi-Fi, or let someone else make the room.' }), 20000), fail = e => { clearTimeout(t); waiting = null; no(e); }; waiting = fail;
      c.on('open', () => c.send({ k: 'hi', v: VERSION, name: myName, bike: int(bike, 0, 4), lk: lookOf(look) }));
      c.on('data', d => { if (!d || typeof d !== 'object') return; if (d.k === 'no') return fail({ say: String(d.say).slice(0, 160) }); if (!N.room) { if (d.k !== 'lobby') return; clearTimeout(t); waiting = null; N.room = true; N.host = false; N.code = code; lastLobby = 0; ok(); } if (up && up.c === c) heard(d); });
      c.on('close', () => { fail({ say: 'The room closed.' }); if (up && up.c === c && N.room) lost(); }); c.on('error', fail);
    });
    beat = setInterval(() => { say(up, { k: 'ping' }); if (Date.now() - up.seen > QUIET) lost(); }, 1500);
  }
  let lastLobby = 0; const pickOf = p => ({ course: int(p && p.course, 0, COURSES.length - 1), weather: int(p && p.weather, 0, 2), time: int(p && p.time, 0, 3), sport: int(p && p.sport, 0, 1), mode: int(p && p.mode, 0, 1) });
  function heard(d) {
    up.seen = Date.now();
    if (d.k === 'lobby') { if (!(d.n > lastLobby) || !Array.isArray(d.L)) return; lastLobby = d.n; N.members = d.L.slice(0, MAX).map(m => ({ id: int(m && m.id, 0, 1e6), name: name(m && m.name), bike: int(m && m.bike, 0, 4), busy: !!(m && m.busy) })); N.me = int(d.you, 0, 1e6); N.pick = pickOf(d.pick); N.on.lobby(); }
    else if (d.k === 'start' && Array.isArray(d.roster) && d.slot >= 0) { N.pick = pickOf(d.pick); N.roster = Array.from({ length: MAX }, (_, i) => { const q = d.roster[i] || {}; return { name: name(q.name), bike: int(q.bike, 0, 4), lk: lookOf(q.lk), human: !!q.human }; }); N.slot = int(d.slot, 0, MAX - 1); N.racing = true; N.on.start(); say(up, { k: 'ready' }); }
    else if (d.k === 'end') { const r = N.racing; N.racing = false; if (r) N.on.ended(); }
    else if (!N.racing) return;
    else if (d.k === 'go') N.on.go();
    else if (d.k === 'gone') N.on.dropped(int(d.slot, 0, MAX - 1));
    else if (d.k === 's' && Array.isArray(d.r)) { for (const a of d.r.slice(0, MAX)) if (Array.isArray(a) && a[0] !== N.slot) N.on.state(a, int(d.n, 0, 1e9)); }
    else if (d.k === 'hurt' || d.k === 'ko') { if (d.to === N.slot) N.on.event({ k: d.k, to: N.slot, by: int(d.by, 0, MAX - 1), dmg: num(d.dmg, 0, 120), dir: num(d.dir, -1, 1) }); }
    else if (d.k === 'warp') N.on.event({ k: 'warp', by: int(d.by, 0, MAX - 1) });
    else if (d.k === 'toss') N.on.event({ k: 'toss', by: int(d.by, 0, MAX - 1), tg: int(d.tg, -1, MAX - 1) });
  }
  function lost() { if (!N.room) return; const r = N.racing; shut(); N.on.lost(r); }

  return Object.assign(N, {
    create, join, end, why,
    start(cast) { N.went = false; start(cast); },
    leave() { if (up) say(up, { k: 'bye' }); shut(); },
    setBike(b) { myBike = b; if (N.host) { N.members[0].bike = b; lobby(); } else if (up) say(up, { k: 'bike', bike: b }); },
    setPick(p) { if (N.host) { N.pick = pickOf({ ...N.pick, ...p }); lobby(); } },
    back() { if (N.host) return; N.racing = false; say(up, { k: 'back' }); },
    states(r) { const msg = { k: 's', n: ++seq, r }; if (N.host) all(msg); else if (up) say(up, msg); },
    event(d) { if (N.host) { if (d.k === 'toss' || d.k === 'warp') all(d); else route(d); } else if (up) say(up, d); },
    link() { return location.origin + location.pathname + '#join-' + N.code; }
  });
})();
addEventListener('pagehide', () => Net.room && Net.leave());
