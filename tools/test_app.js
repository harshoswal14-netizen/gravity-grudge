// Usage: test_app.js [screenshot.jpg | update | button | https://live-address/]
// Installs the offline worker in a throwaway browser, stops the server, and checks the game still runs.
const BTN = process.argv[2] === 'button', UPDATE = BTN || process.argv[2] === 'update', LIVE = /^https:/.test(process.argv[2] || '') ? process.argv[2] : '', PORT = UPDATE ? '8126' : '8125', DBG = UPDATE ? '9334' : '9333';
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), p = require('path');
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(f => fs.existsSync(f));
const dir = fs.mkdtempSync(p.join(os.tmpdir(), 'gg-app-')), wait = ms => new Promise(r => setTimeout(r, ms)), URL_ = LIVE || 'http://localhost:' + PORT + '/?app';
const srv = spawn(process.execPath, [p.join(__dirname, 'serve.js'), PORT]), br = spawn(exe, ['--headless=new', '--remote-debugging-port=' + DBG + '', '--user-data-dir=' + dir, '--no-first-run', '--window-size=844,390', 'about:blank']);
const end = c => { srv.kill(); try { require('child_process').execSync('taskkill /pid ' + br.pid + ' /t /f', { stdio: 'ignore' }); } catch (e) {} setTimeout(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} process.exit(c); }, 800); };
setTimeout(() => { console.log('TIMEOUT'); end(1); }, 55000);
(async () => {
  let t; for (let i = 0; i < 40 && !t; i++) { await wait(300); try { t = (await (await fetch('http://127.0.0.1:' + DBG + '/json')).json()).find(x => x.type === 'page'); } catch (e) {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl), cb = {}, log = []; let n = 0; await new Promise(r => ws.onopen = r);
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) cb[d.id](d.result || d.error); else if (d.method === 'Runtime.exceptionThrown') log.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise(r => { cb[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); });
  const ev = async s => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${s}})()`, awaitPromise: true, returnByValue: true }); return r.result?.value ?? JSON.stringify(r.exceptionDetails || r); };
  const ready = async () => { for (let i = 0; i < 80; i++) { if (await ev(`return !!(window.GG&&GG.s.mode==='menu')`) === true) return true; await wait(400); } return false; };
  await send('Page.enable'); await send('Runtime.enable'); await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.requestAnimationFrame=()=>0' });   // no draw loop: keeps the test light
  await send('Page.navigate', { url: URL_ });
  console.log('online menu', await ready());
  console.log('worker', await ev(`const r=await Promise.race([navigator.serviceWorker.ready,new Promise(r=>setTimeout(r,20000))]);return r?r.active.state:'none'`));
  console.log('cached', await ev(`const k=await caches.keys();const q=await (await caches.open(k[0])).keys();return k+' '+q.length+' files, fonts '+q.filter(r=>/gstatic/.test(r.url)).length`));
  const man = await send('Page.getAppManifest'), inst = await send('Page.getInstallabilityErrors'); console.log('manifest errors', JSON.stringify(man.errors), 'install errors', JSON.stringify(inst.installabilityErrors));
  if (UPDATE) {       // edits files: run this mode only on a copy of the project
    const G = p.join(__dirname, '..', 'game', 'game.js'); fs.appendFileSync(G, '\nwindow.NEXT = 1;\n'); require('./release.js');
    await send('Page.navigate', { url: URL_ }); await ready(); console.log('same session still old', await ev('return !window.NEXT'));
    console.log('new worker', await ev("const r=await navigator.serviceWorker.getRegistration();for(let i=0;i<60&&!r.waiting;i++)await new Promise(r=>setTimeout(r,300));return r.waiting?'downloaded':'missing'"));
    if (BTN) { await wait(300); console.log('button shown', await ev('return !bUp.hidden')); await ev('bUp.click()'); await wait(1500); await ready(); console.log('after tapping it: new version', await ev('return !!window.NEXT'), 'button gone', await ev('return bUp.hidden'), 'caches', await ev('return (await caches.keys()).join()'), 'errors', JSON.stringify(log)); return end(0); }
    await send('Page.navigate', { url: 'about:blank' }); await wait(2500); await send('Page.navigate', { url: URL_ }); await ready();
    console.log('after reopening: new version', await ev('return !!window.NEXT'), 'caches', await ev('return (await caches.keys()).join()')); return end(0);
  }
  srv.kill(); await wait(500); let dead = false; try { await fetch('http://localhost:'+PORT+'/'); } catch (e) { dead = true; } console.log('server stopped', dead);
  await send('Network.enable'); await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await send('Page.navigate', { url: LIVE || 'http://localhost:' + PORT + '/' }); await wait(500); console.log('offline menu', await ready());
  console.log('offline race', await ev(`bGo.click();bRide.click();GG.auto(true);for(let i=0;i<12;i++)GG.sim(1);await document.fonts.load('900 30px "Barlow Condensed"');return GG.s.mode+' at '+Math.round(GG.s.me.d)+' m, font '+document.fonts.check('900 30px "Barlow Condensed"')+', '+innerWidth+'x'+innerHeight`));
  const s = await ev("GG.render();return document.getElementById('c').toDataURL('image/jpeg',.8)"); if (process.argv[2] && !LIVE) fs.writeFileSync(process.argv[2], Buffer.from(s.split(',')[1], 'base64'));
  console.log('page errors', JSON.stringify(log)); end(0);
})();
