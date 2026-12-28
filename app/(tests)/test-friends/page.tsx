import { Run } from '../../../lib/testing/run';
import './test-friends.css';

export const metadata = { title: 'Friends, three phones' };

/** What it can do is written at the top of lib/testing/friends.ts. */
export default function Page() {
  return <><div id="phones" /><pre id="log" /><Run test="friends" /></>;
}
