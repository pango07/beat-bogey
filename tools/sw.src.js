// The app itself is stored at install and always served from storage. Courses are stored one by one, by ui/saved.js, in
// a store that updates never clear.
// VERSION and FILES are filled in by tools/stamp.mjs.
const VERSION = '__VERSION__';
const FILES = __FILES__;
const NAME = 'golf-gps-' + VERSION, COURSES = 'golf-courses', isCourse = (p) => /\/(courses\/(?!index\.)|scenes\/|library\/(?!catalog\.|waiting\.))[^/]+\.json$/.test(p);

let cut = null; const real = self.fetch.bind(self), online = async () => { cut ??= !!(await (await caches.open('test-cut')).match('/cut')); if (cut) throw new TypeError('no signal'); };
self.fetch = async (...a) => { await online(); return real(...a); };
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(NAME);
  // A signed-out session answers with a redirect to a login page. Never store that in place of the app.
  await Promise.all(FILES.map(async (f) => {
    const r = await fetch(f, { cache: 'reload', credentials: 'same-origin' });
    if (!r.ok || r.redirected || r.type !== 'basic') throw new Error('could not store ' + f);
    await c.put(f, r);
  }));
  // Versions before December 26 stored every course with the app. Keep those, so nothing saved is lost.
  const store = await caches.open(COURSES), have = new Set((await store.keys()).map((r) => new URL(r.url).pathname));
  for (const k of await caches.keys()) if (k.startsWith('golf-gps-') && k !== NAME) { const old = await caches.open(k); for (const r of await old.keys()) { const p = new URL(r.url).pathname; if (isCourse(p) && !have.has(p)) { await store.put(p, await old.match(r)); have.add(p); } } }
  if (!self.registration.active) self.skipWaiting();
})()));
self.addEventListener('message', (e) => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('golf-gps-') && k !== NAME) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  // Preview copy only, never merge: /?nosignal=1 cuts the network for everything, /?nosignal=0 brings it back.
  if (e.request.mode === 'navigate' && u.searchParams.has('nosignal')) { cut = u.searchParams.get('nosignal') === '1'; e.waitUntil(caches.open('test-cut').then((c) => (cut ? c.put('/cut', new Response('1')) : c.delete('/cut')))); }
  if (u.origin === location.origin && (u.pathname.startsWith('/api/') || (isCourse(u.pathname) && u.search) || /\/library\/(catalog|waiting)\.json$/.test(u.pathname))) { e.respondWith(online().then(() => real(e.request))); return; }
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || /\/library\/(catalog|waiting)\.json$/.test(u.pathname)) return; // accounts and scores always come from the server
  if (e.request.mode === 'navigate' && (u.pathname === '/' || u.pathname === '/index.html')) { e.respondWith(caches.match('./', { cacheName: NAME }).then((r) => r || fetch(e.request))); return; }
  if (isCourse(u.pathname)) { if (!u.search) e.respondWith(caches.match(e.request, { cacheName: COURSES, ignoreSearch: true }).then((r) => r || fetch(e.request))); return; } // with a version on the end it's a download
  e.respondWith(caches.match(e.request, { cacheName: NAME, ignoreSearch: true }).then((r) => r || fetch(e.request)));
});
// A notification from the server. It always shows something: an iPhone takes the permission away from an app that stays quiet.
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch { /* shows the plain one */ } const n = d.notification || {};
  e.waitUntil(Promise.all([self.registration.showNotification(n.title || 'Beat Bogey', { body: n.body || 'Open the app to see what’s new.', icon: '/icons/icon-192.png', badge: '/icons/icon-monochrome-512.png', tag: n.tag, renotify: !!n.tag, data: { open: d.open } }), n.app_badge && navigator.setAppBadge?.(+n.app_badge)?.catch(() => {})]));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const open = /^(growth|news)$/.exec(e.notification.data?.open)?.[0];
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((all) => { if (!all.length) return self.clients.openWindow(open ? `/?open=${open}` : '/'); if (open) all[0].postMessage({ open }); return all[0].focus(); }));
});
