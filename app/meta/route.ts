export const dynamic = 'force-static';

/** Meta's own few lines, as Meta gives them. They only run inside the app, never when someone opens this page itself. */
const PIXEL = `if (parent !== window) { !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js'); }`;

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Beat Bogey</title><meta name="robots" content="noindex"><script>${PIXEL}</script></head><body></body></html>`;

/**
 * Meta's code runs in here, away from the app. lib/ui/count.ts opens this page out of sight and says what to count.
 * It's sent as it is, without React or anything else of ours, so there's nothing in it for Meta's code to find.
 */
export const GET = () => new Response(PAGE, { headers: { 'content-type': 'text/html; charset=utf-8' } });
