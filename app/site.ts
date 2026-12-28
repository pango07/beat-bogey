import type { Viewport } from 'next';

/** The one address search engines should list. next.config.ts keeps every other one out. */
export const SITE = 'https://www.beatbogey.com';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0b1f17',
};
