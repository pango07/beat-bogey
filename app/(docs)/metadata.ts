import type { Metadata } from 'next';
import { SITE } from '../site';

export const docMetadata = ({ title, description, path }: { title: string; description: string; path: `/${string}` }): Metadata => ({
  title: `${title} · Beat Bogey`,
  description,
  alternates: { canonical: SITE + path },
  icons: { icon: { url: '/icons/favicon.svg', type: 'image/svg+xml' } },
});
