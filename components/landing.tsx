import { BETA, has, soon } from '../lib/core/beta.ts';
import { CREDITS, PageLinks } from './links';

/** Without the TestFlight link there's no iPhone app to offer, so the page is only about the website: docs/BETA.md. */
const APP = !!(BETA.link || BETA.test);

/** One hole, from the tee to the green. A number is what's left to the middle, and each is on the screen beside it. */
const STOPS: { left: string; title: string; text: string; beta?: boolean; app?: [string, string]; web?: [string, string] }[] = [
  {
    left: '521', title: 'On the tee', text: 'Pick your course, your tees and who’s playing. Save it before you go, on cellular or Wi-Fi.',
    app: ['app-setup', 'Setting up a round: the course, the holes, the tees and who’s playing'], web: ['plan', 'A par 5 with the plan over the yardages: driver, 5 iron, pitching wedge'],
  },
  {
    left: '285', title: 'Down the fairway', text: 'Every bunker, every pond, and the yards to carry them. Spin the hole in 3D to see what’s hiding.',
    app: ['app-3d', 'A par 5 in 3D, with 285 yards to the middle of the green'], web: ['behind', 'The view from behind the ball, with a target 225 yards away'],
  },
  {
    left: '223', title: 'No signal', text: 'Doesn’t matter. The hole and the yards are already on your phone.',
    app: ['app-photo', 'A real photo of a par 4 with no connection, and 223 yards to the middle of the green'], web: ['hole', 'A 3D hole by the ocean, with the yards to the middle of the green in very large type'],
  },
  {
    left: '63', title: 'Walking up', beta: true, text: 'Leave the phone in your pocket. Front, middle and back sit on your Lock Screen.',
    app: ['beta-lock', 'A locked iPhone with 52, 63 and 74 yards to the front, middle and back of the green'],
  },
  {
    left: '32 ft', title: 'On the green', text: 'See which way it falls before you putt.',
    app: ['green', 'A green slope map with a 32 foot putt laid out on it'], web: ['green', 'A green slope map with a 32 foot putt laid out on it'],
  },
];

const FEATURES: [name: string, what: string][] = [
  ['GPS yardages', 'Get the front, middle and back of the green.'],
  ['Works offline', 'Save a course once, then play it with no signal.'],
  ['3D holes', 'Pick from three views, or fly over the hole.'],
  ['Plays-like yardage', 'See what the hill and the wind add, each on its own.'],
  ['Green slopes', 'See the distance, the climb and the tilt of your putt.'],
  ['Game plan', 'Know which clubs to hit, from tee to green.'],
  ['Bunkers and water', 'Know how far it is to reach them, and to clear them.'],
  ['Your clubs', 'Type in your yardages and get a club for each shot.'],
  ['Shot distances', 'Tap once at your ball and see how far you hit it.'],
  ['Your real distances', 'Find out how far each club really goes.'],
  ['Where your shots finish', 'Learn which side you miss on, hole by hole.'],
  ['Score keeping', 'Tap once a hole. It asks as you walk off the green.'],
  ['Round recap', 'See where the strokes went and what to work on.'],
  ['Handicap estimate', 'Watch it move with every round. It’s unofficial.'],
  ['The Bogey match', 'Play Bogey, and your own last round here.'],
  ['Leaderboards', 'Go after best rounds, hole records and birdies.'],
  ['Play with friends', 'Up to 8 players on one card. Join with a code, no account.'],
  ['Practice rounds', 'Walk any saved course from your couch.'],
  ['Tournament mode', 'Hides slopes, wind and club picks for events under the Rules.'],
  ['Your tees', 'Pick a color, and every yardage goes from there.'],
  ['Course library', 'Over 10,000 courses. Yours isn’t in it? Ask for it.'],
];

