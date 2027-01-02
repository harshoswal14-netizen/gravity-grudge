// Offline support. Each release gets its own complete cache, so versions never mix;
// an update downloads in the background and takes over when the player taps Update, or the next time the game is opened.
// VERSION is written by tools/release.js: run it after changing any game file.
const VERSION = '4f2635bd84';
const CACHE = 'gravity-grudge-' + VERSION;
const FILES = ['./', 'manifest.webmanifest', 'view.js', 'world.js', 'look.js', 'post.js', 'fx.js', 'rider.js', 'board.js', 'car.js', 'challenge.js', 'rivals.js', 'shop.js', 'sound.js', 'net.js', 'game.js', 'app.js', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-180.png'];
const THREE_JS = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,600;0,700;1,800;1,900&display=swap';

async function fonts(c) {
  const r = await fetch(FONT_CSS, { mode: 'cors' }), css = await r.clone().text(); await c.put(FONT_CSS, r);
  await c.addAll([...new Set([...css.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]))].map(u => new Request(u, { mode: 'cors' })));
}
async function install() {
  const c = await caches.open(CACHE);
  await c.addAll([...FILES.map(f => new Request(f, { cache: 'reload' })), new Request(THREE_JS, { mode: 'cors' })]);
  // the font is a nicety: never let it fail or hold up the install for long
  await Promise.race([fonts(c).catch(() => {}), new Promise(r => setTimeout(r, 12000))]);
}
self.addEventListener('install', e => e.waitUntil(install()));
self.addEventListener('message', e => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('gravity-grudge-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET') return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(q.mode === 'navigate' ? './' : q.url, { ignoreVary: true });
    if (hit) return hit; const r = await fetch(q);
    if (r.ok && /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(q.url)) e.waitUntil(c.put(q.url, r.clone()));   // any font missed at install
    return r;
  })());
});
