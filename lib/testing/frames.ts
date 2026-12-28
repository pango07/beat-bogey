// For test copies only. Shows the app at real phone and tablet sizes at once and lists buttons and labels that cover each other,
// tap targets under 44 px, and text that doesn't fit.
// &u=one|two|three opens a different page in each.
// &clear=1 starts with nothing on the device. &fresh=1 drops the saved copy of the app first, so the newest files are tested.
// ?sizes=390x844,844x390,800x1280,1280x800&scale=.5&u=test-gps.html?course=...&do=#menuBtn,#x&wait=6

export async function run() {
  const q = new URLSearchParams(location.search), scale = +(q.get('scale') || .5), sizes = (q.get('sizes') || '390x844,844x390,800x1280,1280x800').split(',').map((s) => s.split('x').map(Number)), out = document.getElementById('o'), frames = [];
  const wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), u = location.search.includes('&u=') ? decodeURIComponent(location.search.split('&u=')[1]) : './';
  if (q.has('fresh')) { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) if (k.startsWith('golf-gps')) await caches.delete(k); }
  if (q.has('clear')) { localStorage.clear(); await fetch('/api/auth/sign-out', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); } // the first screen, as a stranger sees it
  for (const [w, h] of sizes) { const b = document.createElement('div'), f = document.createElement('iframe'); b.className = 'w'; b.style.cssText = `width:${w * scale}px;height:${h * scale}px`; f.width = String(w); f.height = String(h); f.style.transform = `scale(${scale})`; f.src = u.split('|')[frames.length] || u.split('|')[0]; b.append(f); document.getElementById('f').append(b); frames.push([f, w, h]); await new Promise((r) => { f.onload = r; }); await wait(+(q.get('gap') || 1)); }
  await wait(+(q.get('wait') || 6));
  const plans = (q.get('do') || '').split('|').map((p) => p.split(',').filter(Boolean)); // one list of taps for all, or one per picture with | between
  for (let k = 0; k < Math.max(...plans.map((p) => p.length)); k++) { frames.forEach(([f], i) => { const step = (plans[i] || (plans.length === 1 ? plans[0] : []))[k], e = step && f.contentDocument.querySelector(step); if (e) e.click(); else if (step) console.warn('no ' + step); }); await wait(+(q.get('pause') || 1)); }
  const name = (e) => e.id ? '#' + e.id : (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ').join('.') : e.tagName.toLowerCase()) + '"' + e.textContent.trim().slice(0, 14) + '"';
  function check(f, w, h) {
    const d = f.contentDocument, W = f.contentWindow, box = [...d.querySelectorAll('dialog[open]')].pop() || d.body, on = (e) => { const r = e.getBoundingClientRect(), s = W.getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > .1 && r.right > 0 && r.bottom > 0 && r.left < w && r.top < h; };
    const all = [...box.querySelectorAll('button,a,input,.tag,[data-solid],#say,#notice,#ask,#gps,#wind,#plays,#nums b')].filter((e) => on(e) && !e.closest('#faketag')), bad = [], small = [], cut = [];
    all.forEach((a, i) => { const A = a.getBoundingClientRect(); for (const b of all.slice(i + 1)) { if (a.contains(b) || b.contains(a)) continue; const B = b.getBoundingClientRect(), x = Math.min(A.right, B.right) - Math.max(A.left, B.left), y = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top); if (x > 2 && y > 2) bad.push(`${name(a)} × ${name(b)}`); }
      if (a.matches('button,a,input:not([type=checkbox])') && (A.width < 43.5 || A.height < 43.5)) small.push(`${name(a)} ${Math.round(A.width)}x${Math.round(A.height)}`);
      if (a.matches('button') && (a.scrollWidth > a.clientWidth + 1)) cut.push(name(a)); if (A.right > w + 1 || A.left < -1) cut.push(name(a) + ' off side'); });
    const n = all.filter((e) => e.matches('button,a,input')).length; return `${w}x${h}: ${n} controls | cover: ${bad.join('; ') || 'none'} | small: ${small.join('; ') || 'none'} | cut: ${cut.join('; ') || 'none'} | wider than screen: ${d.documentElement.scrollWidth > w}`;
  }
  out.textContent = frames.map(([f, w, h]) => check(f, w, h)).join('\n');
}
