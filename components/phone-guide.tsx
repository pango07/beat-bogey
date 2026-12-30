import { has, soon, type Part } from '../lib/core/beta.ts';

/** From the app itself: file, name, what's in it, and what a build has to have for it (lib/core/beta.ts). */
const PICTURES: [file: string, name: string, alt: string, needs?: Part, note?: [Part, string]][] = [
  ['app-photo', 'GPS on a photo', 'A photo of the hole from above, where you are, and 223 yards to the middle of the green'],
  ['app-3d', 'GPS in 3D', 'The hole in 3D, with 285 yards to the middle of the green'],
  ['beta-lock', 'Lock Screen', 'Yards to the green on a locked iPhone', undefined, ['lock', 'Record shot is next']],
  ['beta-sim', 'Simulator', 'A simulator round, with the carry and height of the last shot', 'home'],
  ['beta-range', 'Driving range', 'The driving range, with a flag at 250 yards', 'home'],
  ['beta-shots', 'Your shots', 'Where twelve tee shots finished on one hole, over a photo of it', 'shots'],
];
type Extra = { name: string; what: string; needs?: Part };
const EXTRAS: Extra[] = [
  { name: 'Find yourself on the hole', what: 'See it from above, with your yards to the green, the bunkers and the water.' },
  { name: 'Get your yards without unlocking', what: 'Front, middle and back, right on your Lock Screen.' },
  { name: 'Record your drive from the Lock Screen', what: 'Tap once at your ball and see how far you hit it.', needs: 'lock' },
  { name: has('r10') ? 'Tee off in your garage with a Garmin R10' : 'Tee off in your garage', what: `Play more than 9,000 real courses as a simulator.${has('r10') ? ' The R10 connects to your iPhone over Bluetooth. Don’t have one? Hit a made-up shot.' : has('quiet') ? '' : ' We’re working on connecting a Garmin R10.'}`, needs: 'home' },
  { name: 'Warm up on the range', what: 'Go for closest to the pin or longest drive, or just hit balls.', needs: 'home' },
  { name: 'Keep up with your friends', what: 'With a free account, add them by code, see the rounds they show you, and play against one.', needs: 'friends' },
  { name: 'Relive your best drives', what: 'See where every tee shot finished, on a photo of the real hole.', needs: 'shots' },
];
const extra = ({ name, what }: Extra) => <li key={name}><b>{name}</b>{what}</li>;

