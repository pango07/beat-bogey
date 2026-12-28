import { AppScreens } from '../../components/app-screens';
import { SITE } from '../site';
import { Boot } from './boot';

export default function App() {
  return (
    <>
      {/* Written out, because Next's metadata leaves off the last slash and this is the address search engines already have. */}
      <link rel="canonical" href={`${SITE}/`} />
      <meta property="og:url" content={`${SITE}/`} />
      <AppScreens />
      <Boot />
    </>
  );
}
