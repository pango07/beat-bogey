// The page a putting ad opens (components/putting.tsx). The words are all there without this. It fits them to the phone, keeps the button
// in reach, and counts what people do. What's counted: docs/TRACKING.md.
import { count, start as startCounting, watching } from './count.ts';
import { phone } from '../core/phone.ts';
import { NEEDS } from '../core/beta.ts';

/** An iPad gets what a computer gets, a code for the phone: the app isn't made for it. */
export const deviceOf = (p: any) => (p?.os === 'android' ? 'android' : p && !p.pad ? 'iphone' : 'desktop');
/** The link's own tags and nothing else, to go along to the website. An ad's click number stays here. */
export const tags = (search: string) => { const all = [...new URLSearchParams(search)].filter(([k]) => /^utm_(source|medium|campaign|content|term)$/.test(k)); return all.length ? `?${new URLSearchParams(all)}` : ''; };

export function start() {
  const root = document.documentElement, all = (css: string) => [...document.querySelectorAll<HTMLElement>(css)], p = phone(navigator.userAgent, navigator.maxTouchPoints), device = deviceOf(p);
  root.dataset.device = device; // the page's own first line did this already, before anything was drawn. This one also knows a Mac from an iPad
  if (device === 'iphone' && p!.version && p!.version < NEEDS) for (const e of all('.old')) e.hidden = false;

  startCounting(); watching('putting');
  count('putting_landing_viewed', { device, fbclid: new URLSearchParams(location.search).has('fbclid') });
  if (device === 'desktop') count('qr_shown');
  for (const a of all('[data-get]')) a.addEventListener('click', () => count('testflight_clicked', { placement: a.dataset.get, device }));
  for (const a of all('[data-web]') as HTMLAnchorElement[]) { a.href = `/${tags(location.search)}`; a.addEventListener('click', () => count('web_app_clicked', { placement: a.dataset.web })); }

  for (const d of all('#faq details') as HTMLDetailsElement[]) d.addEventListener('toggle', () => { if (!d.open) return; count('faq_opened', { question: d.dataset.slug }); d.scrollIntoView({ block: 'nearest' }); }); // out from under the button

  // The button that follows along, from when the first one has gone by. It steps aside while the one in the steps is there.
  const stick = document.getElementById('stick'), hero = document.querySelector('[data-get=hero]'), second = document.querySelector('[data-get=directions]');
  if (stick && hero && second && device === 'iphone') {
    let gone = false, there = false;
    const near = new IntersectionObserver((list) => { for (const e of list) if (e.target === hero) gone = !e.isIntersecting && e.boundingClientRect.top < 0; else there = e.isIntersecting; stick.hidden = !gone || there; });
    near.observe(hero); near.observe(second);
  }

  const steps = document.querySelector('#get ol'), once = new IntersectionObserver((list) => { if (list.some((e) => e.isIntersecting)) { once.disconnect(); count('directions_viewed'); } }, { threshold: 0.3 });
  if (steps) once.observe(steps);
}
