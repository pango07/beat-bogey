// Which courses are on this device. A course is its yardages, its 3D ground and its trees, kept in a store of its own
// that app updates never clear. Only saved courses can be played, because there may be no signal on the first tee.
const NAME = 'golf-courses';
/** Yardages, 3D ground, trees: three files for the app's own courses, one for a library course, which may be fetched from somewhere else (base). */
export const files = (c) => (c.lib ? [`library/${c.id}.json`] : [`courses/${c.id}.json`, `scenes/${c.scene}.json`, `scenes/${c.scene}-trees.json`]);
const path = (u) => new URL(u, location.href).pathname;

export class Saved {
  declare busy: any; declare ids: any; declare old: any; declare ready: any;
  constructor() { this.ids = new Set(); this.old = new Set(); this.busy = new Map(); this.ready = 'caches' in globalThis; }
  has(id) { return !this.ready || this.ids.has(id); }
  /** Looks at what is really stored, not at a list that could be wrong. */
  async look(courses) {
    if (!this.ready) return;
    try {
      const have = new Map(); for (const r of await (await caches.open(NAME)).keys()) { const u = new URL(r.url); have.set(u.pathname, u.search.slice(3)); }
      this.ids = new Set(courses.filter((c) => files(c).every((f) => have.has(path(f)))).map((c) => c.id));
      this.old = new Set(courses.filter((c) => this.ids.has(c.id) && files(c).some((f, i) => have.get(path(f)) !== c.v[i])).map((c) => c.id));
    } catch { this.ready = false; } // private browsing: play straight from the network
  }
  /** Stores a course, or brings a saved one up to date. The old copy stays until every new file is in. */
  async save(c, step = (_share: number) => {}) {
    if (this.busy.has(c.id)) return this.busy.get(c.id);
    const job = (async () => {
      const store = await caches.open(NAME), got = []; let done = 0;
      await Promise.all(files(c).map(async (f, i) => {
        const url = `${f}?v=${c.v[i]}`; if (!(await store.match(url))) {
          const r = await fetch((c.base || '') + url, { cache: 'no-store', credentials: 'same-origin' });
          if (!r.ok || r.redirected || !/json/.test(r.headers.get('content-type'))) throw new Error('could not store ' + f); // a signed-out page is not a course
          got.push([url, new Response(await r.blob(), { headers: { 'content-type': 'application/json' } })]);
        }
        step(++done / files(c).length);
      }));
      for (const [url, r] of got) await store.put(url, r);
      const now = new Map(files(c).map((f, i) => [path(f), c.v[i]])); for (const r of await store.keys()) { const u = new URL(r.url); if (now.has(u.pathname) && u.search.slice(3) !== now.get(u.pathname)) await store.delete(r); }
      this.ids.add(c.id); this.old.delete(c.id); if (last.id === c.id) last = {};
    })().finally(() => this.busy.delete(c.id));
    this.busy.set(c.id, job); return job;
  }
  async remove(c, courses) {
    const store = await caches.open(NAME), keep = new Set(courses.filter((x) => x.id !== c.id && this.ids.has(x.id)).flatMap(files).map(path)); // courses can share ground
    for (const r of await store.keys()) { const p = new URL(r.url).pathname; if (files(c).map(path).includes(p) && !keep.has(p)) await store.delete(r); }
    this.ids.delete(c.id); this.old.delete(c.id);
  }
}
/** One stored file as JSON: the saved copy when there is one, or else the network. */
export async function readFile(f) {
  let hit = null; try { hit = await (await caches.open(NAME)).match(f, { ignoreSearch: true }); } catch { /* no store in private browsing */ }
  const r = hit || await fetch(f); if (!r.ok) throw new Error('could not read ' + f); return r.json();
}
const PARTS = ['course', 'ground', 'trees']; let last: { id?: string; all?: Promise<any> } = {};
/** One part of a course: 'course' (yardages), 'ground' or 'trees'. */
export async function readPart(c, part) {
  if (!c.lib) return readFile(files(c)[PARTS.indexOf(part)]);
  if (last.id !== c.id) { const all = readFile(files(c)[0]); last = { id: c.id, all }; all.catch(() => { if (last.all === all) last = {}; }); }
  return (await last.all)[part];
}
/** The pars in a copy saved here before its course was taken off the app, if there is one. Never asks the network. */
export async function keptPars(id) { try { const r = await (await caches.open(NAME)).match(`courses/${id}.json`, { ignoreSearch: true }); return r ? (await r.json()).holes.map((h) => h.par) : null; } catch { return null; } }
