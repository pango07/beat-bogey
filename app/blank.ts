/** A page with nothing on it. It's sent as it is, without React or anything else of ours, because of what the two pages that use it are for. */
export const blank = (script = '') => new Response(
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Beat Bogey</title><meta name="robots" content="noindex">${script && `<script>${script}</script>`}</head><body></body></html>`,
  { headers: { 'content-type': 'text/html; charset=utf-8' } },
);
