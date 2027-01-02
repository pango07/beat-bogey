import { Watched } from '../../../components/watched';
import { docMetadata } from '../metadata';

export const metadata = docMetadata({
  title: 'Terms',
  description: 'Beat Bogey is free. What we ask in return, and what we can’t promise.',
  path: '/terms',
});

export default function Terms() {
  return (
    <>
      <h1>Terms</h1>
      <p className="fine">In effect from December 25, 2026</p>
      <p>Beat Bogey is free. Here’s what we ask in return, and what we can’t promise. By using it, you agree to this. If you don’t, please don’t use it.</p>
      <h2>The numbers are estimates</h2>
      <p>Yardages, pars, slopes, wind and club picks come from public maps, public data and your device’s GPS. Any of them can be wrong or out of date. Look up, trust your eyes, and don’t hit until the group ahead is clear.</p>
      <h2>The handicap is unofficial</h2>
      <p>It’s an estimate from the scores you type in. No golf body issues or checks it, and it can’t be used where an official one is needed.</p>
      <h2>Playing under the Rules</h2>
      <p>Turn on tournament mode for events under the Rules of Golf, and check with the committee. You’re responsible for what you use on the course.</p>
      <h2>Your account</h2>
      <p>You need to be 13 or older to have one. Use your own name or a nickname that won’t offend anyone. Keep your password to yourself. Don’t try to break in, overload the site or post scores that aren’t yours. We can remove an account that does. You can delete yours whenever you like.</p>
      <p>What we keep, and who sees it, is on the <a href="privacy">privacy page</a>.</p>
      <h2>No warranty</h2>
      <p>Beat Bogey comes as it is, with no promise that it will always work or keep your scores forever. We can change it or stop running it. As far as the law allows, we aren’t liable for losses or injuries from using it. If the law where you live gives you rights that can’t be signed away, you keep them.</p>
      <h2>The code and the maps</h2>
      <p>The code is <a href="https://github.com/pango07/beat-bogey" rel="noopener">open source</a>, under the license that comes with it. The course shapes come from OpenStreetMap and stay under <a href="https://www.openstreetmap.org/copyright" rel="noopener">its open license</a>. The Beat Bogey name and logo aren’t part of either.</p>
      <h2>Changes</h2>
      <p>If these terms change, the date at the top changes with them.</p>
      <h2>Questions</h2>
      <p>Write to <a href="mailto:hello@beatbogey.com">hello@beatbogey.com</a>.</p>
      <Watched />
    </>
  );
}
