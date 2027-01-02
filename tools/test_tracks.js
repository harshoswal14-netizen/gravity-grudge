// Races every map to the finish with a computer at the controls. Usage: node tools/test_tracks.js bike | board [first map] [last map]
const { spawn, execSync } = require('child_process'), fs = require('fs'), os = require('os'), p = require('path');
const SPORT = process.argv[2] === 'bike' ? 0 : 1, PORT = String(8130 + SPORT), DBG = String(9340 + SPORT), exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
const dir = fs.mkdtempSync(p.join(os.tmpdir(), 'gg-app-')), wait = ms => new Promise(r => setTimeout(r, ms)), root = p.join(dir, 'site');
fs.cpSync(p.join(__dirname, '..', 'game'), p.join(root, 'game'), { recursive: true }); fs.cpSync(p.join(__dirname, 'serve.js'), p.join(root, 'tools', 'serve.js'));      // small textures, same rules
require('./libs.js')(p.join(root, 'game')); const shrink = (f, r) => { const q = p.join(root, 'game', f); fs.writeFileSync(q, r(fs.readFileSync(q, 'utf8'))); }; shrink('look.js', t => t.replace(/surfaceTex\((256|512),/g, 'surfaceTex(32,').replace('CubeRenderTarget(512', 'CubeRenderTarget(64')); shrink('world.js', t => t.replace(/tufts: \d+/g, 'tufts: 5'));
const srv = spawn(process.execPath, [p.join(root, 'tools', 'serve.js'), PORT]), br = spawn(exe, ['--headless=new', '--remote-debugging-port=' + DBG, '--user-data-dir=' + dir, '--no-first-run', '--window-size=844,390', 'about:blank']);
const end = c => { srv.kill(); try { execSync('taskkill /pid ' + br.pid + ' /t /f', { stdio: 'ignore' }); } catch (e) {} setTimeout(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} process.exit(c); }, 600); };
setTimeout(() => { console.log('TIMEOUT'); end(1); }, 56000); process.on('unhandledRejection', e => { console.log(e); end(1); });
(async () => {
  let t; for (let i = 0; i < 40 && !t; i++) { await wait(250); try { t = (await (await fetch('http://127.0.0.1:' + DBG + '/json')).json()).find(x => x.type === 'page'); } catch (e) {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl), cb = {}, errs = []; let n = 0, bad = 0; await new Promise(r => ws.onopen = r);
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) cb[d.id](d.result || d.error); else if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description); };
  const send = (method, params = {}) => new Promise(r => { cb[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); }), ev = async s => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${s}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) errs.push(r.exceptionDetails.exception?.description); return r.result?.value; };
  await send('Page.enable'); await send('Runtime.enable'); await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.requestAnimationFrame=()=>0' }); await send('Page.navigate', { url: 'http://localhost:' + PORT + '/' }); for (let i = 0; i < 90 && !await ev('return !!(window.GG&&GG.s.mode==="menu")'); i++) await wait(200);
  for (let c = +(process.argv[3] || 0); c <= +(process.argv[4] || 7); c++) {
    const o = await ev(`GG.save.open=8;GG.save.sport=${SPORT};GG.save.course=${c};GG.save.weather=0;const $=i=>document.getElementById(i);if(!GG.s.C.board!==!${SPORT})$('sp').children[${SPORT}].click();$('bGo').click();$('bRide').click();GG.auto(true);let n=0,nan=0,rails=0,on=0,air=0,maxAir=0,why={},pop=$('pop'),last='';
      while(GG.s.mode!=='done'&&n++<2400){GG.sim(.1,.05);const m=GG.s.me;for(const r of GG.s.riders)if(!isFinite(r.x+r.y+r.d+r.v))nan++;if(m.grind&&!on)rails++;on=!!m.grind;if(!m.ground){air+=.1;maxAir=Math.max(maxAir,m.airT)}if(m.crash>0){if(!last){last=pop.firstChild?pop.firstChild.textContent:'?';why[last]=(why[last]||0)+1}}else last=''}
      const f={};for(const q of GG.s.R.feats)f[q.t]=(f[q.t]||0)+1;const s=GG.s,o={map:s.C.name,done:s.mode==='done',time:+s.me.done.toFixed(1),nan,rails,air:Math.round(air),maxAir:+maxAir.toFixed(1),stunts:s.stats.stunts,best:s.stats.best,crash:s.stats.crash,why,finished:s.riders.filter(r=>r.done).length,cash:s.earned,feats:f};$('bNext').click();return o`);
    if (!o || !o.done || o.nan) bad++; console.log(JSON.stringify(o));
  }
  console.log('saved', await ev('const s=JSON.parse(localStorage["gravity-grudge-v1"]);return JSON.stringify([Object.keys(s.tour).length,Object.keys(s.snow.tour).length])'), 'page errors', JSON.stringify([...new Set(errs)].slice(0, 3))); console.log(bad || errs.length ? 'FAILED' : 'ALL PASSED'); end(bad || errs.length ? 1 : 0);
})();
