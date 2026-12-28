'use client';
import { useEffect } from 'react';

const TESTS = {
  gps: () => import('./gps.ts'), count: () => import('./count.ts'), phone: () => import('./phone.ts'),
  friends: () => import('./friends.ts'), frames: () => import('./frames.ts'), live: () => import('./live.ts'),
};
let on = false;

/** Runs one of the test pages. The ones that show the app set up their pretend phone first and then start it themselves. */
export function Run({ test }: { test: keyof typeof TESTS }) {
  useEffect(() => {
    if (on) return;
    on = true;
    TESTS[test]().then(({ run }) => run());
  }, [test]);
  return null;
}
