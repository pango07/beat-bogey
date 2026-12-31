export const dynamic = 'force-static';

/** Apple's name for the iPhone app: the team's ID, then the app's. The same settings as its notifications, docs/DEPLOY.md. */
const APP = [process.env.APPLE_TEAM_ID, process.env.APPLE_APP_ID].map((x) => (x || '').trim());

/**
 * Tells iPhones which links open the app instead of the browser: a friend's code or their putting game, and nothing else. Apple fetches this and hands it to
 * phones when they install or update the app. Without the settings no link does.
 */
export const GET = () => Response.json({
  applinks: { details: APP.every(Boolean) ? [{ appIDs: [APP.join('.')], components: [{ '/': '/', '?': { friend: '?*' }, comment: 'A friend’s code' }, { '/': '/', '?': { putt: '?*' }, comment: 'A putting game against friends' }] }] : [] },
});
