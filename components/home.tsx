import { Icon } from './icon';

/** What Home leads with: the course, the yards, and two buttons. lib/ui/front.ts */
function Front() {
  return (
    <div id="now" hidden>
      <header>
        <img className="hole" src="brand/hero.webp" alt="" width={1029} height={1043} />
        <img className="logo" src="brand/title.svg" alt="Beat Bogey" width={794} height={471} />
        <button id="nowTop"><h1 id="nowName" /><span id="nowLine" /></button>
        <p id="nowWind" hidden><Icon d="M12 20V4M6 10l6-6 6 6" /><span id="nowMph" /></p>
      </header>
      <section id="nowYards" aria-labelledby="nowHole" hidden>
        <h2 id="nowHole" />
        <div>
          <p className="side"><i>Front</i><b id="nowFront" /></p>
          <p className="mid"><i>Middle</i><b id="nowMid" /></p>
          <p className="side"><i>Back</i><b id="nowBack" /></p>
        </div>
        <p id="nowFrom" className="fine" />
      </section>
      <button id="nowGo" className="bb-btn bb-btn-primary wide" />
      <button id="nowShot" className="bb-btn wide"><Icon d="M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />Record a shot</button>
      <button id="nowFriends" />
    </div>
  );
}

/** The tabs: Home, Courses, Friends, My game and You. With the old Home they're Play, Rounds, Board and You: arrange() in lib/ui/app.ts. */
export function Home() {
  return (
    <main id="home" className="screen" hidden>
      <section id="tabPlay" className="tab">
        <Front />
        <header className="bar"><img className="logo" src="brand/logo-line.svg" alt="Beat Bogey" width={1419} height={229} /></header>
        <p id="update" hidden><button id="updateBtn" className="bb-btn">Load the new version</button></p>
        <div id="moved" hidden />
        <section id="newsCard" className="bb-card" aria-label="News" hidden />
        <section id="askCard" className="bb-card" aria-label="A course you asked for" hidden />
        <button id="joined" className="bb-card" hidden><b id="joinedWho" /><small>See how Beat Bogey is growing</small></button>
        <div id="phoneCard" className="bb-card" hidden>
          <button id="phoneCardGo">
            <img src="icons/icon-180.png" alt="" width={180} height={180} />
            <span><b>Put Beat Bogey on your phone</b><small>It opens like an app and fills the screen</small></span>
          </button>
          <button id="phoneCardNo" className="icon" aria-label="Hide this"><Icon name="close" /></button>
        </div>
        <div id="top1" />
        <section id="mine" hidden><h2 className="bb-h2">Your courses</h2><ul id="courses" className="list" /></section>
        <button id="findBtn" className="bb-btn wide">Find a course</button>
        <button id="joinBtn" className="bb-btn-quiet bb-btn wide">Join a friend’s round</button>
        <p id="offline" className="fine" role="status" />
      </section>
      <section id="tabCourses" className="tab" hidden>
        <header className="bar"><h1 className="bb-title">Courses</h1></header>
      </section>
      <section id="roundsBox" className="tab" hidden>
        <header className="bar"><h1 id="roundsTitle" className="bb-title">Rounds</h1></header>
        <button id="hcp" className="bb-card" />
        <button id="hit" className="bb-card" />
        <button id="spreadCard" className="bb-card" />
        <h2 id="roundsHead" className="bb-h2" hidden>Your rounds</h2>
        <p id="roundsNote" className="fine" />
        <ul id="roundsList" className="list" />
      </section>
      <section id="boardBox" className="tab" hidden>
        <header className="bar"><h1 id="boardTitle" className="bb-title">Leaderboard</h1></header>
        <div id="friendsTop" />
        <section id="crew" aria-label="Your friends">
          <ul id="crewList" className="crew" />
          <button id="crewAdd" className="bb-btn wide">Add a friend</button>
        </section>
        <h2 id="boardHead" className="bb-h2" hidden>Leaderboard</h2>
        <select id="boardCourse" className="bb-input" aria-label="Course" />
        <div id="boardTabs" className="seg" />
        <div id="boardList" />
        <p id="boardNote" className="fine" role="status" />
      </section>
      <section id="tabMe" className="tab" hidden>
        <header className="bar"><h1 className="bb-title">You</h1></header>
        <ul className="list links">
          <li id="growthRow" hidden><button id="growthBtn"><b>Growth</b><small id="growthNote" /></button></li>
          <li id="writeRow" hidden><button id="writeBtn"><b>Message players</b><small>Send news to everyone who plays</small></button></li>
          <li><button id="accountBtn"><b id="meName">Create an account</b><small id="meNote" /></button></li>
          <li><button id="clubsBtn"><b>My clubs</b><small id="clubsNote" /></button></li>
          <li><button id="settingsBtn"><b>Settings</b><small>Home, yardages, tournament mode, dark screen</small></button></li>
          <li><button id="newsBtn"><b>News</b><small id="newsNote" /></button></li>
          <li id="betaRow" hidden><button id="betaBtn"><b>Join the iPhone beta</b><small>Try the app early, free on TestFlight</small></button></li>
          <li id="installRow">
            <button id="installBtn"><b>Put it on your home screen</b><small id="installNote">Opens like an app, full screen</small></button>
          </li>
          <li><a href="help"><b>Help</b><small>A wrong yardage, a missing course, your password</small></a></li>
          <li><button id="aboutBtn"><b>About and credits</b><small>Where the maps come from</small></button></li>
        </ul>
      </section>
      <nav id="tabs" aria-label="Main">
        <button data-tab="tabPlay"><Icon d="M7 21V4l11 4-11 4" />Play</button>
        <button data-tab="tabCourses" hidden><Icon d="M7 21V4l11 4-11 4" />Courses</button>
        <button data-tab="roundsBox"><Icon d="M5 4h14v16H5zM9 9h6M9 13h6" />Rounds</button>
        <button data-tab="boardBox"><Icon d="M4 20v-7h5v7M9.5 20V6h5v14M15 20v-9h5v9" />Board</button>
        <button data-tab="tabMe"><Icon d="M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 4-7 8-7s8 2 8 7" />You</button>
      </nav>
    </main>
  );
}