/** Putting the app on the phone’s home screen. lib/ui/phone.ts fills it in for the phone it’s on. */
export function PhoneGuide() {
  return (
    <main id="phone" className="screen" hidden>
      <div id="phoneIn">
        <section id="phoneOffer">
          <h1 className="bb-title" tabIndex={-1}>Put Beat Bogey on your phone</h1>
          <div className="pair" aria-hidden="true">
            <figure className="web"><span><img src="shots/hole.webp" alt="" /><i /><u>beatbogey.com</u></span><figcaption>Now</figcaption></figure>
            <figure><span><img src="shots/hole.webp" alt="" /></span><figcaption>As an app</figcaption></figure>
          </div>
          <p id="phoneNote" />
          <ul id="phoneWhy" />
        </section>
        <section id="betaOffer" hidden>
          <p className="kicker">Private beta</p>
          <h1 className="bb-title" tabIndex={-1}>You’ve been invited</h1>
          <p className="big">This is the private beta for the Beat Bogey iPhone app. {soon('same') ? 'The same free golf GPS as the website, just a better experience.' : 'You get everything the website has, just a better experience.'} Still completely free.</p>
          <div className="reel" role="group" aria-label="Pictures of the iPhone app" tabIndex={0}>
            {PICTURES.map(([file, name, alt, needs, note]) => (
              <figure key={file}><span><img src={`shots/${file}.webp`} alt={alt} /></span><figcaption>{name}{soon(needs) ? <small>Coming next</small> : note && soon(note[0]) && <small>{note[1]}</small>}</figcaption></figure>
            ))}
          </div>
          <h2 className="bb-h2">In the iPhone app</h2>
          <ul className="extras">{EXTRAS.filter((e) => !soon(e.needs)).map(extra)}</ul>
          {EXTRAS.some((e) => soon(e.needs)) && <><h2 className="bb-h2">Coming next to the beta</h2><ul className="extras next">{EXTRAS.filter((e) => soon(e.needs)).map(extra)}</ul></>}
          {(has('r10') || !has('quiet')) && <p className="soft">Garmin and Approach are Garmin’s trademarks. Garmin has no part in Beat Bogey.</p>}
        </section>
        <section id="betaSteps" hidden>
          <h1 className="bb-title" tabIndex={-1}>Two quick installs</h1>
          <p className="big">Private betas come through TestFlight. It’s Apple’s own app, and it’s free.</p>
          <div className="stage" data-stage="1">
            <h2 className="bb-h2"><i>1</i>Get TestFlight</h2>
            <div>
              <p><b>When it’s done, don’t open it.</b> Come back here for step 2.</p>
              <a id="betaFlight" className="bb-btn bb-btn-primary" target="_blank" rel="noreferrer">Get TestFlight</a>
              <button id="betaHave" className="bb-btn-quiet bb-btn">I already have it</button>
            </div>
          </div>
          <div className="stage" data-stage="2">
            <h2 className="bb-h2"><i>2</i>Get Beat Bogey</h2>
            <div>
              <p>TestFlight opens. Tap <b>Accept</b>, then <b>Install</b>.</p>
              <a id="betaApp" className="bb-btn bb-btn-primary" target="_blank" rel="noreferrer">Get Beat Bogey</a>
              <p id="betaTest" className="bb-card" role="status" hidden>This is a private copy, so there’s no link yet. In the real one, TestFlight opens here.</p>
              <button id="betaBack" className="bb-btn-quiet bb-btn">I don’t have TestFlight yet</button>
            </div>
          </div>
          <details>
            <summary>What will you see about me?</summary>
            <p>We don’t get your name or email. Apple tells us that someone joined, how often the app gets opened, and when it crashes. If you send feedback from TestFlight, we get what you put in it.{has('open') && ' The app asks before it counts anything itself.'}</p>
          </details>
        </section>
        <section id="betaDone" hidden>
          <img src="icons/icon-180.png" alt="" width={180} height={180} />
          <h1 className="bb-title" tabIndex={-1}>See you in the app</h1>
          {has('open')
            ? <><p className="big">When TestFlight says it’s installed, open it here.</p><a id="betaOpen" className="bb-btn bb-btn-primary" href="beatbogey://hi">Open Beat Bogey</a></>
            : <p className="big">When TestFlight says it’s installed, find Beat Bogey on your Home Screen and tap it.</p>}
          <div id="betaScores" className="bb-card" hidden>
            <h2 className="bb-h2">Want your scores there too?</h2>
            <p>They’re only on the website right now. A free account brings them along. You don’t need one to play.</p>
            <button id="betaUp" className="bb-btn">Make a free account</button>
          </div>
          <button id="betaAgain" className="bb-btn-quiet bb-btn">Show me the steps again</button>
        </section>
        <section id="phoneSteps" hidden>
          <h1 className="bb-title" tabIndex={-1} />
          <ol id="phoneList" />
          <button id="phoneClip" type="button" aria-label="Pause the clip" hidden>
            <b id="phoneTap" />
            <svg className="hold" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" /><path d="M7 4l13 8-13 8z" /></svg>
            <span id="phoneFilm" aria-hidden="true" />
          </button>
          <div id="phoneStills" aria-hidden="true" hidden />
          <p id="phoneThen">
            <img src="icons/icon-180.png" alt="" width={180} height={180} />
            <span>Then find this on your Home Screen and tap it</span>
          </p>
          <div className="stack">
            <button id="phoneBack" className="bb-btn bb-btn-primary" />
            <button id="phoneOther" className="bb-btn" />
            <button id="phonePics" className="bb-btn">Show me pictures</button>
            <button id="phoneQuit" className="bb-btn-quiet bb-btn">Not now, just play</button>
          </div>
        </section>
        <section id="phoneAsk" hidden>
          <h1 className="bb-title" tabIndex={-1}>What’s at the bottom of your screen?</h1>
          <p>Tap the one that looks like yours.</p>
          <div id="phoneLooks" />
          <button id="phoneNone" className="bb-btn">None of these</button>
        </section>
        <section id="phoneTurn" hidden>
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <rect x="40" y="18" width={46} height={84} rx="9" />
            <path d="M28 86a44 44 0 0 1 0-52M18 38l10-5 5 10" />
          </svg>
          <h1 className="bb-title" tabIndex={-1}>Turn your phone upright</h1>
          <p>The steps show up as soon as you do.</p>
        </section>
        <section id="phonePic" hidden>
          <h1 className="bb-title" tabIndex={-1} />
          <div id="phoneArt" aria-hidden="true" />
          <p id="phoneSay" />
        </section>
        <section id="phoneDone" hidden>
          <img src="icons/icon-180.png" alt="" width={180} height={180} />
          <h1 className="bb-title" tabIndex={-1}>It’s on your phone</h1>
          <p>Next time, tap this on your Home screen. Nothing’s lost, your scores are in both places.</p>
        </section>
      </div>
      <div id="phoneBar">
        <a id="phoneOut" className="bb-btn bb-btn-primary" hidden />
        <button id="phoneGo" className="bb-btn bb-btn-primary" />
        <button id="phoneWeb" className="bb-btn" hidden>Add the website to my phone</button>
        <button id="phoneSkip" className="bb-btn" />
      </div>
      <div id="phoneArrow" aria-hidden="true" hidden><b>Start here</b><svg viewBox="0 0 40 48"><path d="M20 4v36M5 26l15 16 15-16" /></svg></div>
      <i id="phoneTall" />
    </main>
  );
}