/** What, ours, theirs. `null` is something we don’t have. */
const VERSUS: [what: string, ours: string | null, theirs: string][] = [
  ['Price', 'Free', 'Free, or Premium at $9.99 a month or $99.99 a year'],
  ['Plays-like distance', 'Free', 'Premium'],
  ['Club suggestions', 'Free', 'Premium'],
  ['Green slope maps', 'Free, on nearly every course', 'Premium, where available'],
  ['Shot distances, with a tap at your ball', 'Free', 'Free'],
  ['Automatic shot tracking, strokes gained, swing video, watch app', null, 'Yes, mostly Premium'],
  ['Open source', 'The website is', 'No'],
];

/** The yards drawn over the hole from above. Same shape as the photo, so both crop the same way at any size. */
function Yards() {
  const tag = (x: number, y: number, t: string, dark?: boolean) => {
    const w = t.length * 11 + 22;
    return <g key={t}><rect x={x - w / 2} y={y - 19} width={w} height={38} rx={8} fill={dark ? '#0b1f17' : '#fff6d6'} stroke="#0b1f17" strokeWidth={2} /><text x={x} y={y + 9} textAnchor="middle" style={{ fontSize: dark ? 22 : 26 }} fill={dark ? '#fff' : '#0b1f17'}>{t}</text></g>;
  };
  return (
    <svg className="yards" viewBox="0 0 1440 810" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d="M809 309A437 437 0 0 0 827 499M1036 357A218 218 0 0 0 1040 451" className="arc" />
      <text x={832} y={300} style={{ fontSize: 20 }} fill="#fff">100</text><text x={1046} y={347} style={{ fontSize: 20 }} fill="#fff">50</text>
      <path d="M590 384L1254 405V353" className="line" />
      <circle cx={590} cy={384} r={17} fill="#fff" /><circle cx={590} cy={384} r={11} fill="#1667c7" /><circle cx={1254} cy={405} r={7} fill="#fff" />
      <path d="M1254 351l34 13l-34 13z" fill="#ff5b1f" />
      {[tag(1158, 362, '133'), tag(1346, 405, '171'), tag(792, 455, 'Sand 47', true), tag(1052, 503, 'Water 116', true)]}
      <text x={232} y={352} style={{ fontSize: 200 }} letterSpacing={-4} fill="#fff">152</text>
      <text x={482} y={315} className="words">yards to</text><text x={482} y={343} className="words">the middle</text>
    </svg>
  );
}

/** The same shot on a phone, drawn over the green end of the long hole. */
function YardsPhone() {
  const tag = (x: number, y: number, t: string) => (
    <g key={t}><rect x={x - 22} y={y - 16} width={44} height={31} rx={7} fill="#fff6d6" stroke="#0b1f17" strokeWidth={2} /><text x={x} y={y + 7.5} textAnchor="middle" style={{ fontSize: 22 }} fill="#0b1f17">{t}</text></g>
  );
  return (
    <svg className="yards" viewBox="0 0 390 686" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <path d="M232 268L176 106V72" className="line" />
      <circle cx={232} cy={268} r={14} fill="#fff" /><circle cx={232} cy={268} r={9} fill="#1667c7" /><circle cx={176} cy={106} r={5.5} fill="#fff" />
      <path d="M176 70l24 9.500l-24 9.500z" fill="#ff5b1f" />
      {[tag(232, 146, '133'), tag(124, 104, '171')]}
      <text x={19} y={226} style={{ fontSize: 118 }} letterSpacing={-2} fill="#fff">152</text>
      <text x={21} y={252} className="words" style={{ fontSize: 17 }}>yards to the middle</text>
    </svg>
  );
}

