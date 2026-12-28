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
        <button id="phoneSkip" className="bb-btn" />
      </div>
      <div id="phoneArrow" aria-hidden="true" hidden><b>Start here</b><svg viewBox="0 0 40 48"><path d="M20 4v36M5 26l15 16 15-16" /></svg></div>
      <i id="phoneTall" />
    </main>
  );
}
