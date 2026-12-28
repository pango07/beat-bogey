import { AppScreens } from '../../../components/app-screens';
import { Run } from '../../../lib/testing/run';
import './test-count.css';

export const metadata = { title: 'What gets counted, test' };

/** What it can do is written at the top of lib/testing/count.ts. */
export default function Page() {
  return <><AppScreens /><Run test="count" /></>;
}
