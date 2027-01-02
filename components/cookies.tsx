/** The banner and its settings. The banner shows until they pick, when PostHog or the Meta Pixel is on. lib/ui/count.ts runs both.
    When it says more than what somebody picked under, WORDING there goes up, and it asks them again. */
export function Cookies() {
  return (
    <>
      <section id="cookies" aria-label="Cookies" hidden>
        <p><b id="cookieNew" hidden>We’ve changed what we record. </b>We use cookies and similar tools to <span id="cookieUse">see how the app gets used</span>. They never get your GPS position. <span id="cookieTape" hidden>We may record how you use the app. Courses, yardages, scores, names and what you type are hidden. </span><a href="privacy#count">What they get</a></p>
        <div><button id="cookieMore" className="bb-btn">Change settings</button><button id="cookieOk" className="bb-btn">OK</button></div>
      </section>
      <dialog id="cookieBox" aria-labelledby="cookieTitle">
        <h2 className="bb-h2" id="cookieTitle">Cookie settings</h2>
        <label>
          <input type="checkbox" defaultChecked disabled />
          <span><b>Necessary</b><small>Keeps you logged in and remembers what you pick here. Always on.</small></span>
        </label>
        <label id="cookieAnalyticsRow">
          <input type="checkbox" id="cookieAnalytics" />
          <span>
            <b>Analytics</b>
            <small>Shows us how the app gets used, like how many rounds get finished. It can record the screen as you use it. Courses, yardages, scores, names and what you type are hidden.</small>
          </span>
        </label>
        <label id="cookieAdsRow">
          <input type="checkbox" id="cookieAds" />
          <span>
            <b>Advertising</b>
            <small>Tells an ad company about your visit, so we know if our ads work. It can use that to pick the ads you see.</small>
          </span>
        </label>
        <p className="fine">Analytics and advertising never get your GPS position, scores or name from us. <a href="privacy#count">Who gets what</a></p>
        <button id="cookieDone" className="bb-btn bb-btn-primary wide">Done</button>
      </dialog>
    </>
  );
}
