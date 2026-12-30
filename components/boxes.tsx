import { Box } from './box';
import { Icon } from './icon';
import { CREDITS, PageLinks } from './links';

/** My clubs. */
export function ClubsBox() {
  return (
    <dialog id="clubsBox">
      <h2 className="bb-h2">My clubs</h2>
      <p className="fine">How far you carry each one on a calm, flat day, in yards. Leave out the ones you don’t have.</p>
      <p id="clubsReal" className="fine" hidden />
      <div id="clubList" />
      <button id="clubsHit" className="bb-btn wide">See how far you really hit them</button>
      <button id="clubsClose" className="bb-btn bb-btn-primary wide">Done</button>
    </dialog>
  );
}

/** Who’s playing, and joining a friend’s round: lib/ui/friends.ts. Adding a friend: lib/ui/crew.ts. */
export function FriendsBoxes() {
  return (
    <>
      <Box name="friends" title="Who’s playing?">
        <button id="friendsGo" className="bb-btn bb-btn-primary wide">Play</button>
        <button id="friendsJoin" className="bb-btn-quiet bb-btn wide">Join a friend’s round</button>
        <button id="friendsClose" className="bb-btn-quiet bb-btn wide">Close</button>
      </Box>
      <Box name="join" title="Join a friend’s round">
        <button id="joinClose" className="bb-btn-quiet bb-btn wide">Close</button>
      </Box>
      <Box name="friend" title="Add a friend">
        <button id="friendClose" className="bb-btn-quiet bb-btn wide">Close</button>
      </Box>
    </>
  );
}

/** Asking for a course that isn’t in yet. lib/ui/requests.ts */
export function AskBox() {
  return (
    <Box name="ask" title="Request a course" focus={false}>
      <button id="askClose" className="bb-btn-quiet bb-btn wide">Close</button>
    </Box>
  );
}

/** How far you hit it, and which club a shot was. lib/ui/hitting.ts */
export function HittingBoxes() {
  return (
    <>
      <Box name="hit" title="How far you hit it" big>
        <button id="hitClose" className="bb-btn bb-btn-primary wide">Done</button>
      </Box>
      <dialog id="whichBox" aria-labelledby="whichTitle">
        <h2 id="whichTitle" className="bb-h2" tabIndex={-1} autoFocus>What did you hit?</h2>
        <p id="whichSub" className="lead" />
        <div id="whichList" />
        <button id="whichNone" className="bb-btn wide">Take the club off</button>
        <button id="whichClose" className="bb-btn-quiet bb-btn wide">Close</button>
      </dialog>
    </>
  );
}

/** Where your tee shots go on one hole. lib/ui/spread.ts */
export function SpreadBox() {
  return (
    <dialog id="spreadBox" aria-labelledby="spreadTitle">
      <div id="spreadHead">
        <button id="spreadPrev" className="icon" aria-label="Previous hole"><Icon name="back" /></button>
        <div><h2 id="spreadTitle" className="bb-h2" tabIndex={-1} autoFocus /><p id="spreadSub" /></div>
        <button id="spreadNext" className="icon" aria-label="Next hole"><Icon name="forward" /></button>
      </div>
      <select id="spreadCourse" className="bb-input" aria-label="Course" hidden />
      <canvas id="spreadMap" role="img" aria-label="The hole from above, with a dot where each tee shot finished" />
      <div id="spreadBody" />
      <button id="spreadClose" className="bb-btn bb-btn-primary wide">Done</button>
    </dialog>
  );
}

/** One course, one round, and the handicap estimate. */
export function RoundBoxes() {
  return (
    <>
      <dialog id="courseBox"><div id="courseBody" /></dialog>
      <dialog id="roundBox"><div id="roundBody" /></dialog>
      <dialog id="hcpBox">
        <h2 className="bb-h2">Handicap estimate</h2>
        <div id="hcpBody" />
        <button id="hcpClose" className="bb-btn bb-btn-primary wide">Done</button>
      </dialog>
    </>
  );
}

/** Where the maps come from. */
export function AboutBox() {
  return (
    <dialog id="aboutBox">
      <h2 className="bb-h2">About</h2>
      <p>Beat Bogey is free golf GPS with a game in it. It works with no signal once a course is saved.</p>
      <p className="fine">{`Course shapes © ${CREDITS.shapes}${CREDITS.rest} 3D by three.js, MIT. Type: Kanit and Barlow, SIL Open Font License.`}</p>
      <p className="fine">Yardages, slopes, wind and the handicap are estimates. Look up before you swing, and trust your eyes first.</p>
      <p><PageLinks /></p>
      <button id="aboutClose" className="bb-btn bb-btn-primary wide">Done</button>
    </dialog>
  );
}

/** Logging in and your account. lib/ui/account.ts */
export function AccountBox() {
  return (
    <dialog id="accountBox">
      <h2 id="accountTitle" className="bb-h2" />
      <div id="accountBody" />
      <button id="accountClose" className="bb-btn-quiet bb-btn wide">Close</button>
    </dialog>
  );
}

/** Messages from the owner, writing one, and the owner’s growth page. lib/ui/news.ts and growth.ts */
export function NewsBoxes() {
  return (
    <>
      <Box name="news" title="News">
        <button id="newsClose" className="bb-btn wide">Close</button>
      </Box>
      <Box name="write" title="Message players">
        <button id="writeClose" className="bb-btn-quiet bb-btn wide">Close</button>
      </Box>
      <Box name="growth" title="Growth" big>
        <button id="growthClose" className="bb-btn wide">Close</button>
      </Box>
    </>
  );
}