/** The first screen. The hole from above with your yards on it, on every size. A phone gets the green end of a long hole, so it fits. */
function Hero() {
  return (
    <section id="hero">
      <header>
        <img src="brand/logo-line.svg" alt="Beat Bogey" width={1419} height={229} />
        <nav>
          <a href="#stops">On the course</a>{APP && <a href="#indoors">At home</a>}<a href="#free">What’s free</a>
          <button id="goIn">Log in</button>
        </nav>
      </header>
      <div id="scene">
        <div className="wide-scene">
          <img src="shots/above.webp" alt="A golf hole from straight above, with the yards from the fairway to the green drawn on it" width={2000} height={1125} loading="lazy" />
          <Yards />
        </div>
        <div className="tall-scene">
          <img src="shots/above-phone.webp" alt="A golf hole from straight above, with the yards from the fairway to the green drawn on it" width={1024} height={1800} loading="lazy" />
          <YardsPhone />
        </div>
      </div>
      <div id="pitch">
        <h1>See every yard before you swing</h1>
        <p className="line"><b>Beat Bogey is a free golf GPS for your phone.</b> Over 10,000 courses, and it works with no signal.</p>
        <noscript><p>Turn on JavaScript in your browser to use it.</p></noscript>
      </div>
      <div className="go">
        <button id="goApp" className="bb-btn bb-btn-primary" hidden>Join the free iPhone beta</button>
        <a className="toCode bb-btn bb-btn-primary" href="#ways" hidden>Join the free iPhone beta</a>
        <button id="goPlay" className="bb-btn bb-btn-primary">Use it in your browser</button>
        <button id="goUp">Create a free account</button>
        <p id="guestNote">No account? Your scores stay in this browser. Some phones clear that after a week away, unless Beat Bogey is on your home screen.</p>
      </div>
    </section>
  );
}

/** The hole from the first tee to the last putt, one stop at a time. */
function Walk() {
  return (
    <section id="stops">
      <h2>First tee to last putt</h2>
      <div className="hole">
      <div className="strip">
        <picture><source media="(min-width:900px)" srcSet="shots/hole-tall.webp" /><img src="shots/hole-phone.webp" alt="" width={460} height={4096} loading="lazy" /></picture>
      </div>
      <ol>
        {STOPS.map(({ left, title, text, beta, app, web }) => {
          const show = APP ? app : web;
          return show && (
            <li key={title}>
              <div className="words"><h3>{title}</h3><p>{text}</p>{beta && <i className="beta">In the iPhone beta{soon('lock') && '. Wind and Record shot are coming next'}</i>}</div>
              <b className="left">{left}</b>
              <img src={`shots/${show[0]}.webp`} alt={show[1]} width={600} height={1302} loading="lazy" />
            </li>
          );
        })}
      </ol>
      </div>
    </section>
  );
}

const Pair = ({ a, b }: { a: [string, string]; b: [string, string] }) => (
  <div className="duo">{[a, b].map(([name, alt]) => <img key={name} src={`shots/${name}.webp`} alt={alt} width={600} height={1302} loading="lazy" />)}</div>
);

function Card() {
  return (
    <section id="oneCard">
      <div>
        <h2>Then mark the card</h2>
        <p>Up to 8 players on one card, and nobody needs an account. When you’re done, see where the strokes went and what to work on.</p>
        <ul className="lines">
          <li><b>Your real distances</b><span>learned from shots you hit</span></li>
          <li><b>A plan for each hole</b><span>built on those distances</span></li>
          <li><b>Handicap estimate</b><span>from the rounds you finish</span></li>
          <li><b>The Bogey match</b><span>win a hole with par or better</span></li>
        </ul>
      </div>
      <Pair a={['friends', 'One scorecard for four friends, showing who leads']} b={APP ? ['app-score', 'Tapping in a score on hole 2, two up on Bogey'] : ['score', 'The scorecard, with the match against Bogey under it']} />
    </section>
  );
}

