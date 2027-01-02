import type { ReactNode } from 'react';
import '../../styles/tokens.css';
import '../../styles/components.css';
import '../../styles/putting.css';

export { viewport } from '../site';

/** Which phone this is, before anything is drawn, so nothing jumps. lib/ui/putting.ts looks again, closer. */
const DEVICE = "document.documentElement.dataset.device=/Android/.test(navigator.userAgent)?'android':/iPhone|iPod/.test(navigator.userAgent)?'iphone':'desktop'";

/** The page for a putting ad. It stands alone: no menu, and none of the app's own styles. */
export default function PuttingLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preload" href="/fonts/barlow-condensed-latin-800-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/barlow-latin-500-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: DEVICE }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
