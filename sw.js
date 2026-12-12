/* MOGGED offline shell: app files load instantly and the app opens offline; data always comes live. */
const V = 'mogged-v5';
const SHELL = ['./', 'index.html', 'config.js', 'css/app.css', 'manifest.webmanifest', 'icons/icon-192.png',
  'js/core.js','js/local.js','js/standalone.js','js/ai.js','js/faceml.js','js/coach.js','js/camera.js','js/growth.js','js/v-home.js','js/v-analysis.js','js/v-battles.js','js/v-shorts.js','js/v-shop.js',
  'js/v-social.js','js/v-workouts.js','js/v-blueprint.js','js/v-trade.js','js/v-dm.js','js/v-checkin.js','js/v-stories.js','js/v-extras.js','js/boot.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;           // Supabase, AI, fonts: always network
  e.respondWith((e.request.mode === 'navigate' ? fetch(e.request, {cache: 'no-cache'}) : fetch(e.request.url, {cache: 'no-cache'})).then(r => { const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));  // network first, cache when offline
});
