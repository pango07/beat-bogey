import { BETA } from '../lib/core/beta.ts';
import { path, qr } from '../lib/core/qr.ts';
import { SITE } from '../app/site';
import { Cookies } from './cookies';

// The page an ad for putting at home opens, at /putting. lib/ui/putting.ts counts the taps and fits it to the phone. docs/PUTTING.md
// How to set up comes from the app (build 8: the phone flat over the ball, 2 feet up). Change both together.

/** One link for every button. Without it there's nothing to join, so there are no buttons. A private copy shows them, and says why they stay here. */
const LINK = BETA.link || (BETA.test ? '#get' : '');
/** For a computer: the phone that scans it lands back on this page, where the button works. */
const SCAN = path(qr(`${SITE}/putting?utm_source=qr&utm_medium=desktop&utm_campaign=beatbogey_socal_rain`)!);

const STEPS: [title: string, text: string][] = [
  ['Phone flat, still.', 'Lay your iPhone flat over the ball, 2 feet up, with the camera end toward you. A low tripod works. Tap the ball on the screen and wait for Ready.'],
  ['Putt across your floor.', 'A white ball on a darker floor works best. Putt straight across, the way the arrow points. Aim on the screen, not the floor.'],
  ['Watch it roll on the green.', 'The camera reads your speed and line, and the ball rolls on a real course green, slopes, break and all.'],
];

const NEEDS = ['An iPhone with iOS 18 or newer', 'A putter and a white ball', 'About 6 feet of floor', 'A low tripod, to hold the phone over the ball'];

const MODES: [name: string, what: string][] = [
  ['Course greens', 'Putt out all 18 on real greens, break and all.'],
  ['Practice green', 'Pick the slope and the length, 3 to 50 feet, and learn the break.'],
  ['2-putt and 3-putt games', 'Quick games against the green.'],
  ['Play friends', 'Same greens, fewest putts wins.'],
  ['Just my numbers', 'Speed, start line, path and face, no green.'],
  ['Hands free', 'Say “Hey Sim” to control it.'],
];

/** The slug is what gets counted when someone opens it: 20 lowercase letters at most (clean() in lib/ui/count.ts). */
const FAQ: [slug: string, question: string, answer: string][] = [
  ['what_is_testflight', 'What is TestFlight?', 'Apple’s free app for trying apps before they reach the App Store. Beat Bogey is in private beta there. Install TestFlight, accept the invite, install Beat Bogey. Two minutes, tops.'],
  ['is_it_free', 'Is it really free?', 'Putting is free for everybody during the beta. It will cost extra later, and I will say so plainly when it does. The golf GPS is $0, no ads, no subscription, no account needed.'],
  ['what_ball', 'What ball do I need?', 'A white ball on a darker floor works best. The camera needs to see it clearly. On a light carpet, tap your ball in the camera picture and it stays on it.'],
  ['how_much_room', 'How much room do I need?', 'About 6 feet of floor. The phone lies flat, 2 feet above the ball, looking straight down at it. A low tripod works.'],
  ['does_it_record', 'Does the camera record me?', 'No. Pictures are looked at and let go. None of them are saved, and none of them leave your phone.'],
  ['android', 'I am on Android. Can I putt?', 'Not yet, putting is iPhone only. The free golf GPS works in your browser on Android, same yards, green slopes and scorecard.'],
  ['where_in_the_app', 'Where is putting in the app?', 'Open Beat Bogey, go to Simulator, then Putting. Lay the phone flat over the ball, wait for Ready, putt straight across.'],
];

/** Same tab on purpose: the browsers inside Instagram and Facebook handle that better. */
const Get = ({ at }: { at: 'hero' | 'sticky' | 'directions' }) => <a className="cta" href={LINK} data-get={at}>Get the free iPhone beta</a>;

/** For Android, where there's no putting yet. */
const Browser = ({ at }: { at: string }) => (
  <div className="android">
    <p>Putting is iPhone only for now. The free golf GPS works in your browser, no download.</p>
    <a className="cta" href="/" data-web={at}>Open the free golf GPS</a>
  </div>
);

