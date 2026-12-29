import { Icon } from './icon';

/** The menu on a hole. */
export function MenuBox() {
  return (
    <dialog id="menu">
      <h2 className="bb-h2" id="menuTitle">Menu</h2>
      <div className="stack">
        <button id="menuClose" className="bb-btn bb-btn-primary">Keep playing</button>
        <button id="menuCard" className="bb-btn">Scorecard</button>
        <button id="menuNumber" className="bb-btn" hidden />
        <button id="menuSetup" className="bb-btn">Round setup</button>
        <button id="menuTees" className="bb-btn">Pick your tees</button>
        <button id="menuFriends" className="bb-btn">Play with friends</button>
        <button id="menuShots" className="bb-btn">Shots on this hole</button>
        <button id="menuClubs" className="bb-btn">My clubs</button>
        <button id="menuSettings" className="bb-btn">Settings</button>
        <button id="finish" className="bb-btn">Finish round</button>
        <button id="leave" className="bb-btn-quiet bb-btn">Leave course</button>
      </div>
    </dialog>
  );
}

/** One setting. */
function Switch({ id, name, note, noteId }: { id: string; name: string; note: string; noteId?: string }) {
  return (
    <label>
      <input type="checkbox" id={id} />
      <span><b>{name}</b><small id={noteId}>{note}</small></span>
    </label>
  );
}

/** Settings. */
export function SettingsBox() {
  return (
    <dialog id="settings">
      <h2 className="bb-h2">Settings</h2>
      <Switch id="setHome" name="New Home screen" note="Your yards, the wind and Record a shot up front. Turn it off to go back to the old one." />
      <Switch id="setPlays" name="Uphill and downhill yardage" note="One yard of climb adds one yard." />
      <Switch id="setWind" name="Wind yardage" note="An estimate from the forecast, or set the wind yourself." />
      <Switch id="setClubs" name="Suggest a club" note="From your own distances under My clubs." />
      <Switch id="setReal" name="Go by what I really hit" note="Once a club has 5 good shots measured on the course, its real distance counts instead of the one you typed." />
      <Switch id="setPlan" name="Game plan on the tee" note="The easiest way to bogey or better, with your clubs." />
      <Switch id="setShots" name="Measure my shots" note="Follows you from the tee. Where you hit from stays on this device." />
      <Switch id="setAskClub" name="Ask which club I hit" note="One tap at your ball. It’s how your irons get their numbers." />
      <Switch id="setTour" name="Tournament mode" note="For events played by the Rules of Golf. Hides hill and wind yardage, green slopes, club picks, game plans and called shots, and flattens the ground." />
      <Switch id="setDark" name="Dark screen" note="For dawn and dusk. Leave it off in the sun." />
      <Switch id="setAwake" name="Keep the screen on" note="Uses more battery." noteId="awakeNote" />
      <button id="menuUpdate" className="bb-btn wide" hidden>Load the new version</button>
      <button id="full" className="bb-btn wide">Full screen</button>
      <p id="about" className="fine" />
      <button id="settingsClose" className="bb-btn bb-btn-primary wide">Done</button>
    </dialog>
  );
}

/** Everything about the shot in front of you. */
export function ShotBox() {
  return (
    <dialog id="shotBox">
      <h2 className="bb-h2">This shot</h2>
      <p id="shotSum" className="lead" />
      <dl id="parts" />
      <div id="clubPick" />
      <p id="clubWhy" className="fine" hidden />
      <h3>Ahead of you</h3>
      <div id="hazards" />
      <button id="shotClose" className="bb-btn bb-btn-primary wide">Done</button>
    </dialog>
  );
}

/** The spots you hit from on this hole. */
export function TrackBox() {
  return (
    <dialog id="trackBox">
      <div id="trackHead">
        <button id="trackPrev" className="icon" aria-label="Previous hole"><Icon name="back" /></button>
        <h2 id="trackTitle" className="bb-h2" tabIndex={-1} autoFocus />
        <button id="trackNext" className="icon" aria-label="Next hole"><Icon name="forward" /></button>
      </div>
      <canvas id="trackMap" role="img" aria-label="The hole with the spots you hit from. Drag one to move it." />
      <ul id="trackList" className="list" />
      <p id="trackNote" className="fine" />
      <div className="row">
        <button id="trackAdd" className="bb-btn">Add a missed shot</button>
        <button id="trackUndo" className="bb-btn">Undo</button>
      </div>
      <button id="trackSpread" className="bb-btn wide" hidden>Every tee shot you’ve hit here</button>
      <button id="trackClose" className="bb-btn bb-btn-primary wide">Done</button>
    </dialog>
  );
}

