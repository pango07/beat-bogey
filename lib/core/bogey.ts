// The game: you against Bogey, hole by hole, the way golfers in the 1890s played against an imaginary Colonel Bogey.
// Beat a bogey (par or better) and you win the hole. Make a bogey and it's halved. No browser APIs: this ports to Kotlin with core/.

/** 1 you beat Bogey, 0 halved, -1 Bogey took it, null no score yet. */
export const versus = (score, par) => (score ? Math.sign(par + 1 - score) : null);

/** The match so far. scores: { hole: strokes }, pars: [par, ...]. */
export function match(scores, pars) {
  const holes = pars.map((p, i) => versus(scores[i + 1], p)), played = holes.filter((v) => v !== null);
  return { holes, played: played.length, up: played.reduce((a, b) => a + b, 0), won: played.filter((v) => v > 0).length, lost: played.filter((v) => v < 0).length, over: played.length === pars.length };
}
/** The match in words, during a round and after it. */
export function tell({ up, played, over }) {
  if (!played) return 'Beat a bogey on any hole to go 1 up';
  if (over) return up > 0 ? `You beat Bogey, ${up} up` : up < 0 ? `Bogey won, ${-up} up` : 'All square with Bogey';
  return up > 0 ? `${up} up on Bogey` : up < 0 ? `Bogey’s ${-up} up` : 'Level with Bogey';
}
/** What a score is called. */
export const called = (v, par) => (v === 1 ? 'Ace' : { '-3': 'Albatross', '-2': 'Eagle', '-1': 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double', 3: 'Triple' }[v - par] || (v > par ? `+${v - par}` : 'Unreal'));
/** The mark drawn round a score: golf's own circles and squares. */
export const mark = (v, par) => (!v ? '' : v <= par - 2 ? 'eagle' : v === par - 1 ? 'birdie' : v === par ? 'par' : v === par + 1 ? 'bogey' : 'double');
