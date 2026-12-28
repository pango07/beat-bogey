import { AppScreens } from '../../../components/app-screens';
import { Run } from '../../../lib/testing/run';

export const metadata = { title: 'Golf GPS, fake GPS test' };

/** What it can do is written at the top of lib/testing/gps.ts. */
export default function Page() {
  return <><AppScreens /><Run test="gps" /></>;
}
