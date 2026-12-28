import type { ReactNode } from 'react';
import '../../styles/tokens.css';
import '../../styles/components.css';
import '../../styles/app.css';

export { viewport } from '../site';

/** Help, privacy and terms: a page of text under the logo. */
export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="doc">
        <header><a href="./"><img src="brand/logo-line.svg" alt="Beat Bogey" width={1419} height={229} /></a></header>
        <main>{children}</main>
      </body>
    </html>
  );
}
