import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SITE } from '../site';
import '../../styles/tokens.css';
import '../../styles/components.css';
import '../../styles/app.css';

export { viewport } from '../site';

/** What an iPhone or iPad shows while the app opens from the home screen: width, height and pixels per point. public/splash has a picture for each. */
const SPLASH = [
  [440, 956, 3], [430, 932, 3], [402, 874, 3], [393, 852, 3], [390, 844, 3], [428, 926, 3], [414, 896, 3], [375, 812, 3], [414, 896, 2], [375, 667, 2],
  [1032, 1376, 2], [1024, 1366, 2], [834, 1210, 2], [834, 1194, 2], [820, 1180, 2], [810, 1080, 2], [744, 1133, 2],
];

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: 'Beat Bogey · Free golf GPS that works with no signal',
  description: 'Free golf GPS that works with no signal: yardages, 3D holes, green slopes, scores and a handicap estimate. An open source alternative to 18Birdies.',
  alternates: { canonical: `${SITE}/` },
  openGraph: {
    siteName: 'Beat Bogey',
    title: 'Beat Bogey',
    description: 'Free golf GPS that works with no signal. Open source.',
    type: 'website',
    url: `${SITE}/`,
    images: [{ url: '/icons/share-1200x630.png', width: 1200, height: 630 }],
  },
  twitter: { card: 'summary_large_image' },
  icons: {
    icon: [{ url: '/favicon.ico', sizes: '32x32' }, { url: '/icons/favicon.svg', type: 'image/svg+xml' }],
    apple: '/icons/icon-180.png',
  },
  appleWebApp: {
    capable: true,
    title: 'Beat Bogey',
    startupImage: SPLASH.map(([w, h, x]) => ({
      url: `/splash/${w * x}x${h * x}.png`,
      media: `(device-width:${w}px) and (device-height:${h}px) and (-webkit-device-pixel-ratio:${x}) and (orientation:portrait)`,
    })),
  },
  other: { 'apple-mobile-web-app-capable': 'yes' }, // Next only writes the newer name, and iPhones before iOS 17.4 need this one
};

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" />
        <noscript><style>{'#start[hidden]{display:block!important}#start button{display:none}'}</style></noscript>
      </head>
      <body>{children}</body>
    </html>
  );
}
