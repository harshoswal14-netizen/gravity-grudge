// Installing the game as an app: offline worker, install button, lasting saves.
{
  const $ = id => document.getElementById(id), local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), top_ = (() => { try { return self === top; } catch (e) { return false; } })();
  // while developing, open /?app to try the offline worker; otherwise edits would be hidden by the cache
  if (top_ && 'serviceWorker' in navigator && (!local || location.search === '?app')) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  const installed = matchMedia('(display-mode: fullscreen),(display-mode: standalone)').matches || navigator.standalone === true, b = $('bInst'); let ask = null;
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; b.hidden = false; });
  addEventListener('appinstalled', () => { b.hidden = true; ask = null; });
  if (top_ && ios && !installed) b.hidden = false;       // iOS has no prompt, so explain the steps
  b.onclick = async () => {
    if (!ask) { $('how').hidden = !$('how').hidden; return; }
    const q = ask; ask = null; b.hidden = true; try { await q.prompt(); } catch (e) {}
  };
  if (installed && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}
