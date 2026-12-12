/* MOGGED offline shell: app files load instantly and the app opens offline; data always comes live. */
const V = 'mogged-757a1592';
const SHELL = ['./', 'index.html', 'config.js', 'css/app.css', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;           // Supabase, AI, fonts: always network
  if (u.searchParams.has('v')) { e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(n => { const c2 = n.clone(); caches.open(V).then(c => c.put(e.request, c2)); return n; }))); return; }  // versioned bundle: cache first, it never changes
  e.respondWith((e.request.mode === 'navigate' ? fetch(e.request, {cache: 'no-cache'}) : fetch(e.request.url, {cache: 'no-cache'})).then(r => { const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));  // network first, cache when offline
});

self.addEventListener('push', e => {
  let d = {}; try{ d = e.data ? e.data.json() : {}; }catch(err){ d = {body: e.data && e.data.text()}; }
  e.waitUntil(self.registration.showNotification(d.title || 'MOGGED.', {body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag || undefined, renotify: !!d.tag, data: {url: d.url || './'}}));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = e.notification.data?.url || './';
  e.waitUntil(clients.matchAll({type:'window', includeUncontrolled:true}).then(list => { for(const c of list){ if('focus' in c){ c.navigate?.(url); return c.focus(); } } return clients.openWindow(url); }));
});
