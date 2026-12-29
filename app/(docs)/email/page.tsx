import { docMetadata } from '../metadata';
import { TakeBack } from './take-back';

export const metadata = docMetadata({
  title: 'Your email address',
  description: 'Take back the email address you left when you requested a course.',
  path: '/email',
});

/** Where the link at the end of an email about a course goes. server/courseMail.ts */
export default function Email() {
  return (
    <>
      <h1>Take back your email address</h1>
      <TakeBack />
      <p className="fine">Something else? Write to <a href="mailto:hello@beatbogey.com">hello@beatbogey.com</a>. <a href="privacy#requests">What we keep</a></p>
    </>
  );
}
