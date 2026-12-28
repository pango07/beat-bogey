import handle from '../../../server/app.ts';

export const dynamic = 'force-dynamic';

/** Everything under /api goes to server/app.ts, at the address the phone asked for. Next can put its own host in there, and the server checks that a change came from the app by comparing the two. */
function answer(request: Request) {
  const url = new URL(request.url), host = request.headers.get('host');
  if (!host || host === url.host) return handle(request);
  url.host = host;
  return handle(new Request(url, request));
}

export { answer as GET, answer as POST };