/** The game plan. */
export function PlanBox() {
  return (
    <dialog id="planBox" aria-labelledby="planTitle">
      <div id="planHead">
        <button id="planPrev" className="icon" aria-label="Previous hole"><Icon name="back" /></button>
        <h2 id="planTitle" className="bb-h2" tabIndex={-1} autoFocus />
        <button id="planNext" className="icon" aria-label="Next hole"><Icon name="forward" /></button>
      </div>
      <canvas id="planMap" role="img" aria-label="The hole with each shot of the plan" />
      <ol id="planList" />
      <p id="planSum" className="lead" />
      <button id="planClubs" className="bb-btn wide">Add your clubs</button>
      <p id="planNote" className="fine" />
      <details id="planHow" className="fine">
        <summary>How it’s worked out</summary>
        <p>Bogey gives you one more shot than par does. The plan looks for the clubs that make bogey or better come out most often, not for the shortest way to a par.</p>
        <p>It tries every club you carry from every part of the hole, with the misses people who shoot 90 to 110 usually have, and counts what water, sand and a long next shot cost. Hill and wind are in it when they’re switched on.</p>
        <p>Those misses are ordinary ones, not measured from yours. Take it as a friend’s advice.</p>
      </details>
      <button id="planClose" className="bb-btn bb-btn-primary wide">Done</button>
    </dialog>
  );
}

/** The wind, from the forecast or set by hand. */
export function WindBox() {
  return (
    <dialog id="windBox">
      <h2 className="bb-h2">Wind</h2>
      <p id="windNow" className="lead" />
      <p id="windAge" className="fine" />
      <div className="seg"><button id="windAuto">Forecast</button><button id="windHand">Set by hand</button></div>
      <div id="hand" hidden>
        <p className="fine">Stand facing your shot. Tap the way the wind is blowing.</p>
        <div id="dial" />
        <div id="speed">
          <button id="slower" aria-label="Slower"><Icon d="M5 12h14" /></button>
          <b id="mph" role="status" />
          <button id="faster" aria-label="Faster"><Icon d="M12 5v14M5 12h14" /></button>
        </div>
      </div>
      <button id="windGet" className="bb-btn wide">Get the latest</button>
      <details className="fine">
        <summary>How it’s worked out</summary>
        <p>This is an estimate. Into the wind adds about 1% of the shot for each mph. Downwind takes off about half that. It comes from Andrew Rice’s TrackMan tests and his work with PING. High shots get moved more, and it runs a little strong on drives.</p>
        <p>The forecast is the National Weather Service’s, hour by hour for the course’s area, and only covers the US. Trees and hills will change what you feel.</p>
      </details>
      <button id="windClose" className="bb-btn bb-btn-primary wide">Done</button>
    </dialog>
  );
}

/** Tabletop, Behind the ball or Yardage book. */
export function ViewsBox() {
  return (
    <dialog id="viewBox">
      <h2 className="bb-h2">View</h2>
      <div id="views" />
      <div className="row"><button id="fly" className="bb-btn">Fly the hole</button><button id="over" className="bb-btn">From above</button></div>
      <button id="viewClose" className="bb-btn-quiet bb-btn wide">Close</button>
    </dialog>
  );
}

/** The scorecard. */
export function ScoresBox() {
  return (
    <dialog id="scoreBox">
      <h2 id="scoreTitle" className="bb-h2" />
      <div id="scoreWho" hidden />
      <div id="strokes" />
      <div id="card" />
      <p id="scoreSum" className="lead" />
      <p id="scoreNote" className="fine" />
      <details id="parFix"><summary className="fine">Is the par wrong?</summary><div id="parPick" className="seg" /></details>
      <button id="scoreFriends" className="bb-btn wide">Play with friends</button>
      <button id="scoreClose" className="bb-btn wide">Done</button>
    </dialog>
  );
}

/** Picking tees. */
export function TeesBox() {
  return (
    <dialog id="teesBox" aria-labelledby="teesTitle">
      <h2 id="teesTitle" className="bb-h2" tabIndex={-1} autoFocus />
      <div id="teesBody" />
      <button id="teesClose" className="bb-btn bb-btn-primary wide">Done</button>
    </dialog>
  );
}

/** Going to another hole. */
export function HolesBox() {
  return (
    <dialog id="holes">
      <h2 className="bb-h2">Go to a hole</h2>
      <div id="holeGrid" />
      <p className="fine" id="holesNote" />
      <button id="holesClose" className="bb-btn-quiet bb-btn wide">Close</button>
    </dialog>
  );
}
