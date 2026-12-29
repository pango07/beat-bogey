import type { ReactNode } from 'react';
import { CREDITS, PageLinks } from './links';

const SHOWS = [
  {
    title: 'Yardages you can read at a glance',
    text: [
      'Front, middle and back of every green, from where you’re standing. The middle number is huge on purpose, so you can read it in the sun and get on with it.',
      'Save a course once, on cellular or Wi-Fi, and it works with no signal at all.',
    ],
    picture: 'shots/hole.webp',
    alt: 'The hole screen: a 3D hole by the ocean with 106 yards to the middle of the green in very large type',
  },
  {
    title: 'Bring your friends',
    text: [
      'Add names and keep everyone’s score on one phone. It asks for each player as you walk off the green, even with no signal.',
      'Or share the round. Friends scan a square with their own phones and everybody sees the scores come in. Nobody needs an account.',
    ],
    picture: 'shots/friends.webp',
    alt: 'One scorecard for four friends, showing who leads and who won each hole',
  },
  {
    title: 'See the hole before you hit',
    text: [
      'Real ground, real slopes and real trees, built from public survey data. Turn it like a model, stand behind your ball, or switch to a flat yardage book.',
      'Tap anywhere to measure a shot. The club suggestion comes from the yardages you typed in.',
    ],
    picture: 'shots/behind.webp',
    alt: 'The view from behind the ball, with a target 225 yards away',
  },
  {
    title: 'Which way does it break?',
    text: [
      'Greens have a slope map measured from the air. Put the ball and the flag where they are, and it tells you how far, how much up or down, and which way the ground falls.',
    ],
    picture: 'shots/green.webp',
    alt: 'A green slope map with a putt laid out on it',
  },
  {
    title: 'You against Bogey, every hole',
    text: [
      'Golfers in the 1890s played an imaginary opponent called Bogey. Now you can too. Make par or better and you win the hole. Make bogey and it’s halved.',
      'Finish 1 up or better and you’ve probably just broken 90.',
    ],
    picture: 'shots/score.webp',
    alt: 'The scorecard, with the match against Bogey under it',
  },
];

const FEATURES: [name: string, what: ReactNode][] = [
  ['GPS yardages', 'Front, middle and back of the green.'],
  ['Works offline', 'Save a course once, then play it with no signal.'],
  ['3D holes', 'Three views, plus a flyover of every hole.'],
  ['Plays-like yardage', 'Uphill, downhill and wind, each shown on its own.'],
  ['Green slopes', 'Distance, rise and side tilt for your putt.'],
  ['Bunkers and water', 'How far to reach each one, and to carry it.'],
  ['Your clubs', 'Type in your yardages and get a club for each shot.'],
  ['Shot distances', 'It follows you from the tee. One tap at your ball measures the shot.'],
  ['Score keeping', 'One tap a hole, and it asks as you walk off the green.'],
  ['Handicap estimate', 'Unofficial, worked out from your own rounds.'],
  ['The Bogey match', 'And another one against your last round here.'],
  ['Leaderboards', 'Today, best rounds, hole records and birdies.'],
  ['Play with friends', 'Up to 8 players on one card. Join with a code, no account.'],
  ['Practice rounds', 'Walk any saved course from your couch.'],
  ['Tournament mode', 'Hides slopes, wind and club picks for events under the Rules.'],
  ['Course library', <><span id="landCount">Over 10,000 courses</span>, and more on the way.</>],
];

/** What, ours, theirs. `null` is something we don’t have. */
const VERSUS: [what: string, ours: string | null, theirs: string][] = [
  ['Price', 'Free', 'Free, or Premium at $9.99 a month or $99.99 a year'],
  ['Plays-like distance', 'Free', 'Premium'],
  ['Club suggestions', 'Free', 'Premium'],
  ['Green slope maps', 'Free, on nearly every course', 'Premium, where available'],
  ['Shot distances, with a tap at your ball', 'Free', 'Free'],
  ['Automatic shot tracking, strokes gained, swing video, watch app', null, 'Yes, mostly Premium'],
  ['Open source', 'Yes', 'No'],
];

function Hero() {
  return (
    <section id="hero">
      <div id="pitch">
        <h1><img src="brand/title.svg" alt="Beat Bogey" width={794} height={471} /></h1>
        <p className="line">Golf GPS that plays like a game.</p>
        <noscript><p>Turn on JavaScript in your browser to play.</p></noscript>
        <div className="go">
          <button id="goPlay" className="bb-btn bb-btn-primary">Just get playing</button>
          <button id="goUp" className="bb-btn">Create an account</button>
          <button id="goIn" className="bb-btn-quiet bb-btn">Log in</button>
        </div>
        <p id="guestNote">No account? Your scores stay in this browser. Some phones clear that after a week away, unless Beat Bogey is on your home screen.</p>
      </div>
      <div id="model">
        <img src="brand/hero.webp" alt="A golf hole as a small 3D model, with a pond along the left side" width={1029} height={1043} />
      </div>
      <a id="more" href="#land">See what it does</a>
    </section>
  );
}

function Versus() {
  return (
    <section id="versus">
      <h2>How it compares</h2>
      <table>
        <tbody>
          <tr><th /><th>Beat Bogey</th><th>18Birdies</th></tr>
          {VERSUS.map(([what, ours, theirs]) => (
            <tr key={what}><td>{what}</td><td className={ours ? undefined : 'no'}>{ours ?? 'Not in it'}</td><td>{theirs}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="fine">From 18Birdies’ own help pages on December 26, 2026. Beat Bogey isn’t connected with 18Birdies, and the name belongs to its owner.</p>
    </section>
  );
}

function Footer() {
  return (
    <footer>
      <p>Course shapes © <a href="https://www.openstreetmap.org/copyright" rel="noopener">{CREDITS.shapes}</a>{CREDITS.rest}</p>
      <p>The handicap here is an estimate for fun. It isn’t official and can’t be used where an official one is needed.</p>
      <p><PageLinks /> <a id="source" href="https://github.com/pango07/beat-bogey" rel="noopener">Source code</a></p>
    </footer>
  );
}

/** The first screen. In a browser, the landing page carries on below it. */
export function Start() {
  return (
    <main id="start" className="screen" hidden>
      <Hero />
      <div id="land">
        <section className="wide-text">
          <h2>The free, open source alternative to 18Birdies</h2>
          <p>No subscription, no ads and nothing locked. Open it in your browser, pick your course and play.</p>
        </section>
        {SHOWS.map(({ title, text, picture, alt }, i) => (
          <section key={title} className={i % 2 ? 'show flip' : 'show'}>
            <div>
              <h3>{title}</h3>
              {text.map((t) => <p key={t}>{t}</p>)}
            </div>
            <img src={picture} alt={alt} width={429} height={928} loading="lazy" />
          </section>
        ))}
        <section id="all">
          <h2>Everything in it</h2>
          <ul>{FEATURES.map(([name, what]) => <li key={name}><b>{name}</b>{what}</li>)}</ul>
        </section>
        <Versus />
        <section id="last">
          <img src="brand/ball.svg" alt="" width={150} height={150} />
          <h2>Go beat Bogey</h2>
          <button id="goPlay2" className="bb-btn bb-btn-primary">Just get playing</button>
        </section>
        <Footer />
      </div>
    </main>
  );
}
