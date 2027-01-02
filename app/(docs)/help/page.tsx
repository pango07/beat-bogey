import { Watched } from '../../../components/watched';
import { docMetadata } from '../metadata';

export const metadata = docMetadata({
  title: 'Help',
  description: 'How to record a shot, and where to write about a wrong yardage, a missing course, a forgotten password or a name that isn’t OK.',
  path: '/help',
});

export default function Help() {
  return (
    <>
      <h1>Need a hand with Beat Bogey?</h1>
      <p>Write to <a href="mailto:hello@beatbogey.com">hello@beatbogey.com</a>. Tell us the course, the hole and what phone you have, and a screenshot helps.</p>
      <h2>A yardage looks wrong</h2>
      <p>Check that location is on for Beat Bogey, and give it a few seconds in the open. If it’s still off, tell us the course and the hole.</p>
      <h2>How do I record a shot?</h2>
      <p>Hit it, walk to your ball, then tap Record shot. That measures it, and it asks which club you hit. The button is there from the tee until your ball is on the green. Wrong ball? Tap Undo next to it.</p>
      <p>Don’t see it? Turn on Measure my shots in Settings. In a practice round, drag the blue dot to where your ball would be. Practice shots aren’t kept.</p>
      <h2>Your course isn’t there</h2>
      <p>Search for it in the course list and tap Request. If you want, leave your email there and we’ll write once, when it’s in.</p>
      <h2>You forgot your password</h2>
      <p>Tap Log in, then “Forgot your password?”</p>
      <h2>Someone’s name isn’t OK</h2>
      <p>Send us the name and the course, and we’ll look at it.</p>
      <h2>You want your account gone</h2>
      <p>Open You, tap your name, then Delete my account.</p>
      <Watched />
    </>
  );
}
