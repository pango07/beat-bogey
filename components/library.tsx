import { Icon } from './icon';

/** Picking a course. */
export function Library() {
  return (
    <main id="library" className="screen" hidden>
      <header className="bar">
        <button id="libBack" className="icon" aria-label="Back"><Icon name="back" /></button>
        <h1 className="bb-title">Pick a course</h1>
      </header>
      <div id="finder">
        <input id="find" className="bb-input" type="search" placeholder="Course or city" aria-label="Course or city" autoComplete="off" enterKeyHint="search" />
        <button id="near" className="bb-btn">Near me</button>
      </div>
      <p id="restNote" className="fine" />
      <button id="joinBtn2" className="bb-btn-quiet bb-btn wide">Join a friend’s round</button>
      <div id="topList" />
      <h2 id="allHead" className="bb-h2" hidden>All courses</h2>
      <p id="nothing" className="lead" role="status" hidden />
      <ul id="found" className="list" />
      <button id="showMore" className="bb-btn wide" hidden />
      <div id="askBar" />
      <p id="askSay" className="unseen" role="status" />
    </main>
  );
}
