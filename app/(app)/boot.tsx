'use client';
import { useEffect } from 'react';

// Fetched as soon as this file runs, so it’s usually here by the time React is ready.
const app = typeof window === 'undefined' ? null : import('../../lib/ui/app.ts');
let on = false;

/** Starts the app once React has taken over the page. From there lib/ui runs the screens itself, and React doesn’t draw them again. */
export function Boot() {
  useEffect(() => {
    if (on) return; // React runs this twice in development
    on = true;
    app?.then(({ start }) => start());
  }, []);
  return null;
}
