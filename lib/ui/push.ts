// Notifications on this phone. Android and computers take them in the browser. An iPhone only does once the app is on its home screen,
// and only asks after a tap. gg.push remembers what's switched on here: { kinds, endpoint, at }.
import { phone } from '../core/phone.ts';
const un = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), same = (a, b) => !!a && a.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i]);

export class Push {
  declare io: any; declare key: any; declare reg: any;
  /** io: { store, api(path, body), app } */
  constructor(io) { this.io = io; this.key = null; }
  get kinds() { return this.io.store.get('push', null)?.kinds || []; }
  /** '' when it can be switched on, or why not: 'home' put it on the home screen first, 'old' this phone can't, 'no' they said no before. */
  get block() {
    if ('PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator) return Notification.permission === 'denied' ? 'no' : '';
    return !this.io.app && phone(navigator.userAgent, navigator.maxTouchPoints)?.os === 'ios' ? 'home' : 'old';
  }
  static why = {
    home: 'On an iPhone, this works once Beat Bogey is on your home screen. Put it there, open it from there, and come back to this page.', old: 'This browser can’t get notifications. An iPhone needs iOS 16.4 or newer.',
    no: 'Notifications are off for Beat Bogey on this phone. Turn them on in your phone’s settings, under Notifications, then Beat Bogey.',
  };
  /** Gets ready ahead of the tap, because an iPhone only asks if nothing slow comes between the tap and the question. */
  async warm() { if (this.block) return; this.reg ||= await navigator.serviceWorker.ready; this.key ||= un((await this.io.api('/push')).key); }
  /** Switches kinds on or off. Answers what the server said, or throws with a line to show. Call it straight from a tap. */
  async set(some, on) {
    const kinds = [...this.kinds.filter((k) => !some.includes(k)), ...(on ? some : [])];
    if (on) { const p = await Notification.requestPermission(); if (p !== 'granted') throw new Error(p === 'denied' ? Push.why.no : 'Your phone didn’t say yes yet. Tap it again to be asked.'); }
    await this.warm(); return this.save(kinds, on);
  }
  async save(kinds, make) {
    let sub = await this.reg.pushManager.getSubscription(); if (sub && !same(sub.options.applicationServerKey, this.key)) { await sub.unsubscribe(); sub = null; }
    if (!sub && make) sub = await this.reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: this.key });
    const r = sub ? await this.io.api('/push', { sub: sub.toJSON(), kinds }) : { kinds: [] }; this.io.store.set('push', r.kinds.length ? { kinds: r.kinds, endpoint: sub.endpoint, at: Date.now() } : null); if (!r.kinds.length) await sub?.unsubscribe(); return r;
  }
  /** Once in a while, quietly: phones change their address, and people switch things off in the phone's own settings. */
  async check() {
    const p = this.io.store.get('push', null); if (!p) return; try {
      if (this.block || Notification.permission !== 'granted') return this.io.store.set('push', null); await this.warm(); const sub = await this.reg.pushManager.getSubscription();
      if (sub?.endpoint !== p.endpoint || Date.now() - p.at > 5 * 864e5) await this.save(p.kinds, true);
    } catch { /* the next time */ }
  }
  /** Signed out: what belonged to the account goes, and the rest stays. */
  async drop(...gone) { const left = this.kinds.filter((k) => !gone.includes(k)); if (left.length === this.kinds.length) return; try { await this.warm(); await this.save(left, false); } catch { this.io.store.set('push', left.length ? { ...this.io.store.get('push'), kinds: left } : null); } }
}
