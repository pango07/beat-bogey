'use client';
import { useEffect } from 'react';

const page = typeof window === 'undefined' ? null : import('../../../lib/ui/putting.ts');
let on = false;

export function Boot() {
  useEffect(() => {
    if (on) return; // React runs this twice in development
    on = true;
    page?.then(({ start }) => start());
  }, []);
  return null;
}
