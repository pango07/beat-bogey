import { Run } from '../../../lib/testing/run';
import './test-frames.css';

export const metadata = { title: 'Screen sizes, side by side' };

/** What it can do is written at the top of lib/testing/frames.ts. */
export default function Page() {
  return <><div id="f" aria-hidden="true" /><pre id="o">waiting</pre><Run test="frames" /></>;
}
