// Who the first screen is talking to. An iPhone that can run the app gets a button for it. Everyone else gets the website first, and a computer gets a
// code to point an iPhone at. components/landing.tsx has the words, docs/BETA.md the why.
import { qr, path } from '../core/qr.ts';
import { phone } from '../core/phone.ts';

/** can: this phone can have the app now. get: what the button does. */
export function paintFront(start: HTMLElement, can: boolean, get: () => void) {
  const on = (css: string, show: boolean) => { for (const e of start.querySelectorAll<HTMLElement>(css)) e.hidden = !show; };
  start.classList.toggle('iphone', can); on('#goApp,.getApp', can); on('#goUp', !can);
  for (const b of start.querySelectorAll<HTMLElement>('#goApp,.getApp')) b.onclick = get;
  start.querySelector('#goPlay')!.classList.toggle('bb-btn-primary', !can);
  if (can) start.querySelector('#guestNote')!.textContent = 'The iPhone app is a private beta. It installs through TestFlight, Apple’s app for trying apps early.';
  const code = start.querySelector('#appCode'); if (!code) return; // no iPhone app in this build
  const p: any = phone(navigator.userAgent, navigator.maxTouchPoints), M = !p || p.pad ? qr(`${location.origin}/`) : null; on('.scan,.toCode', !!M); if (M) { start.querySelector('#goPlay')!.classList.remove('bb-btn-primary'); start.querySelector('#guestNote')!.textContent = 'The iPhone app is a private beta on TestFlight.'; } on('.needs', !can && !M);
  if (M) { const c = path(M); code.innerHTML = `<svg viewBox="0 0 ${c.size} ${c.size}" role="img" aria-label="Code to scan with an iPhone’s camera" shape-rendering="crispEdges"><path d="${c.d}"/></svg>`; }
}
