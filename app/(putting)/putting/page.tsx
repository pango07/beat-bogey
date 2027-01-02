import type { Metadata } from 'next';
import { PuttingPage } from '../../../components/putting';
import { SITE } from '../../site';
import { Boot } from './boot';

const title = 'Rained out? Putt a real ball at home | Beat Bogey';
const description = 'Putt a real ball across your floor. Beat Bogey’s camera tracks your speed and line, then rolls it on a real course green. Free in the iPhone beta.';
const image = { url: '/icons/share-putting.jpg', width: 1200, height: 630, alt: 'Rained out? Putt a real ball at home. The putting screen of the Beat Bogey iPhone app.' };

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title,
  description,
  alternates: { canonical: `${SITE}/putting` },
  openGraph: { siteName: 'Beat Bogey', title, description, url: `${SITE}/putting`, type: 'website', images: [image] },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
  icons: { icon: [{ url: '/favicon.ico', sizes: '32x32' }, { url: '/icons/favicon.svg', type: 'image/svg+xml' }], apple: '/icons/icon-180.png' },
};

export default function Page() {
  return <><PuttingPage /><Boot /></>;
}
