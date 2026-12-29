import { Icon } from './icon';

/** A hole on screen: the map or the 3D, the yardages, and one button for the score. */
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
          <button id="teeBtn" aria-haspopup="dialog" hidden />
          <div id="greenInfo" hidden><div id="legend" /><p id="flight" /></div>
          <div id="pills">
            <span id="gps" role="status" />
            <div id="simbar" hidden><b>Practice</b><button id="walk">Walk the hole</button></div>
            <button id="auto" hidden>Back to my hole</button>
            <div id="notice" hidden />
            <div id="say" role="status" hidden />
          </div>
        </div>
        <button id="prev" className="step" aria-label="Previous hole" hidden><Icon name="back" /></button>
        <button id="next" className="step" aria-label="Next hole" hidden><Icon name="forward" /></button>
        <div id="base">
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
        <div id="shotRow" hidden>
          <button id="shotsBtn" aria-haspopup="dialog"><b id="shotD" /><span id="shotWhat" /></button>
          <button id="undoBtn" hidden>Undo</button>
          <button id="ballBtn" className="bb-btn" />
          <div id="hitAsk" role="group" aria-labelledby="hitAskQ" hidden><p id="hitAskQ">What did you hit?</p><div id="hitPick" /></div>
        </div>
        <button id="planRow" aria-haspopup="dialog" hidden />
        <button id="shotBtn" aria-haspopup="dialog">
          <span id="nums">
            <span className="side"><i>Front</i><b id="front" /></span>
            <span className="mid"><i id="midLabel">Middle</i><b id="center" /></span>
            <span className="side"><i>Back</i><b id="back" /></span>
          </span>
          <span id="line"><span id="plays" /><span id="club" hidden /></span>
        </button>
        <div id="putt" hidden />
        <div id="pickPanel" hidden />
        <div id="ask" hidden />
        <nav id="playNav"><button id="tabGreen" className="bb-btn">Green</button><button id="scoreBtn" className="bb-btn bb-btn-primary" /></nav>
      </section>
      <div id="cheer" aria-hidden="true" hidden />
    </main>
  );
}
