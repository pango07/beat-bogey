import { Run } from '../../../lib/testing/run';

export const metadata = { title: 'Accounts, live check' };

/** What it can do is written at the top of lib/testing/live.ts. */
export default function Page() {
  return <><pre id="log">Running…</pre><Run test="live" /></>;
}
