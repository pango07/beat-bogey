// The pages as next build made them, for the tests that look at what a phone or a search engine gets. npm test builds first.
import { existsSync, readFileSync } from 'node:fs';
const root = new URL('../', import.meta.url).pathname;

/** A page's HTML at its address, like '/' or '/help', without the scripts React puts at the end. */
export function page(address: string) {
  const f = `${root}.next/server/app/${address === '/' ? 'index' : address.slice(1)}.html`; if (!existsSync(f)) throw new Error('Run npm run build first.');
  return readFileSync(f, 'utf8').replace(/<script\b[^]*?<\/script>/g, '');
}
/** What the server would send for a path: a page, one of Next's own files or something from public/. Null when there's nothing there. */
export function served(path: string): Buffer | null {
  const p = path.replace(/^\//, ''), f = [p === '' ? '.next/server/app/index.html' : `.next/server/app/${p}.html`, `.next/server/app/${p}.body`, p.startsWith('_next/') ? p.replace('_next/', '.next/') : `public/${p}`].find((x) => existsSync(root + x) && !/\/$/.test(x));
  return f ? readFileSync(root + f) : null;
}
