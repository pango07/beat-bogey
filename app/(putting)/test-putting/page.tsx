import { PuttingPage } from '../../../components/putting';
import { Run } from '../../../lib/testing/run';
import '../../(app)/test-count/test-count.css';

export const metadata = { title: 'What the putting page counts, test' };

/** The page with made-up IDs: it shows what PostHog and Meta would get, and sends nothing. What it can do is written at the top of lib/testing/count.ts. */
export default function Page() {
  return <><PuttingPage /><Run test="count" /></>;
}
