// Saves three days of hourly wind for every course while there is a signal, so it still works without one.
// Only the courses' own published locations are sent, never yours. National Weather Service, open data, free for any use.
import { hourly } from '../core/wind.ts';
import { forecasts } from '../core/library.ts';
const API = 'https://api.weather.gov/', FRESH = 10 * 60e3, WEEK = 7 * 864e5;
const key = (c) => `${c.lat.toFixed(2)},${c.lon.toFixed(2)}`;
async function get(url) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15000);
  try { const r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: stop.signal }); if (!r.ok) throw new Error('weather ' + r.status); return (await r.json()).properties; } finally { clearTimeout(timer); }
}

export class Weather {
  declare busy: any; declare changed: any; declare grids: any; declare spots: any; declare state: any; declare store: any;
  constructor(store, changed) { this.store = store; this.changed = changed; this.spots = store.get('wx', {}); this.grids = store.get('wxgrid', {}); this.state = ''; }
  for(course) { return (course && this.spots[key(course)]) || null; }
  async load(k) {
    let g = this.grids[k];
    if (!g || Date.now() - g.at > WEEK) { // which forecast square the course is in; it can change now and then
      const url = (await get(`${API}points/${k}`)).forecastGridData; if (!url?.startsWith(API + 'gridpoints/')) throw new Error('odd forecast address');
      g = this.grids[k] = { url, at: Date.now() }; this.store.set('wxgrid', this.grids);
    }
    try { this.spots[k] = { ...hourly(await get(g.url)), at: Date.now() }; } catch (e) { delete this.grids[k]; throw e; }
  }
  async refresh(courses, force = false) {
    const due = [...new Set<string>(courses.filter(forecasts).map(key))].filter((k) => force || !this.spots[k] || Date.now() - this.spots[k].at > FRESH);
    if (this.busy || !due.length) return;
    this.busy = true; this.state = 'busy'; this.changed();
    const r = await Promise.allSettled(due.map((k) => this.load(k))); // no signal: the saved hours stay
    this.store.set('wx', this.spots); this.state = r.some((x) => x.status === 'rejected') ? 'failed' : ''; this.busy = false; this.changed();
  }
}