/** Only in the iPhone app. */
function Indoors() {
  return (
    <section id="indoors">
      <div>
        <i className="soon">{soon('home') ? 'Coming next in the iPhone beta' : 'In the iPhone beta'}</i>
        <h2>Keep playing at home</h2>
        <p>Play more than 9,000 real courses on your iPhone, or hit the driving range.{has('r10') ? ' Connect a Garmin R10 and hit real balls.' : has('quiet') ? '' : ' We’re working on connecting a Garmin R10, so you can hit real balls.'}</p>
        {(has('r10') || !has('quiet')) && <p className="fine">Garmin and Approach are Garmin’s trademarks. Garmin has no part in Beat Bogey.</p>}
      </div>
      <Pair a={['beta-sim', 'A simulator round on a par 3']} b={['beta-range', 'The driving range, with a flag at 250 yards']} />
    </section>
  );
}

function Ways() {
  return (
    <section id="ways">
      <h2>Two ways to use it. Both cost $0.</h2>
      <div className="two">
        <div>
          <h3>iPhone app <i className="beta">Beta</i></h3>
          <p>It isn’t in the App Store yet. You’re invited to the private beta on TestFlight, Apple’s app for trying apps early.</p>
          <ul>
            <li>Yards on your Lock Screen</li>
            <li>A real photo of the hole, saved with most US courses</li>
            <li>Rounds at home{soon('home') ? <b> (coming next)</b> : has('r10') && ', with or without a Garmin R10'}</li>
          </ul>
          <button className="getApp bb-btn bb-btn-primary" hidden>Join the free iPhone beta</button>
          <div className="scan" hidden><span id="appCode" /><p><b>Join with your iPhone’s camera</b>The beta needs iOS 18 or newer.</p></div>
          <p className="needs" hidden>The beta needs an iPhone with iOS 18 or newer.</p>
        </div>
        <div>
          <h3>In your browser</h3>
          <p>A quick round, or an Android phone or tablet.</p>
          <ul>
            <li>Nothing to download from a store</li>
            <li>Same yards, on a drawn map</li>
            <li>Scores, friends and green slopes too</li>
          </ul>
          <button className="goWeb bb-btn">Use it in your browser</button>
        </div>
      </div>
    </section>
  );
}

function Free() {
  return (
    <section id="free">
      <div><b className="zero">$0</b><p>No ads, no paid tier, no account needed.</p></div>
      <div>
        <ul className="lines">
          <li><b>Front, middle and back</b><span>from where you stand</span></li>
          <li><b>Bunkers and water</b><span>yards to reach and to carry</span></li>
          <li><b>Wind and hills</b><span>what the shot really plays</span></li>
          <li><b>Green slopes</b><span>which way your putt falls</span></li>
          <li><b>Tournament mode</b><span>hides what the rules don’t allow</span></li>
          <li><b id="landCount">Over 10,000 courses</b><span>ask for yours if it’s missing</span></li>
        </ul>
        <details id="all">
          <summary>See everything you get</summary>
          <ul>{FEATURES.map(([name, what]) => <li key={name}><b>{name}</b>{what}</li>)}</ul>
        </details>
        <details id="versus">
          <summary>How it compares with 18Birdies</summary>
          <Versus />
        </details>
      </div>
    </section>
  );
}

function Versus() {
  return (
    <>
      <table>
        <tbody>
          <tr><th /><th>Beat Bogey</th><th>18Birdies</th></tr>
          {VERSUS.map(([what, ours, theirs]) => (
            <tr key={what}><td>{what}</td><td className={ours ? undefined : 'no'}>{ours ?? 'Not in it'}</td><td>{theirs}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="fine">From 18Birdies’ own help pages on December 26, 2026. Beat Bogey isn’t connected with 18Birdies, and the name belongs to its owner.</p>
    </>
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
        <Walk />
        <Card />
        {APP && <Indoors />}
        {APP && <Ways />}
        <Free />
        <section id="last">
          <h2>See you on the first tee.</h2>
          <button className="getApp bb-btn" hidden>Join the free iPhone beta</button>
          <button id="goPlay2" className="bb-btn">Use it in your browser</button>
        </section>
        <Footer />
      </div>
    </main>
  );
}
