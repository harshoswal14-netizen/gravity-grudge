// Installing the game as an app: offline worker, install button, lasting saves.
{
  const $ = id => document.getElementById(id), local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), top_ = (() => { try { return self === top; } catch (e) { return false; } })();
  // while developing, open /?app to try the offline worker; otherwise edits would be hidden by the cache
  if (top_ && 'serviceWorker' in navigator && (!local || location.search === '?app')) addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(updates).catch(() => {}));
  // a newer version downloads in the background; once it is complete, the menu offers a button that switches to it
  function updates(reg) {
    const sw = navigator.serviceWorker, u = $('bUp'); let asked = false, last = Date.now();
    const offer = () => { if (reg.waiting && sw.controller) { u.hidden = false; $('bInst').hidden = true; $('how').hidden = true; } }, watch = () => { const w = reg.installing; if (w) w.addEventListener('statechange', offer); };
    offer(); watch(); reg.addEventListener('updatefound', watch);
    const look = () => { if (document.hidden || Date.now() - last < 6e4) return; last = Date.now(); reg.update().catch(() => {}); };      // so an app left open finds updates too
    document.addEventListener('visibilitychange', look); setInterval(look, 18e5);
    sw.addEventListener('controllerchange', () => { if (asked) location.reload(); });
    u.onclick = () => { asked = true; u.disabled = true; u.textContent = 'Updating…'; if (reg.waiting) reg.waiting.postMessage('update'); setTimeout(() => location.reload(), 5000); };
  }
  const installed = matchMedia('(display-mode: fullscreen),(display-mode: standalone)').matches || navigator.standalone === true, b = $('bInst'); let ask = null;
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; b.hidden = !$('bUp').hidden; });
  addEventListener('appinstalled', () => { b.hidden = true; ask = null; });
  if (top_ && ios && !installed) b.hidden = false;       // iOS has no prompt, so explain the steps
  b.onclick = async () => {
    if (!ask) { $('how').hidden = !$('how').hidden; return; }
    const q = ask; ask = null; b.hidden = true; try { await q.prompt(); } catch (e) {}
  };
  if (installed && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}
