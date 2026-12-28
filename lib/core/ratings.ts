// What a player can answer after a round: 1 to 5 stars, and whether they'd rather have an iPhone app or keep it as it is.
// Used by the app and by the server, so both agree.

/** The question comes up at the end of this many rounds at most. Finishing without answering is a fine answer too. */
export const TIMES = 3;
export const ID = /^[\w-]{20,40}$/;
/** An answer, checked: { id, stars, want }, or null. want is null until they've picked. */
export function check(r) {
  if (!ID.test(r?.id) || !Number.isInteger(r.stars) || r.stars < 1 || r.stars > 5) return null;
  return { id: r.id, stars: r.stars, want: ['app', 'same'].includes(r.want) ? r.want : null };
}
