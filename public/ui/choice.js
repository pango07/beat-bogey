// The switches on the privacy page. They change the same choice as the cookie settings in the app.
import { left, signal, choose } from './count.js';
const $ = (id) => document.getElementById(id), note = $('choiceNote'), sw = { analytics: $('choiceAnalytics'), ads: $('choiceAds') };
function paint() {
  const a = left('analytics'), d = left('ads'); sw.analytics.checked = a; sw.ads.checked = d; $('choiceSwitches').hidden = signal();
  note.textContent = signal() ? 'Your browser asks sites not to track you, so this one doesn’t. Analytics and advertising are off.' : a && d ? 'Analytics and advertising are on in this browser.' : a ? 'Analytics is on in this browser, and advertising is off.' : d ? 'Advertising is on in this browser, and analytics is off.' : 'Only the necessary kind is on in this browser.';
}
for (const s of Object.values(sw)) s.onchange = () => { const kept = choose({ analytics: sw.analytics.checked, ads: sw.ads.checked }); paint(); if (!kept) note.textContent = 'This browser won’t let us save your choice. Turning on Do Not Track works too.'; };
paint(); addEventListener('pageshow', paint); addEventListener('storage', paint);
