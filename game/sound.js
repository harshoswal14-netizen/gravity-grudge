// All sound is synthesised: no audio files.
const Snd = (() => {
  let ac, out, noise, wind, windF, dirt, rainG, wetK = 0, on = true, playing = false, next = 0, step = 0, drag = 1;
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createDynamicsCompressor(); const g = init.g = ac.createGain(); g.gain.value = on ? .7 : 0; out.connect(g); g.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const a = noise.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
      const loop = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const v = ac.createGain(); v.gain.value = 0; s.connect(b); b.connect(v); v.connect(out); s.start(); return [v, b]; };
      [wind, windF] = loop('bandpass', 500, .7); [dirt] = loop('lowpass', 190, 1); [rainG] = loop('highpass', 2600, .4); rainG.gain.value = wetK * .045;
      setInterval(tick, 90);
    } catch (e) { ac = null; }
  }
  function hiss(t, dur, vol, type, f) { const s = ac.createBufferSource(); s.buffer = noise; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; const v = ac.createGain(); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(b); b.connect(v); v.connect(out); s.start(t, Math.random()); s.stop(t + dur); }
  function tone(t, f1, f2, dur, vol, type = 'triangle') { const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v); v.connect(out); o.start(t); o.stop(t + dur); }
  const BASS = [0, 0, 12, 0, 0, 10, 0, 7, 0, 0, 12, 0, 3, 3, 5, 7], ROOT = [41.2, 41.2, 49, 36.7], LEAD = [0, -1, 3, -1, 5, 3, -1, 0, -1, 0, 7, -1, 5, -1, 3, -1];
  function tick() {
    if (!playing || !on || ac.state !== 'running') return;
    if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .25) {
      const s = step % 16, bar = Math.floor(step / 16), r = ROOT[bar % 4] / drag ** .4;
      if (s % 8 === 0 || s === 6) tone(next, 130, 42, .16, .5, 'sine');
      if (s % 8 === 4) hiss(next, .14, .22, 'highpass', 1500);
      if (s % 2 === 0) hiss(next, .04, .07, 'highpass', 7000);
      tone(next, r * 2 ** (BASS[s] / 12), r * 2 ** (BASS[s] / 12) * .99, .13, .13, 'sawtooth');
      if (bar % 8 > 3 && LEAD[s] >= 0) { const f = r * 8 * 2 ** (LEAD[s] / 12); tone(next, f, f, .12, .035, 'square'); }
      next += 60 / 152 / 4 * drag; step++;
    }
  }
  const fx = {
    coin: t => { tone(t, 990, 990, .06, .12, 'square'); tone(t + .06, 1480, 1480, .14, .12, 'square'); },
    pick: t => { tone(t, 420, 940, .18, .2); }, hop: t => tone(t, 190, 380, .14, .16),
    land: t => { hiss(t, .18, .35, 'lowpass', 420); tone(t, 95, 45, .14, .4, 'sine'); },
    hit: t => { hiss(t, .1, .5, 'lowpass', 1400); tone(t, 190, 55, .13, .5); }, swing: t => hiss(t, .12, .14, 'bandpass', 1300),
    crash: t => { hiss(t, .5, .6, 'lowpass', 900); tone(t, 150, 32, .4, .5, 'sawtooth'); for (let i = 0; i < 4; i++) tone(t + .09 * i, 700 + 210 * i, 380, .1, .08, 'square'); },
    trick: t => [523, 659, 784, 1046].forEach((f, i) => tone(t + i * .06, f, f, .15, .12, 'square')),
    grind: t => { hiss(t, .13, .16, 'bandpass', 3400); tone(t, 880, 840, .1, .025, 'sawtooth'); },
    warp: t => { tone(t, 1400, 90, .7, .3, 'sine'); tone(t, 2100, 260, .5, .1, 'triangle'); hiss(t, .8, .2, 'bandpass', 2400); }, unwarp: t => { tone(t, 110, 1100, .4, .22, 'sine'); hiss(t, .3, .12, 'highpass', 2500); },
    slam: t => { hiss(t, .22, .6, 'lowpass', 2200); tone(t, 130, 40, .2, .6, 'square'); tone(t + .02, 900, 300, .09, .12, 'sawtooth'); }, horn: t => { tone(t, 392, 392, .3, .12, 'sawtooth'); tone(t, 494, 494, .3, .12, 'sawtooth'); },
    beep: t => tone(t, 440, 440, .16, .25, 'square'), go: t => tone(t, 880, 880, .45, .25, 'square'), boost: t => { hiss(t, .5, .25, 'bandpass', 900); tone(t, 150, 420, .4, .14, 'sawtooth'); }
  };
  return {
    init, play(n) { if (ac && on && ac.state === 'running') fx[n](ac.currentTime); },
    voice(p) { if (!ac || !on || ac.state !== 'running') return; const n = 3 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const f = p * (.88 + Math.random() * .34); tone(ac.currentTime + i * .085, f, f * (i === n - 1 ? .8 : 1.06), .075, .09, 'square'); } },      // a mumble, not words
    combo(n) { if (!ac || !on || ac.state !== 'running') return; const t = ac.currentTime, f = 440 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][Math.min(9, n - 1)] / 12); tone(t, f, f, .1, .09, 'square'); tone(t + .05, f * 1.5, f * 1.5, .1, .06, 'square'); },
    // engine: two saws through a low-pass; the pitch climbs through five gears
    engine(on1, v, load) {
      if (!ac) return; const E = this.e; if (!on1) { if (E) E.g.gain.setTargetAtTime(0, ac.currentTime, .08); return; }
      let e = E; if (!e) { const f = ac.createBiquadFilter(), g = ac.createGain(), mk = d => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.detune.value = d; o.connect(f); o.start(); return o; }; f.type = 'lowpass'; f.Q.value = 2; g.gain.value = 0; f.connect(g); g.connect(out); e = this.e = { f, g, a: mk(-9), b: mk(11), gear: 0 }; }
      const top = [11, 19, 28, 38, 99]; while (e.gear < 4 && v > top[e.gear]) e.gear++; while (e.gear && v < top[e.gear - 1] - 2.5) e.gear--; const lo = e.gear ? top[e.gear - 1] - 3 : 0, k = cl((v - lo) / ((e.gear > 3 ? 56 : top[e.gear]) - lo), 0, 1), hz = (48 + 72 * k + e.gear * 4) / drag ** .5, t = ac.currentTime;
      e.a.frequency.setTargetAtTime(hz, t, .05); e.b.frequency.setTargetAtTime(hz * 1.5, t, .05); e.f.frequency.setTargetAtTime(320 + 900 * k + load * 1100, t, .06); e.g.gain.setTargetAtTime(.05 + .05 * load, t, .07);
    },
    music(v) { playing = v; step = 0; if (!v) { this.ride(0, false); this.engine(false); } },
    ride(v, g) { if (!ac) return; const t = ac.currentTime; wind.gain.setTargetAtTime(cl(v / 40, 0, 1) ** 2 * .3, t, .1); windF.frequency.setTargetAtTime(300 + v * 26, t, .1); dirt.gain.setTargetAtTime(g ? cl(v / 30, 0, 1) * .4 : 0, t, .04); },
    warp(v) { drag = v ? 2.2 : 1; },
    rain(k) { wetK = k; if (ac) rainG.gain.setTargetAtTime(k * .045, ac.currentTime, .3); },
    toggle(v) { on = v; if (ac) init.g.gain.value = on ? .7 : 0; }
  };
})();
