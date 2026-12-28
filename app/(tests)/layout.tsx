import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Beat Bogey, tests' };

/** Test pages that aren't the app itself. */
export default function TestLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
