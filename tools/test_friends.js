// Usage: node tools/test_friends.js [folder for screenshots | host | crystal | battle]   ('host' tests the host's phone dying mid-race, 'crystal' the time crystal, 'battle' a Trick Battle)
// Races three browser pages against each other through a real room, then checks they agree.
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), p = require('path');
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f)), MODE = ['host', 'crystal', 'battle'].indexOf(process.argv[2]) + 1, PORT = String(8140 + MODE), DBG = String(9350 + MODE), BASE = 'http://localhost:' + PORT + '/';
const dir = fs.mkdtempSync(p.join(os.tmpdir(), 'gg-app-')), wait = ms => new Promise(r => setTimeout(r, ms));
// a temporary copy with small textures and little scenery, so three games open quickly on one computer; the rest is the real code
const root = p.join(dir, 'site'); fs.cpSync(p.join(__dirname, '..', 'game'), p.join(root, 'game'), { recursive: true }); fs.cpSync(p.join(__dirname, 'serve.js'), p.join(root, 'tools', 'serve.js'));
require('./libs.js')(p.join(root, 'game')); const shrink = (f, r) => { const q = p.join(root, 'game', f); fs.writeFileSync(q, r(fs.readFileSync(q, 'utf8'))); }; shrink('look.js', t => t.replace(/surfaceTex\((256|512),/g, 'surfaceTex(32,').replace('CubeRenderTarget(512', 'CubeRenderTarget(64')); shrink('world.js', t => t.replace(/tufts: \d+/g, 'tufts: 5'));
const srv = spawn(process.execPath, [p.join(root, 'tools', 'serve.js'), PORT]), br = spawn(exe, ['--headless=new', '--remote-debugging-port=' + DBG, '--user-data-dir=' + dir, '--no-first-run', '--window-size=844,390', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank']);
const end = c => { srv.kill(); try { require('child_process').execSync('taskkill /pid ' + br.pid + ' /t /f', { stdio: 'ignore' }); } catch (e) {} setTimeout(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} process.exit(c); }, 800); };
setTimeout(() => { console.log('TIMEOUT'); end(1); }, 56000);
const T0 = Date.now(); let bad = 0; const check = (n, ok, x) => { if (!ok) bad++; console.log(((Date.now() - T0) / 1000).toFixed(1) + 's', ok ? 'ok  ' : 'FAIL', n, x === undefined ? '' : typeof x === 'string' ? x : JSON.stringify(x)); };
async function page(name) {
  const t = await (await fetch('http://127.0.0.1:' + DBG + '/json/new?about:blank', { method: 'PUT' })).json(), ws = new WebSocket(t.webSocketDebuggerUrl), cb = {}, P = { name, errs: [] }; let n = 0; await new Promise(r => ws.onopen = r);
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) cb[d.id](d.result || d.error); else if (d.method === 'Runtime.exceptionThrown') P.errs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
  P.send = (method, params = {}) => new Promise(r => { cb[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); });
  P.ev = async s => { const r = await P.send('Runtime.evaluate', { expression: `(async()=>{${s}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) P.errs.push(r.exceptionDetails.exception?.description); return r.result?.value; };
  P.until = async (s, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await P.ev('return !!(' + s + ')')) return true; await wait(150); } return false; };
  await P.send('Page.enable'); await P.send('Runtime.enable'); await P.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.requestAnimationFrame=()=>0' });
  P.go = async u => { await P.send('Page.navigate', { url: u }); await P.until('window.GG&&GG.s.mode==="menu"', 20000); await P.ev('let l=performance.now();setInterval(()=>{const n=performance.now(),d=Math.min(.2,(n-l)/1000);l=n;if(GG.s.mode!=="menu")GG.sim(d)},50)'); };
  P.shot = async f => { const s = await P.send('Page.captureScreenshot', { format: 'png' }); if (s.data) fs.writeFileSync(f, Buffer.from(s.data, 'base64')); };
  return P;
}
process.on('unhandledRejection', e => { console.log(e); end(1); });
(async () => {
  for (let i = 0; i < 40; i++) { try { await fetch('http://127.0.0.1:' + DBG + '/json'); break; } catch (e) { await wait(250); } }
  const A = await page('Asha'), B = await page('Bo'), D = await page('Cy'), all = [A, B, D]; await Promise.all(all.map(q => q.go(BASE)));
  console.log(((Date.now()-T0)/1000).toFixed(1)+'s pages ready, one second of race costs', await A.ev('const t=performance.now();GG.sim(1);return Math.round(performance.now()-t)'), 'ms');
  for (const q of all) await q.ev(`GG.save.gfx=1;bFri.click();nm.value='${q.name}'`); await B.ev('GG.save.look=[6,6,6,5,7]'); await D.ev('GG.save.look=[99,-1,"x",null,2]');      // Cy sends nonsense
  await A.ev('bMake.click()'); check('room made', await A.until('!document.getElementById("lobby").hidden', 18000), await A.ev('return rc.textContent+" "+fm.textContent')); const code = await A.ev('return rc.textContent');
  if (!MODE) { await B.ev(`cde.value='ZZZZZ';bJoin.click()`); await B.until('!bJoin.disabled', 12000); check('wrong code explained', /No room/.test(await B.ev('return fm.textContent')), await B.ev('return fm.textContent')); }
  await B.ev(`cde.value='${code.toLowerCase()}';bJoin.click()`); await A.until('Net.members.length===2', 20000); await D.ev(`location.hash='#join-${code}'`); await wait(300); check('invite link fills code', code.length === 5 && await D.ev('return cde.value') === code); await D.ev(`nm.value='<b>Cy';bJoin.click()`);
  check('friends joined', await A.until('Net.members.length===3', 20000), await A.ev('return who.innerText.replace(/\\n+/g," ")')); if (process.argv[2] && !MODE) await A.shot(process.argv[2] + '/lobby.png');
  await B.ev('lb.children[4].click()'); await A.ev('lcn.click();document.getElementById("ls").children[1].click()'); check('map, sport and ride shared', await D.until('Net.pick.course===1&&Net.pick.sport===1&&Net.members.some(m=>m.bike===4)', 4000), await D.ev('return lc.textContent'));
  if (MODE === 3) { await A.ev('document.getElementById("lg").children[1].click()'); check('battle shared with the room', await D.until('Net.pick.mode===1', 4000)); await A.shot(require('path').join(os.tmpdir(), 'gg-lobby.png')); check('lobby fits a 375-pixel phone', await A.ev('const l=document.getElementById("lobby");return l.scrollHeight')<=375, await A.ev('const l=document.getElementById("lobby");return [l.scrollHeight,l.clientHeight]')); }
  await A.ev('bLgo.click()'); const st = await Promise.all(all.map(q => q.until('GG.s.mode==="race"', 14000))); check('all racing', st.every(Boolean)); check('everyone on snowboards on the same course', (await Promise.all(all.map(q => q.ev('return JSON.stringify([GG.s.C.board,GG.s.riders.every(r=>r.M.board),GG.s.R.ramps.length,GG.s.R.ramps.map(r=>r.d).reduce((a,b)=>a+b)])')))).every((v, i, L) => v === L[0] && v.startsWith('[1,true')));
  const looks = await Promise.all(all.map(q => q.ev('return GG.s.riders.map(r=>[r.trail.n,r.M.hd.children.length]).join("|")'))); check('everyone sees the same looks, nonsense ignored', looks.every(l => l === 'Just dust,0|Rainbow,1|Snowflakes,0|Just dust,0|Just dust,0|Just dust,0'), looks[0]);
  for (const q of all) await q.ev('GG.auto(true)'); await wait(4500);
  const pos = q => q.ev('return GG.s.riders.map(r=>[r.d,r.x])'), [pa, pb, pc] = await Promise.all(all.map(pos)); let worst = 0; pa.forEach((v, i) => { for (const o of [pb, pc]) worst = Math.max(worst, Math.abs(v[0] - o[i][0])); }); check('positions agree (metres apart)', worst < 6 && pa[1][0] > 30, +worst.toFixed(2));
  check('owners', JSON.stringify(await D.ev('return GG.s.riders.map(r=>r.net?"n":r.ai?"a":"m").join("")')) + await A.ev('return GG.s.riders.map(r=>r.net?"n":r.ai?"a":"m").join("")') === '"nnmnnn"mnnaaa');
  if (process.argv[2] === 'host') {
    await B.ev('GG.render()'); const tag = await B.ev('GG.auto(false);const s=GG.s,h=s.riders[0];s.me.d=h.d-9;s.me.x=h.x;s.me.y=h.y;s.me.v=h.v;s.me.vy=0;s.me.yaw=h.yaw;s.me.ground=true;s.me.crash=0;for(let i=0;i<12;i++){GG.sim(.05);GG.cam.updateMatrixWorld()}return [...document.getElementById("tags").children].filter(b=>!b.hidden).map(b=>b.textContent).join()'); check('name tag over a friend', /Asha/.test(tag), tag); await B.ev('GG.auto(true)');
    A.send('Page.crash'); const t0 = Date.now(), ok = await Promise.all([B, D].map(q => q.until('!Net.room', 20000))); check('host loss noticed', ok.every(Boolean), ((Date.now() - t0) / 1000).toFixed(1) + 's');
    check('race carries on against computers', await B.ev('const s=GG.s;return s.mode==="race"&&s.riders.filter(r=>r!==s.me).every(r=>r.ai&&!r.net)'));
    await B.ev('for(const r of GG.s.riders)r.d=GG.s.C.len-60+r.id'); check('finish and results still work', await B.until('!document.getElementById("result").hidden', 12000), await B.ev('return rh.textContent+" / "+bNext.textContent')); await B.ev('bNext.click()'); check('back to menu', await B.ev('return !menu.hidden&&GG.s.mode==="menu"&&GG.save.course===0'));
    check('no page errors', [B, D].every(q => !q.errs.length), [B, D].map(q => q.errs.slice(0, 2))); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); return end(bad ? 1 : 0);
  }
  if (MODE === 3) {
    const sc = q => q.ev('return GG.s.riders.map(r=>r.score)'); check('everyone is in a battle', (await Promise.all(all.map(q => q.ev('return GG.battle()')))).every(Boolean));
    await D.ev('GG.auto(false);const m=GG.s.me;m.crash=0;m.safe=99;m.ground=false;m.airT=1;m.trick={T:TRICK_LIST[2],t:9,dur:1,side:1};land(m)'); const own = (await sc(D))[2]; check('a stunt scores on every phone', own > 0 && await A.until('GG.s.riders[2].score>=' + own, 3000) && await B.until('GG.s.riders[2].score>=' + own, 3000), own);
    const b0 = (await sc(B))[1]; await D.ev('const m=GG.s.me;m.safe=0;m.hp=1;m.crash=0'); await wait(150); for (let i = 0; i < 5 && await D.ev('return GG.s.stats.crash') === 0; i++) { await B.ev('Net.event({k:"hurt",to:2,by:1,dmg:60,dir:1})'); await wait(250); } check('knockout pays the attacker, victim loses flow', await B.until('GG.s.riders[1].score>=' + (b0 + 200), 3000) && await D.ev('return GG.s.me.flow') === 1);
    await A.ev('for(const r of GG.s.riders)if(!r.net)r.d=GG.s.C.len-60+r.id'); await B.ev('GG.s.me.d=GG.s.C.len-50'); await D.ev('GG.s.me.d=GG.s.C.len-55;GG.s.me.crash=0'); check('all finish', (await Promise.all(all.map(q => q.until('!document.getElementById("result").hidden', 14000)))).every(Boolean));
    const L = q => q.ev('return [...rl.children].map(l=>l.children[1].textContent.replace(/^You/,()=>Net.members.find(m=>m.id===Net.me).name)+" "+l.children[2].textContent).join(" | ")'); let r; for (let i = 0; i < 24; i++) { r = await Promise.all(all.map(L)); if (r.every(x => x === r[0] && !/so far/.test(x))) break; await wait(250); } check('same points on every phone', r.every(x => x === r[0] && !/so far/.test(x)), r[0] === r[1] && r[1] === r[2] ? r[0] : r);
    await A.ev('bNext.click()'); check('back in the room', await B.until('!document.getElementById("lobby").hidden', 4000)); await A.ev('bLx.click()'); check('own settings restored', await A.ev('return GG.save.mode===0&&GG.save.course===0'));
    check('no page errors', all.every(q => !q.errs.length), all.map(q => q.errs.slice(0, 2))); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); return end(bad ? 1 : 0);
  }
  if (MODE === 2) {
  // Bo takes a time crystal: Bo keeps full speed, the other phones really slow down, for five seconds
  for (const q of all) await q.ev('const m=GG.s.me;m.crash=0;m.safe=99;m.hp=100;window.__w=[];clearInterval(window.__i);window.__i=setInterval(()=>{const f=GG.fun;if(f.lagT>0||f.warpT>0)window.__w.push(performance.now())},20)');
  await B.ev('GG.startWarp()'); await wait(700); const w = await Promise.all(all.map(q => q.ev('return [GG.fun.warpT>0,GG.fun.lagT>0]'))); check('time crystal slows the others only', JSON.stringify(w) === '[[false,true],[true,false],[false,true]]', w);
  await B.ev('Net.event({k:"warp",by:0});Net.event({k:"warp",by:1})'); await wait(5700); const dur = await Promise.all(all.map(q => q.ev('return +((window.__w[window.__w.length-1]-window.__w[0])/1000).toFixed(2)'))); check('over after 5 s, repeats and forgeries ignored', dur.every(v => v > 4.4 && v < 5.35) && await A.ev('return GG.fun.lagT<=0&&GG.fun.warpK<.2'), dur);
  check('no page errors', all.every(q => !q.errs.length), all.map(q => q.errs.slice(0, 2))); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); return end(bad ? 1 : 0);
  }
  // Bo knocks Cy off through the host
  await D.ev('GG.auto(false);const m=GG.s.me;m.safe=0;m.crash=0;m.hp=30'); await wait(150); const koed = async () => { for (let i = 0; i < 6; i++) { await B.ev('Net.event({k:"hurt",to:2,by:1,dmg:40,dir:1})'); await wait(250); if (await D.ev('return GG.s.stats.crash>0')) return true; } }; await koed(); check('hit lands on a friend and credits the hitter', await B.until('GG.s.stats.ko>0', 3000));
  await D.ev('Net.event({k:"hurt",to:0,by:1,dmg:999,dir:1});Net.states([[0,NaN,1e9,"x"]])'); await wait(200); check('forged messages ignored', await A.ev('return isFinite(GG.s.me.d)&&GG.s.me.hp>-1'));
  if (process.argv[2]) { await D.ev('GG.auto(true)'); await A.ev('GG.render()'); await A.shot(process.argv[2] + '/race.png'); }
  // Cy vanishes; a computer rider takes over on both remaining phones
  await D.ev('Net.leave()'); check('leaver replaced by computer', await A.until('GG.s.riders[2].ai', 5000)); const d0 = await B.ev('return GG.s.riders[2].d'); await wait(1500); check('replacement keeps moving for others', await B.ev('return GG.s.riders[2].d') > d0 + 1);
  await A.ev('for(const r of GG.s.riders)if(!r.net)r.d=GG.s.C.len-60+r.id'); await B.ev('GG.s.me.d=GG.s.C.len-50');
  const fin = await Promise.all([A, B].map(q => q.until('!document.getElementById("result").hidden', 12000))); check('both finish', fin.every(Boolean)); await wait(2500);
  const L = q => q.ev('return [...rl.children].map(l=>l.children[1].textContent.replace(/You|Asha|Bo/,x=>x==="You"?Net.members.find(m=>m.id===Net.me).name:x)+l.children[2].textContent).join(" | ")'), la0 = await L(A), lb0 = await L(B); let la = la0, lb = lb0; for (let i = 0; i < 8 && la !== lb; i++) { await wait(250); la = await L(A); lb = await L(B); } if (la0 !== lb0) console.log('   first read differed:', la0, '//', lb0); check('same results on both', la === lb, la === lb ? la : [la, lb]);
  check('solo tour untouched', await A.ev('return Object.keys(JSON.parse(localStorage["gravity-grudge-v1"]).tour).length===0&&JSON.parse(localStorage["gravity-grudge-v1"]).course===0&&JSON.parse(localStorage["gravity-grudge-v1"]).sport===0&&Object.keys(JSON.parse(localStorage["gravity-grudge-v1"]).snow.tour).length===0'));
  await A.ev('bNext.click()'); check('everyone back in room', await B.until('!document.getElementById("lobby").hidden', 4000) && await A.ev('return !document.getElementById("lobby").hidden&&!bLgo.disabled'));
  await A.ev('bLx.click()'); check('host leaving closes room', await B.until('!document.getElementById("friends").hidden', 5000), await B.ev('return fm.textContent'));
  check('no page errors', all.every(q => !q.errs.length), all.map(q => q.errs.slice(0, 2))); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); end(bad ? 1 : 0);
})();
