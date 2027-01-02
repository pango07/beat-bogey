'use client';
import { useEffect } from 'react';
import { Cookies } from './cookies';

/** On help, privacy and terms: counts the visit and may record it, like the app does (lib/ui/count.ts), with the same banner. Not on /email, whose address belongs to one person. */
export function Watched() {
  useEffect(() => { import('../lib/ui/count.ts').then(({ start, watching }) => { start(); watching('page'); }); }, []);
  return <Cookies />;
}
