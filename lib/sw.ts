// The app itself is stored at install and always served from storage. Courses are stored one by one, by lib/ui/saved.ts, in
// a store that updates never clear.
// tools/offline.ts fills in VERSION and FILES during the build, takes the types out and saves it as public/sw.js.
declare const __FILES__: string[], self: any;
const VERSION = '__VERSION__';
const FILES = __FILES__;
const NAME = 'golf-gps-' + VERSION, COURSES = 'golf-courses', isCourse = (p) => /\/(courses\/(?!index\.)|scenes\/|library\/(?!catalog\.|waiting\.))[^/]+\.json$/.test(p);

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(NAME);
  // A signed-out session answers with a redirect to a login page. Never store that in place of the app.
  await Promise.all(FILES.map(async (f) => {
    const r = await fetch(f, { cache: 'reload', credentials: 'same-origin' });
    if (!r.ok || r.redirected || r.type !== 'basic') throw new Error('could not store ' + f);
    await c.put(f, r);
  }));
  // The empty page that scores wait in on their way to the home screen (ui/carry.ts). It's made here, because asking the server for it would send them along.
  await c.put('carry', new Response('<!doctype html><html lang="en"><meta charset="utf-8"><title>Beat Bogey</title>', { headers: { 'content-type': 'text/html; charset=utf-8' } }));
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
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || /\/library\/(catalog|waiting)\.json$/.test(u.pathname)) return; // accounts and scores always come from the server
  if (e.request.mode === 'navigate' && u.pathname === '/') { e.respondWith(caches.match('./', { cacheName: NAME }).then((r) => r || fetch(e.request))); return; }
  // That page only ever comes from the phone. The first address is where versions before Next left them.
  if (u.pathname === '/carry.html' || u.pathname === '/carry') { e.respondWith(caches.match('carry', { cacheName: NAME }).then((r) => r || Response.error())); return; }
  const was = /^\/(help|privacy|terms|index)\.html$/.exec(u.pathname); if (was && e.request.mode === 'navigate') { e.respondWith(Response.redirect(`${u.origin}/${was[1].replace('index', '')}${u.search}`, 302)); return; } // next.config.ts does the same when there's signal
  if (isCourse(u.pathname)) { if (!u.search) e.respondWith(caches.match(e.request, { cacheName: COURSES, ignoreSearch: true }).then((r) => r || fetch(e.request))); return; } // with a version on the end it's a download
  e.respondWith(caches.match(e.request, { cacheName: NAME, ignoreSearch: true, ignoreVary: true }).then((r) => r || fetch(e.request)));
});
// A notification from the server. It always shows something: an iPhone takes the permission away from an app that stays quiet.
self.addEventListener('push', (e) => {
  let d: any = {}; try { d = e.data.json(); } catch { /* shows the plain one */ } const n = d.notification || {};
  e.waitUntil(Promise.all([self.registration.showNotification(n.title || 'Beat Bogey', { body: n.body || 'Open the app to see what’s new.', icon: '/icons/icon-192.png', badge: '/icons/icon-monochrome-512.png', tag: n.tag, renotify: !!n.tag, data: { open: d.open } }), n.app_badge && navigator.setAppBadge?.(+n.app_badge)?.catch(() => {})]));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const open = /^(growth|news)$/.exec(e.notification.data?.open)?.[0];
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((all) => { if (!all.length) return self.clients.openWindow(open ? `/?open=${open}` : '/'); if (open) all[0].postMessage({ open }); return all[0].focus(); }));
});
