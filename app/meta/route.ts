import { blank } from '../blank';

export const dynamic = 'force-static';

/** Meta's own few lines, as Meta gives them. They only run inside the app, never when someone opens this page itself. */
const PIXEL = `if (parent !== window) { !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js'); }`;

/** Meta's code runs in here, away from the app. lib/ui/count.ts opens this page out of sight and says what to count. */
export const GET = () => blank(PIXEL);
