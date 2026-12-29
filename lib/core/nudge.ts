// When the end of a round offers a free account. It's never needed to play, so it's offered three times at most, and one No thanks ends it for good.
export const TIMES = 3, GAP = 3;
/** kept: { shown, at, no } from gg.nudge, where `at` is how many finished rounds there were the last time. finished: how many there are now. */
export const due = (kept, finished) => !kept?.no && (kept?.shown || 0) < TIMES && (!kept?.shown || finished - (kept.at || 0) >= GAP);
/** The same, once it has been shown. */
export const shown = (kept, finished) => ({ ...kept, shown: (kept?.shown || 0) + 1, at: finished });
