import { Icon } from './icon';

/** A hole on screen: the map or the 3D, then the yardages, one line about the shot, and one row of buttons. docs/PLAY.md */
export function Play() {
  return (
    <main id="play" className="screen" hidden>
      <div id="stage">
        <canvas id="map" role="img" aria-label="Hole map" />
        <div id="three" className="away">
          <canvas id="gl" role="img" aria-label="The hole in 3D" />
          <div id="tags" />
          <canvas id="mini" aria-hidden="true" hidden />
        </div>
        <canvas id="greenMap" role="img" aria-label="Green slope map" hidden />
        <canvas id="pickMap" role="img" aria-label="The whole course from above. Tap a green." hidden />
        <div id="hud">
          <div id="hudRow">
            <button id="holeBtn" aria-label="Choose a hole"><b id="holeNo" /><span id="holeInfo" /></button>
            <button id="chip" aria-label="Scorecard"><b id="chipOver" /><small id="chipBogey" /></button>
            <button id="recClose">Close</button>
            <button id="menuBtn" className="icon" aria-label="Menu"><Icon name="menu" /></button>
          </div>
          <div id="hudSub">
            <button id="teeBtn" aria-haspopup="dialog" hidden />
            <button id="auto" hidden>Back to my hole</button>
            <div id="simbar" hidden><b>Practice</b><button id="walk">Walk the hole</button></div>
            <span id="gps" role="status" />
          </div>
          <div id="greenInfo" hidden><div id="legend" /><p id="flight" /></div>
          <div id="notice" hidden />
        </div>
        <button id="prev" className="step" aria-label="Previous hole" hidden><Icon name="back" /></button>
        <button id="next" className="step" aria-label="Next hole" hidden><Icon name="forward" /></button>
        <div id="base">
          <div id="say" role="status" hidden />
          <button id="wind" hidden aria-label="Wind">
            <Icon d="M12 21V4M5 11l7-7 7 7" />
            <span><b id="windMph" /><small id="windNote" /></span>
          </button>
          <div id="act" />
          <div id="right">
            <button id="unaim" hidden>Clear</button>
            <button id="whole" hidden>Reset</button>
            <button id="viewBtn" className="icon" aria-haspopup="dialog" aria-label="Change the view">
              <Icon d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5" />
            </button>
          </div>
        </div>
        <div id="card1" aria-hidden="true" />
      </div>
      <section id="panel">
        <div id="rec">
          <p id="recSay" role="status" />
          <b id="recNum" className="num" />
          <p id="recNote" />
          <div className="row"><button id="recClub" className="bb-btn" /><button id="recGo" className="bb-btn bb-btn-primary" /></div>
          <button id="recUndo" className="bb-btn-quiet bb-btn" hidden>Undo</button>
          <p id="recGps" className="fine" />
        </div>
        <button id="shotBtn" aria-haspopup="dialog">
          <span id="nums">
            <span className="side"><i>Front</i><b id="front" /></span>
            <span className="mid"><i id="midLabel">Middle</i><b id="center" /></span>
            <span className="side"><i>Back</i><b id="back" /></span>
          </span>
          <span id="line"><span id="plays" /><span id="club" hidden /></span>
        </button>
        <button id="planRow" aria-haspopup="dialog" hidden />
        <div id="putt" hidden />
        <div id="pickPanel" hidden />
        <div id="ask" hidden />
        <div id="hitAsk" role="group" aria-labelledby="hitAskQ" hidden>
          <div className="top"><p id="hitAskQ" /><button id="hitUndo">Undo</button><button id="hitSkip">Skip</button></div>
          <div id="hitPick" />
        </div>
        <nav id="playNav">
          <button id="tabGreen" className="bb-btn">Green</button>
          <button id="scoreBtn" className="bb-btn"><b id="scoreA" /><small id="scoreB" /></button>
          <div id="shotRow" hidden>
            <button id="undoBtn" hidden>Undo</button>
            <button id="ballBtn" className="bb-btn"><b id="shotAct" /><small><span id="shotD" /> <span id="shotWhat" /></small></button>
          </div>
        </nav>
      </section>
      <div id="cheer" aria-hidden="true" hidden />
    </main>
  );
}
