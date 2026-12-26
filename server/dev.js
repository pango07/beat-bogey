// npm run dev: the app and its API on one port. Set DATABASE_URL and BETTER_AUTH_SECRET to try accounts.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, normalize } from 'node:path';
import handle from './app.js';
const root = new URL('../public/', import.meta.url).pathname, port = +process.env.PORT || 4173;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname.startsWith('/api/')) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await handle(new Request(url, { method: req.method, headers: Object.entries(req.headers).filter(([k]) => k !== 'connection'), body: chunks.length ? Buffer.concat(chunks) : undefined }));
    res.writeHead(r.status, [...r.headers].filter(([k]) => k !== 'set-cookie').concat(r.headers.getSetCookie().map((c) => ['set-cookie', c])).flat()); return res.end(Buffer.from(await r.arrayBuffer()));
  }
  try { const p = normalize(url.pathname).replace(/^(\.\.[/\\])+/, ''), f = p === '/' ? 'index.html' : p; const data = await readFile(root + f); res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); res.end(data); } catch { res.writeHead(404); res.end('Not found'); }
}).listen(port, () => console.log(`http://localhost:${port}`));
