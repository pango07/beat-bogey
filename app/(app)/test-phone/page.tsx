import { AppScreens } from '../../../components/app-screens';
import { Run } from '../../../lib/testing/run';

export const metadata = { title: 'Home screen guide, test' };

/** What it can do is written at the top of lib/testing/phone.ts. */
export default function Page() {
  return <><AppScreens /><Run test="phone" /></>;
}