function Hero() {
  return (
    <section id="top">
      <div className="say">
        <p className="brow">For iPhone golfers</p>
        <h1>Rained out? Putt a real ball at home.</h1>
        <p className="sub">Set your phone over the ball, putt across your floor. Beat Bogey’s camera tracks your speed and line, then rolls it on a real course green.</p>
        <Browser at="hero" />
        {LINK ? (
          <div className="join">
            <Get at="hero" />
            <p className="small">Free in the beta. TestFlight is Apple’s app for trying apps early. Needs iOS 18 or newer.</p>
            <p className="small old" hidden>This iPhone looks like it’s on an older iOS. Update it first, in Settings, then General.</p>
          </div>
        ) : <p className="small">The iPhone beta isn’t open on this copy of Beat Bogey.</p>}
      </div>
      <figure>
        <img src="/shots/putting.webp" alt="Putting in the iPhone app. A small camera picture, top left, shows a golf ball on carpet with a ring around it. Behind it is hole 4’s green, with a 6 foot putt to the flag and arrows for the slope." width={600} height={1301} fetchPriority="high" />
        <figcaption>The small picture is your real floor. The green is where your putt rolls.</figcaption>
      </figure>
    </section>
  );
}

function Directions() {
  return (
    <section id="get">
      <div>
        <h2>How to get it</h2>
        <ol>
          <li>Tap the button. It opens TestFlight, Apple’s free app for trying apps before they launch.</li>
          <li>No TestFlight yet? Install it first, on cellular or Wi-Fi, it takes a minute. Then come back and tap the button again.</li>
          <li>Tap Accept, then Install. Beat Bogey lands on your home screen like any other app.</li>
          <li>Open Beat Bogey, go to Simulator, then Putting.</li>
          <li>Lay the phone flat over your ball, 2 feet up, camera end toward you. Tap the ball, wait for Ready, then putt across.</li>
        </ol>
      </div>
      <div className="join">
        <div className="scan">
          <svg viewBox={`0 0 ${SCAN.size} ${SCAN.size}`} role="img" aria-label="Code to scan with an iPhone’s camera" shapeRendering="crispEdges"><path d={SCAN.d} /></svg>
          <p>On a computer? Point your iPhone camera at this.</p>
        </div>
        <Browser at="directions" />
        {LINK && <Get at="directions" />}
        {!BETA.link && BETA.test && <p className="private" role="note">This is a private copy, so the button has no TestFlight link yet. On beatbogey.com it opens the invite.</p>}
        <p className="small">Beta full or link dead? Email <a href="mailto:hello@beatbogey.com">hello@beatbogey.com</a> and I will sort you out.</p>
      </div>
    </section>
  );
}

export function PuttingPage() {
  return (
    <>
      <header>
        <img src="/brand/logo-line.svg" alt="Beat Bogey" width={1419} height={229} />
        <p>Free in the iPhone beta</p>
      </header>
      <main id="putting">
        <Hero />
        <section id="how">
          <h2>How it works</h2>
          <ol>{STEPS.map(([title, text], i) => <li key={title}><b aria-hidden="true">{i + 1}</b><div><h3>{title}</h3><p>{text}</p></div></li>)}</ol>
        </section>
        <section id="what">
          <div>
            <h2>What you need</h2>
            <ul className="ticks">{NEEDS.map((n) => <li key={n}>{n}</li>)}</ul>
          </div>
          <div>
            <h2>What you can play</h2>
            <ul className="modes">{MODES.map(([name, what]) => <li key={name}><b>{name}</b>{what}</li>)}</ul>
          </div>
        </section>
        <section id="plain">
          <p><b>Your camera pictures are looked at and let go.</b> None of them are saved, and none of them leave your phone.</p>
          <p><b>Putting is free for everybody during the beta.</b> It will cost extra later. The golf GPS stays $0, no ads, no subscription.</p>
        </section>
        <Directions />
        <section id="faq">
          <h2>Questions</h2>
          <div>{FAQ.map(([slug, q, a]) => <details key={slug} data-slug={slug}><summary>{q}</summary><p>{a}</p></details>)}</div>
        </section>
      </main>
      <footer>
        <img src="/brand/logo-line.svg" alt="Beat Bogey" width={1419} height={229} loading="lazy" />
        <p>Just want the free golf GPS? <a href="/" data-web="footer">It works in your browser.</a></p>
        <p className="links"><a href="/privacy">Privacy</a> <a href="/terms">Terms</a> <a href="mailto:hello@beatbogey.com">hello@beatbogey.com</a></p>
      </footer>
      {LINK && <div id="stick" hidden><Get at="sticky" /></div>}
      <Cookies taped={false} />
    </>
  );
}
