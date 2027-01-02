import { loadPack, missing } from '../core/pack.ts';
import { project, dist, locateOnLine, pointAlong, pointInPolygon, distToPolygon } from '../core/geo.ts';
import { range } from './view.ts';
import { greenDistances, hazardsForHole, hazardDistances, playsLike, shotLine, yards } from '../core/yardage.ts';
import { puttLine } from '../core/slope.ts';
import { AutoHole, asksFor } from '../core/autohole.ts';
import { HoleMap } from './holemap.ts';
import { GreenMap, COLORS, bandLabels } from './greenmap.ts';
import { Gps } from './gps.ts';
import { pointers, grab } from './pointers.ts';
import { Weather } from './weather.ts';
import { Scene3D } from './scene3d.ts';
import { CLUBS, plays as playsFor, reach, ringSize, judge, bests, metal, lastRound, match as versusLast } from '../core/clubs.ts';
import { match, tell, called, mark, versus } from '../core/bogey.ts';
import { current, upgrade, parsOk } from '../core/rounds.ts';
import { teeOk } from '../core/handicap.ts';
import { Account } from './account.ts';
import { Rounds, ASK } from './rounds.ts';
import { ShotTracker } from './shots.ts';
import { Hitting } from './hitting.ts';
import { Spread } from './spread.ts';
import { Front } from './front.ts';
import { Recorder } from './record.ts';
import { GamePlan } from './plan.ts';
import { recapView } from './recap.ts';
import { bagFor, tip } from '../core/bag.ts';
import { ENOUGH, hitting as hitShots } from '../core/hitting.ts';
import { teeDistance } from '../core/autohole.ts';
import { TeePicker } from './tees.ts';
import { teeSpot } from '../core/tees.ts';
import { Saved, readPart, keptPars } from './saved.ts';
import { Library, find, order, miles as milesTo, area, still, forecasts, recent, addedOn } from '../core/library.ts';
import { windOnShot, windAt, bearing, compassName } from '../core/wind.ts';
import { $, el, btn, over, scoreMark, thumb, cheer, text } from './bits.ts';
import * as move from './move.ts';
import * as carry from './carry.ts';
import { PhoneGuide } from './phone.ts';
import { paintFront } from './landing.ts';
import { count, used, watching, start as startCounting, ticket, adopt, onChoice } from './count.ts';
import { Players } from './players.ts';
import { Push } from './push.ts';
import { Growth, joined } from './growth.ts';
import { News, Writer } from './news.ts';
import { has, invited } from '../core/beta.ts';
import { Crew } from './crew.ts';
import { Friends } from './friends.ts';
import { Requests } from './requests.ts';
import { Ratings } from './rate.ts';
import { people, scoresOf } from '../core/group.ts';
import { HolePicker } from './pick.ts';
import { extend, neat as holesOk, order as holeOrder, span } from '../core/setup.ts';
import { Setup } from './setup.ts';
import { entry, isOpen, left, number, numbersOk, openPack } from '../core/numbering.ts';

/** Wires up every screen and opens the right one. Called once, when React has taken over the page: app/(app)/boot.tsx. */
export function start() {
  const store = { get(k, d?) { try { return JSON.parse(localStorage.getItem('gg.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('gg.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const newId = () => crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

  const opt = { plays: true, wind: true, tour: false, dark: false, awake: true, clubs: true, shots: true, askClub: true, real: true, plan: true, home: true, view: 'tabletop', ...store.get('opt', {}) };
  const S: Record<string, any> = { pack: null, auto: null, n: 1, manual: false, me: null, sim: null, tab: 'hole', target: null, ball: {}, hazards: [], flat: false, club: null, call: null, ask: null, simScores: {}, simCalls: [] };
  let pins = store.get('pins', {}); if (pins.day !== today()) pins = { day: today() };
  const map = new HoleMap($('map')), green = new GreenMap($('greenMap'));
  const three = new Scene3D($('gl'), $('tags'), $('mini'), {
    ready: () => { say(''); render(); }, change: () => render(), flown: () => { say(''); render(); },
    target: (p) => { aimAt(p); }, me: (p) => { stopWalk(); moveSim(p); },
    fail(why) { S.flat = true; say({ slow: 'The 3D is too slow on this device, so here’s the Yardage book. Pick a 3D view to try again.', lost: 'The 3D stopped, so here’s the Yardage book. Pick a 3D view to try again.' }[why] || 'This device can’t show the 3D, so here’s the Yardage book.', 9000); map.force = true; render(); },
  });
  const is3d = () => S.tab === 'hole' && opt.view !== 'book' && !S.flat && !recorder.on;
  let clubs = [], rounds = upgrade(store.get('rounds', []), newId), calls = store.get('calls', []), tees = store.get('tees', {}), fixes = store.get('pars', {}), nums = store.get('nums', {}); // nums: which green is which hole, where the map doesn't say
  const keepRounds = () => { store.set('rounds', rounds); }, changed = (r) => { r.edited = Date.now(); keepRounds(); account.soon(); render(); };
  const gps = new Gps(() => { onPosition(); });
  const weather = new Weather(store, () => { render(); front.moved(); if ($('windBox').open) paintWindBox(); });
  const account = new Account(store, {
    rounds: () => rounds, cleared: () => { track.wipe(); friends.wipe(); crew.wipe(); carry.clear(); store.set('growth', null); store.set('draft', null); push.drop('player', 'account'); }, setRounds(list) { rounds = list; track.match(list); for (const r of rounds) if (r.tee && !tees[r.course] && !picker.use(r.course)) tees[r.course] = r.tee; store.set('tees', tees); keepRounds(); render(); }, today, course: () => S.pack?.id, courses: () => courses,
    boards: () => { const list = courses.filter((c) => !c.open), near = nearest(list).slice(0, 30); return [...new Set([...list.filter((c) => mineIds().has(c.id)), ...near])]; }, mine: () => mineIds(),
    clubs: () => (Object.keys(store.get('clubs', {})).length || store.get('bagAt', 0) ? { clubs: store.get('clubs', {}), edited: store.get('bagAt', 0) || 1 } : undefined),
    setClubs(b) { store.set('clubs', b?.clubs || {}); store.set('bagAt', b?.edited || 0); rebag(); S.club = null; render(); },
    painted: () => { setup.paint(); if (!$('home').hidden) paintTab(); else if (account.me && !$('start').hidden) { started(); phoneFirst(() => home()); } }, seen: (name) => saw(name), entered: () => { started(); if (!$('start').hidden) phoneFirst(() => home()); setTimeout(() => crew.arrive(true)); },
  });
  /** A course with the pars the player corrected. A round keeps the pars it was played with. A retired course has pars only if this device still does. */
  const courseOf = (id, r?) => { const c = courses.find((x) => x.id === id), p = r?.pars || fixes[id]; if (!c) { const g = retired.find((x) => x.id === id), q = p || g?.pars; return parsOk(q, g?.holes) ? { ...g, pars: q, par: q.reduce((a, b) => a + b, 0), gone: true } : undefined; } return p?.length === c.pars.length ? { ...c, pars: p, par: p.reduce((a, b) => a + b, 0) } : c; };
  const mineIds = () => new Set([...rounds.map((r) => r.course), ...(saved.ready ? saved.ids : [])]);
  const book = new Rounds({
    friends: () => friends, rounds: () => rounds, recap(r, c) { const all = hitting.list(), d = usualDrive(all); return recapView(r, c, all.filter((h) => h.round === r.id), d); }, hits: (r, open) => hitting.round(r, open), hitCard: () => hitting.card(), change: changed, today, account, course: courseOf, gone: (id) => retired.find((c) => c.id === id), tee: (id) => tees[id], resume: (r) => open(r.course), rate: () => rate.card(), nudge: { get: () => store.get('nudge'), set: (v) => { store.set('nudge', v); leave(); } }, closed: (r) => setup.clear(r.course), extend: (r) => playOn(r),
    remove(r) { rounds = rounds.filter((x) => x.id !== r.id); keepRounds(); track.dropped(r.id); friends.dropped(r.id); if (r.synced) account.dropped(r.id); },
    setTee(id, t) { if (t) tees[id] = t; else delete tees[id]; store.set('tees', tees); },
  });
  /** The color you play from. Yardages use it until GPS has you on the course, and practice starts there. */
  const picker = new TeePicker(store, {
    id: () => S.pack?.id, holes: () => S.pack?.holes, n: () => S.n, plain: () => !!S.pack?.open, say: (t) => say(t), shut: () => { render(); setup.paint(); }, rating: (id) => tees[id],
    setRating(id, v) { if (v) tees[id] = v; else delete tees[id]; store.set('tees', tees); const r = !S.sim && current(rounds, id, today()); if (r) { if (v) r.tee = v; else delete r.tee; changed(r); } },
    changed(old) { used('tees'); if (S.sim && dist(S.sim, old) < 1) { S.sim = [...teeSpot(hole())]; track.teed(); } map.force = true; render(); },
  });
  /** How far you hit each club, from the shots kept here: hitting.ts. */
  const hitting = new Hitting({ shots: () => track.all, rounds: () => rounds, course: (id, round) => courseOf(id, rounds.find((r) => r.id === round)), typed: () => store.get('clubs', {}), on: () => opt.shots, turnOn: () => setOpt('shots', true), openRound: (r) => book.open(r, true), hit: (...a: Parameters<ShotTracker['hit']>) => track.hit(...a) });
  /** Where your tee shots go, hole by hole: spread.ts. */
  const spreads = new Spread({ shots: () => track.all, course: (id) => courseOf(id), pack: (c) => packOf(c), saved: (id) => saved.has(id), get: (c) => keep([c]), dark: () => opt.dark, on: () => opt.shots, turnOn: () => setOpt('shots', true) });
  /** Shots, from the tee to your ball. Practice has its own and they go away with it. */
  const track = new ShotTracker(store, {
    on: () => opt.shots && !!S.pack, rounds: () => rounds, today, hole: (n) => S.pack.holes[n - 1], n: () => S.n, me: () => S.sim || (S.me && S.away < ON_COURSE ? S.me : null), age: () => (S.sim ? 0 : gps.age), manual: () => S.manual,
    from: () => picker.name, steady: () => !!S.sim || (gps.fix?.acc <= 15 && gps.age <= 15), target: () => S.target, aimed: (p) => { S.target = p; S.club = null; }, flag: (n) => pins[`${S.pack.id}|${n}`] || S.pack.holes[n - 1].green.center, judge: (p, d) => judged(p, d), say: (t, ms) => say(t, ms), render: () => render(), dark: () => opt.dark, asks: () => opt.askClub, hitting, club: () => S.club, marked: () => { used('record_shot'); if (S.sim) stopWalk(); recorder.marked(); },
  });
  /** Record a shot, from Home: record.ts. */
  const recorder = new Recorder({
    track, n: () => S.n, me: () => (S.me && S.away < ON_COURSE ? S.me : null), found: () => S.auto?.n !== null, miles: () => (S.me && S.away >= ON_COURSE ? farText() : null), name: () => S.pack.name, gps, ask: (...a: Parameters<Hitting['ask']>) => hitting.ask(...a),
    close: () => { store.set('last', null); home(); },
  });
  const farText = () => { const mi = S.away / 1609.34; return `${mi < 10 ? mi.toFixed(1) : Math.round(mi).toLocaleString()} mi`; };
  /** Your clubs as the app counts on them: what you really hit where there's enough to go by, and what you typed for the rest. Looked at again on every hole, not after every shot, so a tip doesn't move while you stand over it. */
  function rebag() { clubs = bagFor(opt.real ? hitting.list() : [], store.get('clubs', {}), opt.real); }
  /** Your drive in yards, once there are enough to call it usual. */
  function usualDrive(list) { const d = hitShots(list, store.get('clubs', {})).drives; return d.n >= ENOUGH ? d.yards : 0; }
  /** The easiest way to bogey from here: plan.ts. */
  const planner = new GamePlan({
    on: () => opt.plan && !opt.tour, pack: () => S.pack, hole: (n) => S.pack.holes[n - 1], n: () => S.n, bag: () => clubs, live: () => standing().live, tee: () => picker.name, dark: () => opt.dark, render: () => render(), clubs: () => openClubs(),
    extra(a, b) { const q = playsFor(a, b, (p) => S.pack.elevation.heightAt(p), opt.wind ? wind() : null, opt.plays && S.pack.hills); return q.total - q.d; },
    key: () => { const w = opt.wind && wind(); return [opt.plays, w ? `${Math.round(w.speed / 3)}/${Math.round(w.from / 30)}` : ''].join(); },
  });
  /** Where the next shot is from, for the plan: the tee before you've hit, or your ball once you've said you're at it. null in between, and when nobody knows how many you've had. */
  function lying(at) {
    if (opt.tour || !opt.plan || S.tab !== 'hole' || asked() || flying() || recorder.on) return null; if (!at.live) return { p: at.p, used: 0 }; const h = hole(), X = track.now(); if (greenDistances(at.p, h.green).onGreen) return null;
    if (X?.kind === 'done') return { p: X.q.to, used: X.q.k }; return (!X || X.kind === 'ready') && teeDistance(at.p, h) < 25 ? { p: at.p, used: 0 } : null;
  }
  /** You tapped or dragged a spot on the hole. Close to you with a shot on its way, it can also be where your ball is. */
  function aimAt(p) { used('aim_dot'); S.target = p; track.spotted(opt.view === 'behind' && !S.flat ? null : p); render(); }
  let hand = store.get('hand', null); // wind set by hand: { speed, from, at }
  const HAND_LASTS = 4 * 3600e3;
  const hole = () => S.pack.holes[S.n - 1];
  const pinKey = () => `${S.pack.id}|${S.n}`;
  const ON_COURSE = 400; // metres from any hole that still count as being at the course
  const SCREENS = ['start', 'phone', 'home', 'library', 'setup', 'play'], screen = (id) => { if (id === 'library') saw('find_course'); if (id === 'setup') saw('round_setup'); if (id === 'play') saw('hole'); for (const s of SCREENS) $(s).hidden = s !== id; document.body.scrollTop = document.documentElement.scrollTop = 0; watching(id); };

  /** Which screen they're on, by name only: never which course, or whose round. */
  let onScreen = ''; const TABS = { tabPlay: 'home', tabCourses: 'courses', roundsBox: 'rounds', boardBox: 'leaderboard', tabMe: 'you' }, BOXES = { courseBox: 'course', scoreBox: 'scorecard', shotBox: 'shot', trackBox: 'my_shots', planBox: 'game_plan', hitBox: 'distances', spreadBox: 'tee_shots', whichBox: 'which_club', windBox: 'wind', viewBox: 'views', holes: 'hole_list', clubsBox: 'clubs', settings: 'settings', roundBox: 'round', teesBox: 'tees', hcpBox: 'handicap', newsBox: 'news', friendsBox: 'friends', joinBox: 'join', friendBox: 'add_friend' };
  function saw(name) { if (name === onScreen) return; onScreen = name; count('$screen', { $screen_name: name }); }
  /** Boxes that only open when you ask for them, so opening one is using it. And buttons that get made anew all the time, so their place listens. The rest of the features say so where they happen. */
  const OPENS = { shotBox: 'shot_details', planBox: 'game_plan', windBox: 'wind', trackBox: 'my_shots', hitBox: 'hitting_stats', spreadBox: 'shot_spread', hcpBox: 'handicap' };
  for (const [id, name] of Object.entries(BOXES)) { const box = $(id), show = box.showModal; box.showModal = function () { show.call(box); saw(name); if (OPENS[id]) used(OPENS[id]); }; }
  const TAPS = [['hitPick', 'button[aria-label]', 'club_pick'], ['whichList', 'button', 'club_pick'], ['setupBody', '.picks3 button, .picks2 button, .starts button, .switches input', 'round_setup']];
  for (const [id, what, name] of TAPS) $(id).addEventListener('click', (e) => { if ((e.target as Element).closest(what)) used(name); });
  for (const [id, type] of [['boardTabs', 'click'], ['boardCourse', 'change']]) $(id).addEventListener(type, () => { if (account.me) used('leaderboard'); });

  /* ---------- first screen ---------- */
  /** Installed on the home screen, it's an app: no landing page under it. */
  const app = matchMedia('(display-mode: standalone)').matches || !!navigator.standalone; if (app) document.documentElement.classList.add('app');
  let brought: true | Promise<unknown> = true; // or a promise, while the iPhone's browser copy is on its way
  const api: Account['api'] = (path, body?, headers?) => account.api(path, body, headers);
  const players = new Players({ store, today, newId, app, api, get ready() { return brought; } });
  /** Friends on the same card: friends.ts. */
  const friends = new Friends(store, {
    iphone: () => !app && has('open') && invited(guide.p), getApp: () => guide.invite(playNow),
    app, today, newId, api, me: () => account.me?.name, current: (id) => current(rounds, id, today()), fixed: (id) => fixes[id], pars: (g) => g.pars?.v || courseOf(g.course)?.pars || [],
    async course(id) { await load(); for (let i = 0; i < 60 && !courses.some((c) => c.id === id) && !['fresh', 'missing'].includes(library.state); i++) await new Promise((ok) => { setTimeout(ok, 300); }); return courses.find((c) => c.id === id); },
    async get(c) { await keep([c]); return saved.has(c.id); }, play: (id, joined) => { started(); (joined ? open : play)(id); }, async look(g) { started(); await home('roundsBox'); const r = rounds.find((x) => x.id === g.round); if (r) book.open(r); },
    here: () => (S.pack && !S.sim ? S.pack.id : null), reading: () => ($('scoreBox').open ? group() : $('roundBox').open && book.now ? friends.of(book.now.id) : null), news(g, t) { if (group() === g) say(t, 5000); },
    changed() { if (S.pack) render(); setup.paint(); friends.repaint(); if (group() && $('scoreBox').open) paintScores(); homeSig = ''; repaint(); },
    mine(g, list) {
      let r = rounds.find((x) => x.id === g.round) || (g.done ? null : current(rounds, g.course, g.day)); const old = g.day !== today();
      if (!r) { if (!list.some((n) => n.strokes)) return; r = { id: newId(), course: g.course, day: g.day, at: g.at, scores: {}, ...(old && { done: true }), ...(teeOk(tees[g.course]) && { tee: tees[g.course] }), ...(g.pars && { pars: g.pars.v }), ...(old ? holesOk(g.plan, g.pars?.v.length || courseOf(g.course)?.pars.length) : setup.bits(g.course, g.pars?.v.length || courseOf(g.course)?.pars.length)) }; rounds = [...rounds, r].sort((a, b) => a.at - b.at); if (!old) track.joined(r); }
      for (const n of list) if (n.strokes) r.scores[n.hole] = n.strokes; else delete r.scores[n.hole]; g.round = r.id; r.edited = Date.now(); keepRounds(); account.soon();
    },
    plan: (id) => { const p = setup.plan(id), n = courseOf(id)?.pars.length, q = holesOk(p, n); return Object.keys(q).length ? q : null; }, setPlan(g, p) { if (friends.live(g.course) === g) { setup.heard(g.course, holesOk(p, courseOf(g.course)?.pars.length)); if (S.pack) render(); } },
    setPars(g, v) { if (group() === g) S.pack.holes.forEach((h, i) => { h.par = v[i]; }); const r = rounds.find((x) => x.id === g.round); if (r) { r.pars = [...v]; r.edited = Date.now(); keepRounds(); account.soon(); } },
  });
  /** Who I'm playing with on this course, unless it's practice. */
  const group = () => (S.pack && !S.sim ? friends.live(S.pack.id) : null);
  /** Whether this phone still has a score to ask for on a hole, and whose is next. */
  const skipped = new Set(), nextUp = (g, n) => friends.asks(g, n).find((p) => !skipped.has(`${g.id}|${n}|${p.id}`)), needs = (n) => { const g = group(); return g ? !!nextUp(g, n) : !scores()[n]; };
  const crew = new Crew(store, { api, me: () => (account.me && !account.expired ? account.me.id : null), on: () => account.on !== false, up: () => account.open(account.expired ? 'in' : 'up'), log: () => account.open('in'), iphone: () => !app && has('open') && invited(guide.p), browser: () => !app && !!guide.p });
  $('joinBtn').onclick = $('joinBtn2').onclick = () => friends.join('');
  const started = () => { players.began(); players.hello(); };
  const playNow = () => { started(); (mineIds().size ? home : openLibrary)(); };
  /** The first screen already offered an iPhone the app, and they picked the browser, so next is only the website's own guide. */
  function justPlay() { started(); if (guide.beta && guide.due) guide.offer(playNow); else phoneFirst(playNow); }
  const chose = (choice, then) => () => { count('start_chosen', { choice }); then(); };
  for (const b of [$('goPlay'), $('goPlay2'), ...document.querySelectorAll<HTMLElement>('.goWeb')]) b.onclick = chose('play', justPlay); $('goUp').onclick = chose('create_account', () => account.open('up')); $('goIn').onclick = chose('log_in', () => account.open('in'));

  /* ---------- putting it on the home screen ---------- */
  const guide = new PhoneGuide(store, { show: () => screen('phone'), rounds: () => rounds.length, me: () => account.me, can: () => account.on !== false, up: () => account.open('up'), leave, card: () => players.card() });
  /** The first time on a phone, before they play: a course saved and a round started in the browser would have to come along later. */
  function phoneFirst(then) { if (guide.due) guide.invite(then); else then(); }
  paintFront($('start'), guide.beta, chose('app', () => guide.invite(playNow)));
  $('phoneCardGo').onclick = () => (guide.card === 'beta' ? guide.invite(() => home()) : guide.offer(() => home())); $('phoneCardNo').onclick = () => { guide.hide(); $('phoneCard').hidden = true; };
  function paintPhoneCard() { const k = guide.card; $('phoneCard').hidden = !k; if (k) [$('phoneCardGo').querySelector('b').textContent, $('phoneCardGo').querySelector('small').textContent] = k === 'beta' ? ['You’ve been invited', 'Try the iPhone app early. It’s a free private beta on TestFlight.'] : ['Put Beat Bogey on your phone', 'It opens like an app and fills the screen']; }
  /** On an iPhone, leaves a copy of what's here where the home screen app will find it. */
  function leave() {
    if (app || !guide.p?.carries) return; const known = store.get('known', {}), ids = [...mineIds()];
    const d = { rounds, clubs: store.get('clubs', {}), bagAt: store.get('bagAt', 0), tees, pars: fixes, nums, opt, setup: setup.now, shots: track.all, teebox: picker.all, saved: [...saved.ids], player: players.card(), visit: ticket(), friends: friends.bag(), asks: asks.bag(), rate: rate.bag(), nudge: store.get('nudge'), beta: store.get('beta'), known: Object.fromEntries(ids.filter((id) => known[id]).map((id) => [id, known[id]])) };
    carry.pack(ids.length || Object.keys(d.clubs).length || d.player || d.visit || d.asks ? d : null, localStorage.getItem('gg.nocount'), localStorage.getItem('gg.told')).catch(() => { /* they still have it here */ });
  }
  onChoice(leave); const came = app ? carry.left() : null; // in the home screen app, the first time
  if (came) { if (came.choice && localStorage.getItem('gg.nocount') === null) { localStorage.setItem('gg.nocount', came.choice); if (came.told) localStorage.setItem('gg.told', came.told); } started(); if (!came.pieces) carry.clear(); }
  async function bring() {
    if (!came?.pieces) return true; const d = await carry.unpack(came.pieces).catch(() => null); adopt(d?.visit); if (!d) return false; players.adopt(d.player); await load(); // no luck yet: it's there for the next time it opens
    const have = new Set(rounds.map((r) => r.id)), fresh = (d.rounds || []).filter((r) => !have.has(r.id)); rounds = [...rounds, ...fresh].sort((a, b) => a.at - b.at); keepRounds();
    tees = { ...d.tees, ...tees }; store.set('tees', tees); fixes = { ...d.pars, ...fixes }; store.set('pars', fixes); nums = { ...numbersOk(d.nums), ...nums }; store.set('nums', nums); store.set('known', { ...d.known, ...store.get('known', {}) }); if (!store.get('opt')) { Object.assign(opt, d.opt); store.set('opt', opt); }
    if (!Object.keys(store.get('clubs', {})).length && d.clubs) { store.set('clubs', d.clubs); store.set('bagAt', d.bagAt); } track.adopt(d.shots || []); picker.adopt(d.teebox); if (d.friends) friends.adopt(d.friends); asks.adopt(d.asks); rate.adopt(d.rate); for (const k of ['nudge', 'beta']) if (d[k] && !store.get(k)) store.set(k, d[k]); setup.adopt(d.setup); gather(); carry.clear(); account.soon();
    const want = courses.filter((c) => (d.saved || []).includes(c.id) && !saved.has(c.id)), bits = [fresh.length && (fresh.length === 1 ? '1 round' : `${fresh.length} rounds`), want.length && (want.length === 1 ? '1 course' : `${want.length} courses`)].filter(Boolean); keep(want);
    if (bits.length) { $('moved').replaceChildren(el('div', { className: 'bb-card' }, el('p', { textContent: `Your ${bits.join(' and ')} came along from the browser.` }), btn('Good', () => { $('moved').hidden = true; }, 'bb-btn wide'))); $('moved').hidden = false; } homeSig = ''; repaint(); return true;
  }

  /* ---------- home ---------- */
  let own = [], retired = [], courses = [], shown = 20, here = store.get('here', null), tab = 'tabPlay'; const saved = new Saved(), failed = new Set(), library = new Library(), packs = {};
  const nearest = (list) => order(list, here);
  /** Until you tap Near me, the list starts from the area your connection seems to be in. It's a guess, so it's never saved, and shows no miles. */
  let guess = null, guessing = false;
  /** The app's own courses, the library, and any saved course that has since left the library. */
  function gather() { const known = store.get('known', {}), ids = new Set(own.map((c) => c.id)); courses = [...own]; for (const c of [...library.ready, ...Object.values(known)]) if (!ids.has(c.id)) { ids.add(c.id); courses.push(c); } }
  /** Saved and played courses are written down here too, so they open and score even without the library's list. */
  function note(list) { const known = store.get('known', {}); for (const c of list) if (c.lib) { const { words, near, ...rest } = c; known[c.id] = rest; } store.set('known', known); }
  /** Wind is kept for the course being played and the nearest saved ones, not for the whole list. */
  const windy = () => { const list = nearest(courses.filter((c) => saved.has(c.id))).slice(0, 12); return S.course && !list.includes(S.course) ? [S.course, ...list] : list; };
  const mb = (kb) => `${Math.max(.1, kb / 1024).toFixed(kb < 10240 ? 1 : 0)} MB`;
  async function load() {
    if (!own.length) { [own, retired] = await Promise.all(['courses/index.json', 'retired.json'].map(async (f) => (await fetch(f)).json())); await Promise.all(retired.filter((c) => rounds.some((r) => r.course === c.id)).map(async (c) => { c.pars = await keptPars(c.id); })); gather(); library.load(async () => { gather(); await saved.look(courses); repaint(); freshen(); offerMove(); }); }
    await saved.look(courses);
  }
  const repaint = () => { if (!$('home').hidden) paintTab(); if (!$('library').hidden) paintLibrary(); };
  async function home(to = 'tabPlay') {
    gps.stop(); sleepOk(); three.stop(); setup.shut(); recorder.shut(); S.pack = null; if (!opt.home && to === 'tabCourses') to = 'tabPlay'; S.course = null; stopWalk(); tab = to; screen('home'); saw(TABS[to]); await load(); paintTab(); weather.refresh(windy()); locate(false); freshen();
  }
  const OLD = [['tabPlay', 'Play', 'M7 21V4l11 4-11 4'], ['roundsBox', 'Rounds', 'M5 4h14v16H5zM9 9h6M9 13h6'], ['boardBox', 'Board', 'M4 20v-7h5v7M9.5 20V6h5v14M15 20v-9h5v9'], ['tabMe', 'You', 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 4-7 8-7s8 2 8 7']];
  const NEW = [['tabPlay', 'Home', 'M3 11l9-7 9 7v9h-6v-6H9v6H3z'], ['tabCourses', 'Courses', OLD[0][2]], ['boardBox', 'Friends', 'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.7-4 3-6 6.500-6s5.800 2 6.500 6M16 5a3.500 3.500 0 010 6.500M18 14.500c2 .8 3 2.700 3.500 5.500'], ['roundsBox', 'My game', 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'], OLD[3]];
  /** The new Home or the old one: the same pieces, in other places. opt.home, switched in Settings. */
  function arrange() {
    const on = opt.home, list = on ? NEW : OLD; document.documentElement.classList.toggle('front', on); $('now').hidden = !on; $('roundsHead').hidden = $('boardHead').hidden = $('friendsTop').hidden = !on; $('roundsTitle').textContent = on ? 'My game' : 'Rounds'; $('boardTitle').textContent = on ? 'Friends' : 'Leaderboard';
    for (const [id, name, d] of list) { const b = document.querySelector(`[data-tab=${id}]`); b.lastChild.textContent = name; b.querySelector('path').setAttribute('d', d); $('tabs').append(b); } document.querySelector<HTMLElement>('[data-tab=tabCourses]').hidden = !on; if (!on && tab === 'tabCourses') tab = 'tabPlay';
    if (on) { $('tabCourses').append($('mine'), $('findBtn')); $('friendsTop').replaceChildren(btn('Play with friends', () => (front.c ? friends.open(front.c.id) : openLibrary()), 'bb-btn bb-btn-primary wide'), $('joinBtn')); } else $('offline').before($('mine'), $('findBtn'), $('joinBtn')); homeSig = '';
  }
  function showTab(id) { tab = id; if (id !== 'tabPlay') gps.stop(); saw(TABS[id]); document.documentElement.scrollTop = 0; paintTab(); }
  for (const b of document.querySelectorAll('#tabs button')) b.onclick = () => { showTab(b.dataset.tab); if (tab === 'boardBox') account.openBoard(); };
  function paintTab() {
    for (const b of document.querySelectorAll('#tabs button')) { b.toggleAttribute('aria-current', false); if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); $(b.dataset.tab).hidden = b.dataset.tab !== tab; }
    if (tab === 'tabPlay' || tab === 'tabCourses') paintHome(); else if (tab === 'roundsBox') { book.paint(); spreads.card(); } else if (tab === 'boardBox') { account.paintBoard(); crew.paint(); crew.load(); } else paintMe();
  }
  /** Courses somebody asked for that aren't in yet: requests.ts. */
  const asks = new Requests({ store, newId, api, on: () => account.on !== false, courses: () => courses, wait: () => library.wait, saved: (id) => saved.has(id), get: (c) => { used('offline_course'); return keep([c]); }, row: (c, how) => courseRow(c, how), away: (c) => away(c), asked: () => used('course_request'), tells: () => account.tell !== false, email: () => account.me?.email, changed: () => { if (!$('library').hidden) paintLibrary(); leave(); } });
  /** What they think of the app, asked at the end of a round: rate.ts. An Android phone isn't asked about an iPhone app. */
  const rate = new Ratings({ store, newId, api, on: () => account.on !== false, iphone: () => guide.p?.os !== 'android', changed: () => { used('rate_round'); leave(); } });
  /** Brings saved courses up to date when the library has a better copy. */
  function freshen() { if (navigator.onLine !== false) for (const c of courses.filter((x) => saved.old.has(x.id))) saved.save(c).then(() => { delete packs[c.id]; note([c]); }).catch(() => { /* the saved copy still works */ }); }
  let noFix = ''; // why Near me didn't work
  /** Only asks for your position when you tap. After that it keeps the list in order by itself. */
  async function locate(ask) {
    const ok = ask || (await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null))?.state === 'granted'; if (!ok || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((p) => { seen(p.coords.latitude, p.coords.longitude); repaint(); }, (e) => { if (ask) { noFix = e.code === 1 ? 'Location is off for this site, so search by course or city. ' : 'No GPS here yet. Search by course or city, or try again. '; $('near').textContent = 'Near me'; paintLibrary(); } }, { maximumAge: 10 * 60e3, timeout: 20e3 });
  }
  /** Asks once, and the list waits two seconds at most. After that it's by name, and it doesn't move under your finger. */
  function lookAround() {
    if (here || guess || guessing || navigator.onLine === false) return; guessing = true; const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 2000);
    fetch('api/around', { cache: 'no-store', signal: stop.signal }).then((r) => (r.ok ? r.json() : null)).then((g) => { guess = g; }).catch(() => { /* by name, then */ }).finally(() => { clearTimeout(timer); guessing = false; if (!$('library').hidden) paintLibrary(); });
  }
  function seen(lat, lon) { here = { lat: +lat.toFixed(3), lon: +lon.toFixed(3) }; store.set('here', here); }
  const away = (c) => { const m = here && milesTo(c, here); return m === null ? '' : m < 10 ? `${m.toFixed(1)} mi` : `${Math.round(m).toLocaleString()} mi`; };
  const toPack = (c, file) => (isOpen(file) ? openPack(file, nums[c.id]) : loadPack(file)); // a course with no hole numbers is put together with yours
  const facts = (c) => c.open ? `${c.pars.length} holes` : `${c.pars.length === 9 ? '9 holes, par' : 'Par'} ${c.par}, ${c.yards.toLocaleString()} yards`;
  /** What a course goes without, said before anyone plays it. */
  const lack = (c) => { const m = missing(c); return m.length ? [el('p', { className: 'lacks', textContent: `${m.join('. ')}.` })] : []; };
  const lately = () => current(rounds.filter((r) => courses.some((c) => c.id === r.course)), [...rounds].reverse().find((r) => !r.done && r.day === today())?.course, today());

  /** The course you most likely want, first and big: the round you're in, the course you're at, the last one you played, or the nearest. */
  function choose(mine) {
    const live = lately(); if (live && mine.some((c) => c.id === live.course)) return mine.find((c) => c.id === live.course);
    const near = here && mine.find((c) => milesTo(c, here) < 3), last = [...rounds].sort((a, b) => b.at - a.at).map((r) => mine.find((c) => c.id === r.course)).find(Boolean); return near || last || mine[0];
  }
  async function picture(canvas, c) { try { const p = await packOf(c); if (canvas.isConnected) thumb(canvas, p); } catch { /* it stays green */ } }
  /** A course's file, put together once and kept for the pictures, Home and the tee shots. */
  const packOf = (c) => { const p = (packs[c.id] ||= readPart(c, 'course').then((f) => toPack(c, f))); p.catch(() => { delete packs[c.id]; }); return p; };
  /** The new Home: front.ts. */
  const front = new Front({
    async pack(c) { const [P, tees] = await Promise.all([packOf(c), picker.ready()]); picker.dress(c.id, P.holes, P.open ? {} : tees); return P; }, next(c, P) { const r = current(rounds, c.id, today()), w = holeOrder(setup.plan(c.id), P.holes.length, r?.scores || {}); return w.find((n) => !r?.scores[n]) || w[0]; },
    pars: (c) => courseOf(c.id, current(rounds, c.id, today())).pars, fix: () => (gps.fix && gps.age < 120 && gps.fix.acc < 40 ? gps.fix : null), wind: (c) => (opt.wind && !opt.tour ? wind(c) : null), tee: (c) => picker.use(c.id), facts: (c) => [facts(c), here && milesTo(c, here) < 1 ? '' : away(c)].filter(Boolean).join('. '), tell: (r, c) => { const m = match(r.scores, courseOf(c.id, r).pars); return `Through ${m.played}. ${tell(m)}`; },
    group: (c) => friends.live(c.id), says: (g) => friends.says(g), play: (c) => play(c.id), record: (c) => recordShot(c.id), friends: (c) => friends.open(c.id), open: (c) => openCourse(c), find: () => openLibrary(),
  });
  /** At the course, Home measures from where you stand. Only when location was allowed before: Home never asks. */
  async function follow(top) {
    if (!top || !here || milesTo(top, here) > 3) return gps.stop(); if (!gps.fix && (await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null))?.state !== 'granted') return; if (!S.pack && !$('home').hidden && tab === 'tabPlay') gps.start();
  }
  /** Straight to measuring one shot, with no round to set up. If there's a round on, the shot goes with it. */
  async function recordShot(id) { if (!opt.shots) setOpt('shots', true); recorder.open(); await open(id); if (!S.pack) recorder.shut(); render(); }
  let homeSig = '';
  function paintHome() {
    const mine = saved.ready ? nearest(courses.filter((c) => saved.has(c.id))) : [], top = choose(mine), live = lately(), rest = opt.home ? mine : mine.filter((c) => c !== top);
    if (opt.home && tab === 'tabPlay' && (saved.ready || courses.length)) { front.paint(top, live?.course === top?.id ? live : null); follow(top); }
    const sig = JSON.stringify([opt.home, mine.map((c) => c.id), top?.id, live && [live.course, live.scores], friends.all.length, here, rounds.length, innerWidth]); paintOffline(); paintPhoneCard(); paintJoined(); news.paintCard(); asks.paintCard(); if (sig === homeSig && ($('top1').children.length || opt.home)) return; homeSig = sig;
    if (opt.home) $('top1').replaceChildren(); else if (!top) $('top1').replaceChildren(el('div', { className: 'hero' }, el('div', { className: 'empty' }, el('img', { src: 'brand/ball.svg', alt: '' }), el('h2', { textContent: 'Where are you playing?' }), el('p', { textContent: 'Pick a course and save it once, on cellular or Wi-Fi. After that it works with no signal.' }), btn('Find a course', openLibrary, 'bb-btn bb-btn-primary wide'))));
    else {
      const cv = el('canvas', { width: 640, height: 200 }), on = live?.course === top.id, m = on && match(live.scores, courseOf(top.id, live).pars), g = friends.live(top.id); cv.setAttribute('aria-hidden', 'true');
      $('top1').replaceChildren(el('div', { className: 'hero' }, cv, el('div', {}, el('h2', { textContent: top.name }), el('p', { textContent: on ? `Through ${m.played}. ${g ? friends.says(g) : tell(m)}` : [facts(top), away(top)].filter(Boolean).join('. ') }), ...(on ? [] : lack(top)), el('div', { className: 'row' }, btn(on ? 'Keep playing' : 'Play', () => play(top.id), 'bb-btn bb-btn-primary'), btn('More', () => openCourse(top), 'bb-btn')), btn(g ? 'Friends in this round' : 'Play with friends', () => friends.open(top.id), 'bb-btn wide with')))); picture(cv, top);
    }
    $('findBtn').hidden = !top && !opt.home; $('mine').hidden = !rest.length;
    $('courses').replaceChildren(...rest.map((c, i) => { const cv = el('canvas', { width: 64, height: 52 }); cv.setAttribute('aria-hidden', 'true'); if (i < 14) setTimeout(() => cv.isConnected && picture(cv, c), 60 * i); return el('li', {}, el('button', { onclick: () => openCourse(c) }, cv, el('b', { textContent: c.name }), el('small', { textContent: [c.city, away(c)].filter(Boolean).join('. ') }))); }));
  }
  $('findBtn').onclick = () => openLibrary();
  /** Everything about one course that isn't "play": practice, its rating, taking it off the device. */
  function openCourse(c) {
    const box = $('courseBox'), cv = el('canvas', { width: 440, height: 170, style: 'display:block;width:100%;height:170px;border-radius:12px;margin-bottom:14px' }), go = (sim) => () => { box.close(); if (sim) open(c.id, true); else play(c.id); }; let sure = false; cv.setAttribute('aria-hidden', 'true');
    const drop = btn('Remove from this device', () => { if (!sure) { sure = true; drop.textContent = 'Tap again to remove it'; return; } saved.remove(c, courses).then(() => { delete packs[c.id]; box.close(); repaint(); }); }, 'bb-btn-quiet bb-btn wide');
    let clear = false; const again = btn('Number the holes again', () => { if (!clear) { clear = true; again.textContent = 'Tap again to clear your numbers'; return; } delete nums[c.id]; store.set('nums', nums); delete fixes[c.id]; store.set('pars', fixes); delete packs[c.id]; again.disabled = true; again.textContent = 'Cleared. You’ll pick the greens when you play.'; }, 'bb-btn-quiet bb-btn wide');
    const shots = opt.home && spreads.count(c.id), words = [el('h2', { className: 'bb-h2', textContent: c.name, style: 'margin-bottom:4px' }), el('p', { textContent: [c.city, c.access, facts(c), away(c)].filter(Boolean).join('. ') })];
    $('courseBody').replaceChildren(...(opt.home ? [el('header', {}, cv, ...words)] : [cv, ...words]), ...lack(c), el('p', { className: 'fine', textContent: `${c.flight ? `Greens measured ${c.flight}. ` : ''}Built from open maps, so ${c.open ? 'check the yards on a hole you know' : 'check hole numbers and pars against the card'}.`, style: 'margin:4px 0 16px' }),
      el('div', { className: 'stack' }, btn(opt.home ? (lately()?.course === c.id ? 'Keep playing' : 'Start round') : 'Play', go(false), 'bb-btn bb-btn-primary'), ...(shots ? [btn('My tee shots here', () => { box.close(); spreads.open(c.id); }, 'bb-btn')] : []), btn('Play with friends', () => { box.close(); friends.open(c.id); }, 'bb-btn'), btn('Practice round', go(true), 'bb-btn')), el('details', {}, el('summary', { textContent: ASK }), book.tee(null, c, (t) => book.setTee(null, c, t))), ...(nums[c.id] ? [again] : []), ...(opt.home ? [el('a', { className: 'bb-btn-quiet bb-btn wide', href: 'help', textContent: 'Report a mistake on this course' })] : []), ...(saved.ready ? [drop] : []), btn('Close', () => box.close(), 'bb-btn-quiet bb-btn wide'));
    box.showModal(); box.scrollTop = 0; picture(cv, c);
  }

  /* ---------- picking a course ---------- */
  let allNew = false; // every recently added course, not just the first three
  async function openLibrary() { gps.stop(); recorder.shut(); S.pack = S.course = null; screen('library'); shown = 20; allNew = false; noFix = ''; lookAround(); await load(); paintLibrary(); locate(false); }
  $('libBack').onclick = () => home(tab === 'tabCourses' ? tab : 'tabPlay');
  /** One course with its button: Get, or Play once it's saved. line: what to say under the name in place of the usual. */
  function courseRow(c, { line, className = '', quiet }: { line?: any[]; className?: string; quiet?: boolean } = {}) {
    const has = saved.has(c.id), busy = saved.busy.has(c.id), b = has ? btn('Play', () => play(c.id), 'bb-btn bb-btn-primary') : btn(busy ? 'Getting it' : 'Get', () => { const kind = c.lib ? 'library' : 'built_in'; count('course_picked', { holes: c.pars.length, kind }); used('offline_course'); keep([c]).then(() => { if (saved.has(c.id)) count('course_saved', { holes: c.pars.length, kind }); }); }, 'bb-btn'); b.disabled = busy; b.setAttribute('aria-label', `${b.textContent} ${c.name}`);
    return el('li', { className }, el('div', { className: 'item' }, el('b', { textContent: c.name }), el('small', {}, ...(line || [[c.city, away(c), facts(c), !has && c.kb > 1024 && mb(c.kb)].filter(Boolean).join('. ')])), el('span', { className: 'end' }, b, quiet), ...lack(c), failed.has(c.id) && el('p', { className: 'bad', role: 'alert', textContent: 'Couldn’t get it. Check your signal and try again.' })));
  }
  /** Above the list until you search: what you asked for that's in now, then what's new. Says whether there was anything. */
  function paintTop(text) {
    const mine = text ? [] : asks.inRows(), all = text ? [] : recent(own, Date.now()).filter((c) => !mine.some((x) => x.c === c)), news = allNew ? all : all.slice(0, 3), part = (title, rows, more?) => rows.length > 0 && el('section', {}, el('h2', { className: 'bb-h2', textContent: title }), el('ul', { className: 'list' }, ...rows), more);
    const parts = [part('Your requests', mine.map((x) => x.row)), part('Recently added', news.map((c) => courseRow(c, { line: [[c.city, away(c), addedOn(c, Date.now())].filter(Boolean).join('. ')] })), all.length > news.length && btn(`Show all ${all.length} new ones`, () => { allNew = true; paintLibrary(); }, 'bb-btn-quiet bb-btn wide'))].filter(Boolean);
    $('topList').replaceChildren(...parts); return parts.length > 0;
  }
  function paintLibrary() {
    const text = $('find').value.trim(), spot = here || area(guess, courses), wait = !text && !here && (guessing || (!!guess && library.state === 'none')), hits = wait ? [] : order(find(courses, text), spot), late = text ? still(find(library.wait, text), courses) : [], near = text && !hits.length && !late.length && !wait ? asks.near(text, spot) : [], list = near.length ? near : [...hits, ...order(late, spot)];
    $('found').replaceChildren(...list.slice(0, shown).map((c) => (c.why ? asks.row(c) : courseRow(c)))); const above = paintTop(text); $('allHead').hidden = !above || !list.length;
    $('nothing').hidden = !text || !!(hits.length || late.length); $('nothing').textContent = near.length ? `Nothing called “${text}”. Is it one of these?` : `No course called “${text}” yet.`; asks.paintBar(text, hits.length + late.length, near.length); $('near').hidden = !!here || !navigator.geolocation;
    const n = own.length + library.ready.length; $('restNote').textContent = wait ? 'Finding courses around you.' : `${noFix || (here || text ? '' : spot ? `Starting ${spot.city ? `around ${spot.city}` : 'in your area'}, a guess from your connection. Tap Near me for the closest. ` : navigator.geolocation ? 'Tap Near me to see the closest first. ' : '')}${n > own.length ? `${n.toLocaleString()} courses. ` : library.state === 'missing' ? 'The full list needs signal the first time. ' : ''}Get one on cellular or Wi-Fi, and after that it works with no signal.`;
    $('showMore').hidden = list.length <= shown; $('showMore').textContent = `Show more of ${list.length.toLocaleString()}`; $('landCount').textContent = `${n.toLocaleString()} courses`;
  }
  async function keep(list) {
    navigator.storage?.persist?.(); const queue = [...list], next = async () => { for (let c; (c = queue.shift());) { failed.delete(c.id); const job = saved.save(c); repaint(); try { await job; note([c]); } catch { failed.add(c.id); } repaint(); } };
    await Promise.all([next(), next(), next()]); weather.refresh(windy());
  }
  $('find').oninput = () => { shown = 20; paintLibrary(); }; $('showMore').onclick = () => { shown += 40; paintLibrary(); }; $('near').onclick = () => { noFix = ''; $('near').textContent = 'Finding you'; locate(true); };

  /* ---------- you ---------- */
  function paintMe() {
    $('meName').textContent = account.me ? (account.expired ? 'Log in again' : account.me.name) : 'Create an account'; $('meNote').textContent = account.me ? account.state() : 'Keeps your scores safe, and puts you on the leaderboard';
    paintJoined(); news.paintCard(); rebag(); $('clubsNote').textContent = clubs.length ? `${clubs.length} clubs, ${clubs[0].name} ${clubs[0].yards}` : 'Type in your yardages to get a club for each shot'; $('installRow').hidden = document.documentElement.classList.contains('app'); $('betaRow').hidden = !guide.beta;
  }
  $('accountBtn').onclick = () => account.open(account.me ? 'in' : 'up'); $('clubsBtn').onclick = () => openClubs(); $('settingsBtn').onclick = () => openSettings(); $('aboutBtn').onclick = () => $('aboutBox').showModal(); $('aboutClose').onclick = () => $('aboutBox').close();

  /* ---------- the owner's page ---------- */
  const push = new Push({ store, api, app }), growth = new Growth({ store, api, today, push, seen: () => { account.joined = null; navigator.clearAppBadge?.().catch(() => {}); paintJoined(); } });
  const news = new News({ store, api, push, saw: (id) => players.saw(id) }), writer = new Writer({ store, api, push, newId, sent: () => news.start() });
  $('newsBtn').onclick = () => news.open(); $('writeBtn').onclick = () => writer.open();
  const owner = () => account.me?.role === 'owner' && !account.expired;
  function paintJoined() {
    const who = owner() ? joined(account.joined) : ''; $('joined').hidden = !who; $('joinedWho').textContent = who; $('growthRow').hidden = $('writeRow').hidden = !owner(); $('growthNote').textContent = who || 'New players, rounds and alerts';
    document.querySelector('[data-tab=tabMe]').classList.toggle('dot', !!who);
  }
  $('joined').onclick = $('growthBtn').onclick = () => growth.open();
  /** From a tapped notification. */
  function openFrom(what) { if (what === 'growth' && owner()) growth.open(); else if (what === 'news') news.open(); }
  navigator.serviceWorker?.addEventListener('message', (e) => openFrom(e.data?.open));

  /** From the app's first address to beatbogey.com. The scores stay here too: this makes a copy. */
  let arriving = null;
  async function offerMove() {
    const box = $('moved');
    if (/^#bring=/.test(location.hash) && !arriving) { arriving = move.read(location.hash, [...courses, ...retired]); history.replaceState(null, '', location.pathname); }
    if (arriving) {
      const d = await arriving; if (!d) { arriving = null; return; } const n = d.rounds.length, k = Object.keys(d.clubs).length, bits = [n && `${n} round${n === 1 ? '' : 's'}`, k && `${k} clubs`, d.courses.length && `${d.courses.length} saved course${d.courses.length === 1 ? '' : 's'}`].filter(Boolean); if (!bits.length) return; if ($('home').hidden) { started(); home(); }
      box.replaceChildren(el('div', { className: 'bb-card' }, el('p', { textContent: `Bring over ${bits.join(', ')} from the old address?` }), btn('Bring them', () => {
        const have = new Set(rounds.map((r) => r.id)); rounds = [...rounds, ...d.rounds.filter((r) => !have.has(r.id))].sort((a, b) => a.at - b.at); keepRounds(); tees = { ...d.tees, ...tees }; store.set('tees', tees); picker.adopt(d.teebox);
        if (k && !Object.keys(store.get('clubs', {})).length) { store.set('clubs', d.clubs); store.set('bagAt', Date.now()); rebag(); } arriving = null; box.hidden = true; started(); account.soon(); repaint(); keep(courses.filter((c) => d.courses.includes(c.id) && !saved.has(c.id)));
      }, 'bb-btn bb-btn-primary wide'), btn('No thanks', () => { arriving = null; box.hidden = true; }, 'bb-btn-quiet bb-btn wide'))); box.hidden = false; return;
    }
    if (!move.OLD.test(location.hostname) || !(rounds.length || Object.keys(store.get('clubs', {})).length || saved.ids.size)) return;
    const go = el('a', { className: 'bb-btn bb-btn-primary wide', textContent: 'Take me there', href: await move.link({ rounds, clubs: store.get('clubs', {}), tees, teebox: picker.all, courses: [...saved.ids] }) }); box.replaceChildren(el('div', { className: 'bb-card' }, el('p', { textContent: 'Beat Bogey lives at beatbogey.com now. This takes a copy of your rounds, clubs and courses along.' }), go)); box.hidden = false;
  }

  /** Takes a course off the shelf and lays out your tees and pars. False when it isn't there. */
  async function unpack(c) {
    const id = c.id; try { const [file, map] = await Promise.all([readPart(c, 'course'), picker.ready()]); S.pack = toPack(c, file); picker.start(id, S.pack.holes, S.pack.open ? {} : map); if (S.pack.open && fixes[id]?.length !== S.pack.holes.length) { fixes[id] = S.pack.holes.map((h) => h.par); store.set('pars', fixes); } S.pack.from = c; S.pack.holes.forEach((h, i) => { h.par = fixes[id]?.[i] || h.par; }); note([c]); S.course = c; return true; } catch { failed.add(id); S.pack = null; if ($('library').hidden) openLibrary(); else paintLibrary(); return false; }
  }
  const sharedPars = (id) => friends.live(id)?.pars?.v.forEach((p, i) => { S.pack.holes[i].par = p; });

  /* ---------- setting up a round ---------- */
  const setup = new Setup(store, {
    pack: () => S.pack, course: () => courseOf(S.pack.id), today, round: (id) => current(rounds, id, today()), rounds: () => rounds, group: (id) => friends.live(id), people: (g) => people(g, g.me).filter((p) => p.id !== g.me).map((p) => p.name), scores: (g) => people(g).map((p) => scoresOf(g, p.id)),
    opt, set: (k, on) => setOpt(k, on), facts, picker, friends: (id) => friends.open(id, 'setup'), listed: () => !!account.me && !account.expired && account.me.listed !== false && account.on !== false, save: changed, share: (g, holes) => friends.setPlan(g, holes),
    start: (editing) => (editing ? backToHole() : open(S.pack.id)), back: () => home(), change: () => openLibrary(),
  });
  /** Play on a course: the setup screen first, unless a round is under way there or a friend already set it up. */
  async function play(id) {
    await load(); const c = courses.find((x) => x.id === id), g = friends.live(id); if (!c) return; if (current(rounds, id, today()) || (g && friends.joined(g))) return open(id);
    if (!(await unpack(c))) return; S.sim = null; S.n = 1; sharedPars(id); weather.refresh(windy()); screen('setup'); setup.open();
  }
  /** Back from the setup screen in the middle of a round. A hole that isn't in it anymore gives way to the first one without a score. */
  function backToHole() { screen('play'); const way = holeOrder(plan(), S.pack.holes.length, scores()); if (!way.includes(S.n)) { setHole(upNext(), false); S.auto.choose(S.n); } map.force = true; actSig = ''; render(); }
  /** The other nine too, after finishing one: the same round, opened again. */
  function playOn(r) { const n = courseOf(r.course).pars.length, more = extend(r, n), g = friends.reopen(r.id); delete r.done; delete r.nine; delete r.from; Object.assign(r, more); changed(r); if (g) friends.setPlan(g, more); open(r.course); }
  /** Which holes this round is. Practice is always the whole course. */
  const plan = () => (S.sim ? null : setup.plan(S.pack.id)), way = () => holeOrder(plan(), S.pack.holes.length, S.sim ? null : scores());
  /** The hole played after n. A hole that isn't in the round goes to the next number. */
  const after = (n) => { const w = way(), i = w.indexOf(n); return i < 0 ? (n % S.pack.holes.length) + 1 : w[(i + 1) % w.length]; }, before = (n) => { const w = way(), i = w.indexOf(n), N = S.pack.holes.length; return i < 0 ? ((n - 2 + N) % N) + 1 : w[(i - 1 + w.length) % w.length]; };
  /** The first hole without a score, in the order they're played. */
  const upNext = () => { const w = way(), mine = scores(); return w.find((n) => !mine[n]) || w[0]; };

  async function open(id, sim?, resume?) {
    await load(); const c = courses.find((x) => x.id === id); if (!c || (resume && !saved.has(id))) return; if (!(await unpack(c))) return; setup.shut();
    if (!sim) sharedPars(id); weather.refresh(windy()); S.sim = null;
    S.auto = new AutoHole(S.pack.holes, after, way); S.n = 1; S.me = null; S.manual = false; S.tab = 'hole'; S.ball = {}; S.out = null;
    S.call = null; S.ask = null; S.simScores = {}; S.simCalls = []; S.flat = false; three.stop(); track.start(S.pack, sim); map.setPack(S.pack); trees(S.pack); screen('play');
    const next = sim ? 1 : upNext(); setHole(resume?.n || next, false);
    if (resume?.n) S.auto.choose(resume.n, true); else if (hole().unset || (!sim && way()[0] > 1 && next === way()[0])) S.auto.choose(S.n); // you said where you start, so GPS doesn't go looking pick.fresh(true); S.back = null;
    if (sim) startSim(); else gps.start();
    stayAwake(); render(); titleCard(); if (!resume) count('play_opened', { practice: !!sim });
  }

  /** Tree spots for the flat view. The page works without them, so nothing waits. */
  async function trees(pack) { try { const t = await readPart(pack.from, 'trees'); if (S.pack === pack) { map.trees = t.trees; render(); } } catch { /* the map's own trees stay */ } }

  /* ---------- holes nobody has numbered ---------- */
  const pick = new HolePicker({
    pack: () => S.pack, n: () => S.n, me: () => (!S.sim && S.me && S.away < ON_COURSE && gps.age < 60 && gps.fix.acc < 40 ? S.me : null), dark: () => opt.dark, say: (t, ms) => say(t, ms), render: () => render(), go: (k) => go(k),
    set: (n, g, tee) => numbered(n, entry(S.pack, g, tee)), undo: () => (S.back?.id === S.pack.id && S.back.n !== S.n ? S.back.n : 0), back() { const { n, was } = S.back; S.back = null; renumber(n, was); setHole(n, true); render(); },
  });
  /** Puts a hole's green in, or takes it out again with 0, and has everything that holds on to the holes look again. */
  function renumber(n, v) {
    const id = S.pack.id, kept = fixes[id] || [], was = nums[id]?.[n], old = S.pack.holes[n - 1].parGuess, said = old && kept[n - 1] !== undefined && kept[n - 1] !== old; nums[id] = { ...nums[id] }; if (v === undefined) delete nums[id][n]; else nums[id][n] = v; if (!Object.keys(nums[id]).length) delete nums[id]; store.set('nums', nums); delete packs[id];
    number(S.pack, nums[id]); S.pack.holes.forEach((h, i) => { if ((i + 1 !== n || said) && kept[i]) h.par = kept[i]; }); fixes[id] = S.pack.holes.map((h) => h.par); store.set('pars', fixes); if (group()) friends.setPars(group(), fixes[id]);
    const r = !S.sim && current(rounds, id, today()); if (r) { r.pars = [...fixes[id]]; changed(r); } const t = map.trees; map.setPack(S.pack); map.trees = t; three.stop(); three.forget(); return was;
  }
  function numbered(n, v) {
    used('number_holes'); const live = !!pick.io.me(), was = renumber(n, v), rest = left(S.pack).filter((m) => way().includes(m)); S.back = { id: S.pack.id, n, was }; const h = S.pack.holes[n - 1], says = `Hole ${n} is set${h.straight ? '' : `, ${Object.values(h.yards)[0]} yards`}.`;
    if (live) { S.manual = false; setHole(n, false); S.auto.choose(n, true); titleCard(); say(`${says} The next one comes up when you walk off this green.`, 5000); }
    else if (rest.length) { let m = after(n); while (!rest.includes(m)) m = after(m); setHole(m, true); say(says); } else { setHole(way()[0], true); say(`That’s ${way().length < S.pack.holes.length ? 'all nine' : 'every hole'}. They’re kept on this phone.`, 5000); }
    if (S.sim && !hole().unset) { S.sim = [...teeSpot(hole())]; track.tee(); } render();
  }
  /** The whole course and one question, in place of the yards this hole doesn't have yet. */
  function paintPick() {
    const on = !!hole().unset; $('pickMap').hidden = $('pickPanel').hidden = !on; $('play').classList.toggle('picking', on); $('scoreBtn').classList.toggle('bb-btn-primary', !on); if (!on) { $('pickPanel').dataset.s = ''; return false; }
    text('holeNo', S.n); text('holeInfo', 'No green\nyet'); $('three').classList.add('away'); $('map').hidden = $('greenMap').hidden = $('greenInfo').hidden = $('notice').hidden = $('auto').hidden = $('simbar').hidden = $('teeBtn').hidden = $('wind').hidden = $('shotRow').hidden = $('hitAsk').hidden = $('planRow').hidden = $('putt').hidden = true; $('prev').hidden = $('next').hidden = false; $('play').classList.remove('green', 'ongreen', 'midonly'); actSig = ''; $('act').replaceChildren();
    const [t, c] = S.sim || !gps.fix ? ['', 'good'] : S.away < ON_COURSE ? gpsText() : ['', 'good']; text('gps', t); $('gps').className = c; paintNav(); paintAsk(); $('pickPanel').hidden = !!asked(); pick.paint(); return true;
  }
  $('menuNumber').onclick = () => { $('menu').close(); const n = S.n; S.back = null; renumber(n, 0); setHole(n, true); render(); };

  /* ---------- position ---------- */
  function onPosition() {
    if (!S.pack) { if (gps.fix && !$('home').hidden) front.moved(); return; } if (S.sim) return;
    if (gps.fix) {
      const p = project(S.pack.origin, gps.fix.lat, gps.fix.lon);
      if (Date.now() - (S.seen || 0) > 60e3) { S.seen = Date.now(); seen(gps.fix.lat, gps.fix.lon); } S.me = p; S.away = Math.min(...S.pack.holes.map((h) => locateOnLine(p, h.line).dist), ...(S.pack.open?.greens || []).map((g) => dist(p, g.center)));
      if (S.away < ON_COURSE && gps.fix.acc < 40) { autoHole(p, gps.fix.at); if (S.fixAt !== gps.fix.at) { S.fixAt = gps.fix.at; track.moved(p, gps.fix.at); } store.set('last', { id: S.pack.id, n: S.n, at: Date.now() }); }
    }
    track.tick(); render();
  }
  /** The hole whose score it's asking for right now: the one you've just walked off. It waits while you look at another. */
  const asked = () => asksFor(S.ask, S.askOn, S.n);
  function autoHole(p, t) {
    if (hole().unset) return; // you're telling it which hole this is, so it doesn't guess
    const nx = S.pack.holes[after(S.n) - 1]; if (nx.unset && S.auto.finished && S.auto.n === S.n && !S.manual && distToPolygon(p, hole().green.poly) > 25) { const was = S.n; if (needs(was)) [S.ask, S.askOn] = [was, nx.n]; S.auto.choose(nx.n, true); setHole(nx.n, false); return; }
    if (S.auto.n === null && S.manual) S.auto.choose(S.n);
    S.auto.busy = track.busy(); const was = S.auto.n, n = S.auto.update(p, t);
    if (n !== was && was !== null) { S.manual = false; const left = S.auto.left; if (!S.sim && left && needs(left)) [S.ask, S.askOn] = [left, n]; }
    if (n !== S.n && !S.manual) setHole(n, false);
  }
  /** Where distances are measured from: you, or your tee when you aren't on the course. */
  function standing() {
    const b = track.ball(); if (b) return { p: b, live: true, ball: true };
    if (S.sim) return { p: S.sim, live: true };
    if (S.me && S.away < ON_COURSE && gps.age < 120) return { p: S.me, live: true };
    return { p: teeSpot(hole()), live: false };
  }

  function setHole(n, manual) {
    const was = S.n; n = ((n - 1 + S.pack.holes.length) % S.pack.holes.length) + 1; if (n !== was) track.leave(was); three.stop(); three.reset(); S.club = null; S.call = null; say(''); rebag();
    S.n = n; S.target = S.plan = null; map.v.user = null; map.force = true; green.v.user = null; S.hazards = hole().unset ? [] : hazardsForHole(hole(), S.pack.features, S.pack.holes); pick.fresh(); if (hole().unset) S.tab = 'hole';
    if (manual) { S.manual = true; S.auto.choose(S.n); if (S.sim) { stopWalk(); S.sim = [...teeSpot(hole())]; if (!hole().unset) track.tee(); } }
    if (S.n !== was) titleCard();
  }
  /** The hole's name across the screen for a second, like the start of a level. The yardages are there the whole time. */
  function titleCard() { const e = $('card1'), h = hole(); if (h.unset) { e.className = ''; return; } e.className = ''; e.replaceChildren(`Hole ${h.n}`, el('small', { textContent: `Par ${h.par}${h.parGuess === h.par ? '?' : ''}` })); void e.offsetWidth; e.className = 'on'; }

  /* ---------- practice rounds ---------- */
  let walkTimer = null, simClock = 0;
  function startSim() { used('practice'); gps.stop(); S.ask = null; S.call = null; S.simScores = {}; S.simCalls = []; S.sim = [...teeSpot(hole())]; track.start(S.pack, true); if (!hole().unset) track.tee(); S.auto.choose(S.n); if (!hole().unset) say('Drag the blue dot to your ball, or tap Walk the hole.', 5000); render(); }
  function stopWalk() { cancelAnimationFrame(walkTimer); walkTimer = null; $('walk').textContent = 'Walk the hole'; }
  function moveSim(p) { S.sim = p; simClock += 1000; track.moved(p, simClock); if (S.auto.n !== S.n) S.auto.choose(S.n); render(); }
  function walk() {
    if (walkTimer) { stopWalk(); return; }
    $('walk').textContent = 'Pause'; say('');
    let last = performance.now(), s = locateOnLine(S.sim, hole().line).along; if (s > hole().length - 3) { s = 0; S.sim = [...teeSpot(hole())]; track.tee(); }
    const step = (t) => {
      if (!S.sim) return; const dt = Math.min(.1, (t - last) / 1000); last = t; s += dt * 18; S.sim = pointAlong(hole().line, s); simClock += dt * 1000; track.moved(S.sim, simClock); render();
      if (s >= hole().length) { stopWalk(); if (!S.simScores[S.n] && track.now()?.kind !== 'live') S.ask = S.n; /* the question would take Record shot away just as you get to the green */ render(); return; }
      walkTimer = requestAnimationFrame(step);
    };
    walkTimer = requestAnimationFrame(step);
  }

  /* ---------- wind ---------- */
  function wind(c = S.course) {
    if (hand && Date.now() - hand.at < HAND_LASTS) return { ...hand, gust: 0, by: 'hand' };
    const f = weather.for(c), w = windAt(f, Date.now() / 1000); return w && { ...w, by: 'forecast', at: f.at };
  }
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };
  /** Behind the ball needs somewhere to aim on a long hole: up the line of play, as far as your longest club, 225 yards at most.
      Not in tournament mode, where an app may not suggest a line. */
  function layup(p) {
    const step = !S.target && !opt.tour && S.plan?.steps[0]; if (step) return step.green ? null : step.to;
    const h = hole(), c = h.green.center; if (S.target || opt.tour || !is3d() || opt.view !== 'behind' || yards(dist(p, c)) <= 245) return null;
    const want = Math.min(225, clubs[0]?.yards || 225) * .9144; let s = locateOnLine(p, h.line).along; while (s < h.length && dist(pointAlong(h.line, s), p) < want) s += 2; return pointAlong(h.line, s);
  }
  /** The shot being measured: to your target if you've set one, or the pin, or the middle of the green. */
  const shot = () => { const p = standing().p; return { from: p, to: S.target || layup(p) || pins[pinKey()] || hole().green.center }; };
  const sideOf = (w) => Math.abs(w.push) < 3 ? '' : w.push > 0 ? 'pushes right' : 'pushes left';
  function paintWindChip(w, flat) {
    const off = !opt.wind || opt.tour || S.tab !== 'hole' || flying(); $('wind').hidden = off; if (off) return;
    text('windMph', w ? `${Math.round(w.speed)} mph` : 'Set wind'); text('windNote', !w ? '' : w.by === 'hand' ? 'Set by you' : w.gust >= w.speed + 3 ? `Gusts ${Math.round(w.gust)}` : '');
    const old = w && w.by === 'forecast' && Date.now() - w.at > 3 * 3600e3; $('wind').classList.toggle('old', !!old); if (old) text('windNote', `Saved ${ago(w.at)}`);
    const svg = $('wind').querySelector('svg'); svg.style.display = w && Math.round(w.speed) ? '' : 'none';
    if (w) svg.style.transform = `rotate(${w.from + 180 - heading(flat)}deg)`; // matches the picture as drawn
  }
  const heading = (flat) => (flat ? bearing([0, 0], map.v.up) : opt.view === 'tabletop' ? (three.orbit?.az || 0) * 180 / Math.PI : bearing(shot().from, shot().to) + three.look.yaw * 180 / Math.PI);
  function paintWindBox() {
    if (!S.pack) return; const w = wind(), s = shot(), e = windOnShot(s.from, s.to, w), manual = w?.by === 'hand', up = bearing(s.from, s.to);
    const feel = !w || Math.round(w.speed) === 0 ? '' : [Math.abs(e.head) < 1.5 ? '' : e.head > 0 ? 'into you' : 'behind you', sideOf(e).replace('pushes', 'pushing')].filter(Boolean).join(', ');
    text('windNow', !w ? 'No wind saved for right now.' : Math.round(w.speed) === 0 ? 'Calm.' : `${Math.round(w.speed)} mph from the ${compassName(w.from)}${w.gust >= w.speed + 3 ? `, gusts ${Math.round(w.gust)}` : ''}. On this shot it’s ${feel || 'barely a factor'}.`);
    const st = { busy: 'Getting the forecast…', failed: 'Couldn’t get a new one just now. ' }[weather.state] || '';
    text('windAge', manual ? `You set this ${ago(hand.at)}. It goes back to the forecast after 4 hours.` : weather.state === 'busy' ? st : st + (weather.for(S.course) ? `Forecast saved ${ago(weather.for(S.course).at)}.` : S.course && !forecasts(S.course) ? 'The forecast only covers the US. Set the wind by hand here.' : 'Nothing saved yet. Open the app while you have signal, or set it by hand.'));
    $('windAuto').setAttribute('aria-pressed', !manual); $('windHand').setAttribute('aria-pressed', manual); $('hand').hidden = !manual; $('windGet').hidden = manual || (!!S.course && !forecasts(S.course));
    if (!manual) return; text('mph', `${hand.speed} mph`);
    const now = Math.round((((hand.from + 180 - up) % 360) + 360) % 360 / 45) % 8; for (const b of $('dial').children) if (b.dataset.k) b.setAttribute('aria-pressed', +b.dataset.k === now);
  }
  function setHand(h) { hand = h && { ...h, at: Date.now() }; store.set('hand', hand); render(); paintWindBox(); }
  const BLOWS = ['straight at the flag', 'away and right', 'to the right', 'toward you and right', 'straight at you', 'toward you and left', 'to the left', 'away and left'];
  for (const k of [7, 0, 1, 6, null, 2, 5, 4, 3]) {
    const b = document.createElement(k === null ? 'span' : 'button');
    if (k === null) b.textContent = 'You'; else { b.dataset.k = String(k); b.setAttribute('aria-label', 'Blowing ' + BLOWS[k]); b.innerHTML = `<svg viewBox="0 0 24 24" style="transform:rotate(${k * 45}deg)"><path d="M12 21V4M5 11l7-7 7 7"/></svg>`; b.onclick = () => { const s = shot(); setHand({ ...hand, from: (bearing(s.from, s.to) + k * 45 + 180) % 360 }); }; }
    $('dial').append(b);
  }
  $('wind').onclick = () => { weather.refresh(windy()); paintWindBox(); $('windBox').showModal(); };
  $('windAuto').onclick = () => setHand(null);
  $('windHand').onclick = () => { const w = wind(), s = shot(); setHand({ speed: w ? Math.round(w.speed) : 5, from: w ? w.from : bearing(s.from, s.to) }); };
  $('slower').onclick = () => setHand({ ...hand, speed: Math.max(0, hand.speed - 1) }); $('faster').onclick = () => setHand({ ...hand, speed: Math.min(50, hand.speed + 1) });
  $('windGet').onclick = () => weather.refresh(windy(), true); $('windClose').onclick = () => $('windBox').close();

  /* ---------- drawing ---------- */
  let queued = false;
  function render() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; paint(); }); } }
  const flying = () => !!three.anim?.fly;

  /** Shown only when there's something to say: a good fix shows nothing. */
  function gpsText() {
    if (S.sim) return ['', 'good'];
    if (gps.state === 'denied') return ['Location is off', 'bad'];
    if (gps.state === 'none') return ['No GPS here', 'bad'];
    if (!gps.fix) return ['Finding GPS', 'weak'];
    if (gps.age > 15) return [`GPS lost ${Math.round(gps.age)} s`, 'bad'];
    if (S.me && S.away >= ON_COURSE) { return [`${farText()} away`, 'weak']; }
    const a = yards(gps.fix.acc); return [`GPS within ${a} yards`, gps.fix.acc <= 12 ? 'good' : gps.fix.acc <= 20 ? 'weak' : 'bad'];
  }
  function notice() {
    if (S.sim) return null;
    if (gps.state === 'denied') return 'Location is blocked for this app. Allow it in the browser’s site settings, then open the course again.';
    if (gps.state === 'none') return 'This device has no GPS the browser can use.';
    if (!gps.fix && Date.now() - gps.began > 15000) return 'Still finding GPS. It needs a clear view of the sky, and the first fix with no internet can take 2 to 4 minutes. Yardages below are from ' + picker.name + '.';
    return null;
  }

  /** Works out the shot in front of you once, for every part of the screen that shows some of it. */
  function reckon() {
    const h = hole(), at = standing(), p = at.p, d = greenDistances(p, h.green), lie = lying(at); S.plan = planner.paint(lie); const pin = pins[pinKey()] || null, slopeOk = opt.plays && !opt.tour && S.pack.hills, w = opt.wind && !opt.tour ? wind() : null;
    const aim = layup(p), goal = S.target || aim || pin || h.green.center, aimed = !!(S.target || aim), goalD = dist(p, goal), n = yards(goalD), rest = pin || h.green.center;
    const show = !d.onGreen || !!S.target, hill = slopeOk && show ? yards(playsLike(goalD, S.pack.elevation.heightAt(p), aimed || !h.green.grid ? S.pack.elevation.heightAt(goal) : h.green.grid.heightAt(goal)).climb) : null;
    const e = w && show ? windOnShot(p, goal, w) : null, blow = e ? yards(e.adjust) : null, total = n + (hill || 0) + (blow || 0), hazards = S.tab === 'hole' ? hazardDistances(p, h, S.hazards) : [], way = (m) => Math.round((yards(m) * total) / (n || 1));
    // What has to be flown over on the way, and how far back the green goes, on the same count as the yards the shot plays.
    const over = hazards.filter((q) => q.where === 'across' && !q.inside && q.carry < goalD - 3).map((q) => ({ kind: q.kind, yards: way(q.carry) })), step = !S.target && S.plan?.steps[0]?.club, T = opt.clubs && !opt.tour && show ? (step ? { club: step } : tip(clubs, total, { over, back: S.target || aim || d.back === null ? 0 : way(d.back) })) : null, pick = T?.club || null;
    return { h, at, p, d, pin, slopeOk, w, aim, goal, aimed, goalD, n, rest, show, hill, e, blow, total, pick, tip: T, hazards, left: yards(dist(goal, rest)), plays: hill === null && blow === null ? null : total, what: S.target ? 'Target' : aim ? 'Aim' : pin ? 'Pin' : '' };
  }
  function paint() {
    if (!S.pack || setup.draft) return; if (recorder.on && hole().unset) recorder.shut(); $('play').classList.toggle('rec', recorder.on); if (paintPick()) return;
    const X: any = (S.now = reckon()), { h, at, p, d, pin, slopeOk, w, aim, goal, goalD, n } = X, onGreenTab = S.tab === 'green';
    $('play').classList.toggle('green', onGreenTab); text('holeNo', h.n); text('holeInfo', `Par ${h.par}${h.parGuess === h.par ? '?' : ''}\n${h.from ? `${h.from.about ? '~' : ''}${h.from.yards}` : `${h.straight ? '~' : ''}${Object.values(h.yards)[0]}`} yd`);
    const msg = S.tab === 'hole' ? notice() : null, [gt, gc] = msg ? ['', 'good'] : gpsText(); text('gps', gt); $('gps').className = gc; $('simbar').hidden = !S.sim || onGreenTab;

    text('front', d.front === null ? '–' : yards(d.front)); text('back', d.back === null ? '–' : yards(d.back)); text('center', yards(d.center)); text('midLabel', h.green.about ? 'Middle only' : at.ball ? 'Middle, from your ball' : at.live ? 'Middle' : h.from ? `${h.from.about ? 'About' : 'Middle'}, ${picker.on} tee` : S.pack.open ? 'Middle, from the tee' : 'Middle, back tee'); $('play').classList.toggle('midonly', !!h.green.about && !d.onGreen);
    $('play').classList.toggle('ongreen', !!d.onGreen && !X.what);
    text('plays', shotLine(X.what, n, X.plays) || (d.onGreen ? 'On the green' : ''));
    // One line under the yardages. A plan is the line when there is one, and otherwise it's what the shot plays like, and to where.
    const club = S.tab === 'hole' && !opt.tour && !d.onGreen ? clubs.find((c) => c.name === S.club) || X.pick : null, planned = !$('planRow').hidden && !S.target && !S.club; if (!planned) $('planRow').hidden = true; $('club').hidden = !club; if (club) text('club', club.name);
    $('line').hidden = planned || onGreenTab;

    const list = X.hazards, onHole = at.live && locateOnLine(p, h.line).dist < 120, V = opt.view, shots = track.trail();
    const flat = !is3d() || !three.draw({ view: V, pack: S.pack, hole: h, me: p, live: at.live, ball: at.ball, shots, sim: !!S.sim, steady: !S.sim, onHole: onHole || !at.live, goal, aimed: X.aimed, pin, hazards: list, wind: w, tour: opt.tour, ring: ringSize(goalD), call: S.call, left: X.left, tag: X.aimed ? `${n}${X.plays === null ? '' : `<small>plays ${X.plays}</small>`}` : '', dark: opt.dark });
    if (is3d() && flat && !three.slowNote) { three.slowNote = setTimeout(() => { three.slowNote = null; if (is3d() && three.building) say('Building the 3D hole', 0); }, 700); }
    $('three').classList.toggle('away', flat); $('map').hidden = S.tab !== 'hole' || !flat; $('greenMap').hidden = !onGreenTab; X.flat = flat;
    $('viewBtn').hidden = onGreenTab; text('tabGreen', onGreenTab ? 'Hole' : 'Green');
    $('auto').hidden = !(S.manual && at.live && !S.sim && S.tab === 'hole'); $('prev').hidden = $('next').hidden = (at.live && !S.sim) || flying() || !!walkTimer;
    const nb = $('notice'); if ((msg || '') !== nb.dataset.m) { nb.dataset.m = msg || ''; nb.replaceChildren(msg || ''); if (msg) nb.append(btn('Practice here instead', () => startSim(), 'bb-btn')); } nb.hidden = !msg;

    if (S.tab === 'hole' && flat) map.draw({ shots, ball: at.ball, club: club && !recorder.on && { name: club.name, at: landing(p, goal, club, w, slopeOk) }, strip: false, plain: opt.tour, hole: h, me: p, live: at.live, onHole, acc: at.live && gps.fix ? gps.fix.acc : 0, hazards: recorder.on ? [] : list, target: S.target || aim, pin, dark: opt.dark, sim: !!S.sim });
    $('greenInfo').hidden = !onGreenTab || opt.tour; if (onGreenTab) paintGreen(h, p, pin);
    paintTeeBtn(at); paintWindChip(w, flat); paintZoom(); paintAct(at); paintNav(); paintAsk(); track.paint(S.tab === 'hole' && !asked() && !three.anim && !msg && !recorder.on); { const to = $($('shotRow').hidden ? 'playNav' : 'backTo'), b = $('auto'); if (b.parentElement !== to) to.append(b); if (!b.hidden && $('shotRow').hidden) $('scoreBtn').classList.remove('bb-btn-primary'); } if (recorder.on) recorder.paint(); $('putt').hidden = !onGreenTab; if ($('shotBox').open) paintShot();
  }
  /** Off the course it says whose yardages these are. On it you've picked them before the round, and they're in the menu. */
  function paintTeeBtn(at) {
    const c = picker.on, on = !S.pack.open && S.tab === 'hole' && !at.live, b = $('teeBtn'); b.hidden = !on; if (!on) return;
    const sig = c || '-'; if (b.dataset.c !== sig) { b.dataset.c = sig; b.replaceChildren(el('b', { textContent: 'Tees' }), el('small', {}, ...(c ? [picker.dot(), c] : ['back']))); }
  }
  $('teeBtn').onclick = () => picker.open(); $('menuTees').onclick = () => { $('menu').close(); picker.open(); };
  function paintNav() {
    const mine = scores(), pars = S.pack.holes.map((h) => h.par), m = match(mine, pars), v = mine[S.n]; $('chip').hidden = !m.played;
    if (m.played) { const o = Object.entries(mine).reduce((t, [k, s]) => t + s - pars[+k - 1], 0); text('chipOver', over(o)); text('chipBogey', (group() && friends.brief(group())) || (m.up > 0 ? `${m.up} up on Bogey` : m.up < 0 ? `Bogey ${-m.up} up` : 'Level with Bogey')); }
    text('scoreA', v ? `Score ${v}` : 'Score'); text('scoreB', `hole ${S.n}`);
  }

  /* ---------- everything about one shot, one tap away ---------- */
  function paintShot() {
    const X = S.now, signed = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0'), box = $('parts'), row = (k, v, cls = '', dd = '') => el('div', { className: cls }, el('dt', { textContent: k }), typeof v === 'string' || typeof v === 'number' ? el('dd', { textContent: v, className: dd }) : v);
    text('shotSum', X.d.onGreen && !S.target ? 'You’re on the green.' : `${X.what === 'Target' ? 'To your target' : X.what === 'Aim' ? 'To the spot you’re aiming at' : X.pin ? 'To the pin' : 'To the middle of the green'}${X.at.live ? '' : `, from ${picker.name}`}`);
    const side = X.e ? sideOf(X.e) : '', rows = X.show ? [row('Distance', `${X.n}`), X.hill !== null && row(X.hill > 0 ? 'Uphill' : X.hill < 0 ? 'Downhill' : 'Level ground', signed(X.hill)), X.e && row(X.blow > 0 ? 'Into the wind' : X.blow < 0 ? 'Downwind' : 'Wind', signed(X.blow)), X.plays !== null && row('Plays', X.plays, 'sum'), side && row('Wind', side, '', 'note'), X.aimed && row('Left after this', X.left)].filter(Boolean) : [];
    if (opt.tour) rows.push(row('Tournament mode', 'Hill, wind and club picks are off', '', 'note'));
    box.replaceChildren(...rows);
    const pick = $('clubPick'), sig = [opt.tour, S.club, X.pick?.name, clubs.map((c) => c.name + c.yards)].join(); if (pick.dataset.s !== sig) {
      pick.dataset.s = sig; const s = el('div', { id: 'clubStrip' }); if (!opt.tour) { if (!clubs.length) s.append(btn('Add your clubs', () => { $('shotBox').close(); openClubs(); })); for (const c of clubs) { const b = btn(c.name, () => { S.club = S.club === c.name ? null : c.name; used('club_pick'); render(); }); b.append(el('small', { textContent: `${c.from === 'about' ? '~' : ''}${c.yards}` })); b.setAttribute('aria-pressed', c.name === (S.club || X.pick?.name)); s.append(b); } }
      pick.replaceChildren(...(opt.tour ? [] : [el('h3', { textContent: 'Club' }), s])); const on = s.querySelector('[aria-pressed=true]'); if (on) s.scrollLeft = on.offsetLeft - s.clientWidth / 2 + on.offsetWidth / 2;
    }
    { const o = X.tip?.over, w = { water: 'water', stream: 'creek', bunker: 'bunker' }, real = clubs.some((c) => c.from === 'real'), t = !S.target && S.plan?.steps[0]?.club, near = t && tip(clubs, X.total)?.club, why = opt.tour ? '' : [planner.few(), near && near.name !== t.name && S.plan.steps[0].green && `The game plan takes the ${t.name} over the ${near.name}, because ${t.yards > near.yards ? 'short' : 'long'} is the worse miss here.`, o && (o.no ? `It takes ${o.yards} in the air to clear the ${w[o.kind]}, and none of your clubs does that and stays on the green. Think about stopping short.` : `It takes ${o.yards} in the air to clear the ${w[o.kind]}. Your ${o.first} would land short of that, so it’s one more club.`), real && `These are the yards you really hit, roll included.${clubs.some((c) => c.from === 'about') ? ' ~ is a number you typed, moved to match them.' : clubs.some((c) => c.from === 'typed') ? ' A club with under 5 good shots still goes by what you typed.' : ''}`].filter(Boolean).join(' '); $('clubWhy').hidden = !why; text('clubWhy', why); }
    const near = X.hazards.filter((q) => q.reach < 300).slice(0, 8), names = { bunker: 'Bunker', water: 'Water', stream: 'Creek' }; $('hazards').replaceChildren(...(near.length ? near.map((q) => el('span', { className: q.kind }, `${names[q.kind]} ${q.where}`, el('b', { textContent: range(q, ' to ') }))) : ['No bunkers or water ahead in range.']));
  }
  $('shotBtn').onclick = () => { if (S.tab !== 'hole') return; $('shotBox').showModal(); $('clubPick').dataset.s = ''; paintShot(); }; $('shotClose').onclick = () => $('shotBox').close();
  { let x0 = null; const e = $('shotBtn'); e.addEventListener('pointerdown', (q) => { x0 = [q.clientX, q.clientY]; }); e.addEventListener('pointerup', (q) => { if (!x0) return; const dx = q.clientX - x0[0], dy = q.clientY - x0[1]; x0 = null; if (Math.abs(dx) > 55 && Math.abs(dx) > 1.8 * Math.abs(dy)) { go(dx < 0 ? 1 : -1); const stop = (c) => { c.stopPropagation(); c.preventDefault(); }; e.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => e.removeEventListener('click', stop, { capture: true }), 60); } }); } // swipe the numbers to change hole
  addEventListener('keydown', (e) => { if (!S.pack || setup.draft || document.querySelector('dialog[open]') || (e.target as Element).matches('input,select')) return; if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowRight') go(1); else if (e.key === '+' || e.key === '=') zoomBy(1.8); else if (e.key === '-') zoomBy(1 / 1.8); });

  const view = () => (S.tab === 'hole' ? map.v : green.v);
  function paintZoom() {
    $('unaim').hidden = !(S.target && S.tab === 'hole'); const in3d = is3d() && !$('three').classList.contains('away'); $('whole').hidden = in3d ? !three.zoomed || flying() : !view().user;
  }
  /** Zoom in on the target when there is one, otherwise on the middle of what's showing. */
  function zoomBy(f) {
    if (is3d() && !$('three').classList.contains('away')) { three.zoomBy(f); return; }
    const v = view(); if (f > 1 && S.tab === 'hole' && S.target) { v.look(S.target, Math.min(v.maxK, v.k * f)); } else v.zoomAt(f, v.w / 2, v.h / 2);
    render();
  }
  $('whole').onclick = () => { if (is3d()) three.reset(); view().reset(); map.force = true; render(); }; $('unaim').onclick = () => { S.target = null; render(); };

  function defaultBall(h) { const l = h.line, a = l[l.length - 2], c = h.green.center, m = dist(a, c), g = greenDistances(a, h.green), back = h.green.about ? 6 : (m - g.front) * .7; return [c[0] + ((a[0] - c[0]) / m) * back, c[1] + ((a[1] - c[1]) / m) * back]; }
  const compass = 14;
  function paintGreen(h, p, pinSet) {
    const pin = pinSet || h.green.center, ball = S.ball[h.n] || defaultBall(h), flat = !h.green.grid; $('legend').hidden = flat;
    const f = S.pack.flight, fmt = (s) => new Date(s + 'T12:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' }), a = f.start && fmt(f.start), b = f.start && fmt(f.end), age = f.start ? Math.round((Date.now() - +new Date(f.end)) / 31557600000) : 0;
    $('flight').classList.toggle('old', age >= 8); text('flight', h.green.about ? 'The map has no outline for this green, so the circle is only a stand-in. The middle is where the map’s line for this hole ends.' : flat ? 'There’s no good height survey of this green, so it has no slopes. Trust your eyes.' : !f.start ? 'The survey doesn’t say when it was flown. Trust your eyes first.' : `Scanned ${a === b ? a : `${a.replace(/ \d+$/, '')} to ${b}`}${age >= 8 ? `, ${age} years old. Trust your eyes first.` : ''}`);
    green.draw({ top: opt.tour ? 20 : $('greenInfo').offsetHeight + 22, hole: h, id: S.pack.id, pin, ball, me: p, meNear: standing().live && distToPolygon(p, h.green.poly) < 12, dark: opt.dark, hideSlope: opt.tour || flat, bunkers: S.pack.features.bunkers });
    const q = flat ? { length: dist(ball, pin), climb: 0, cross: 0 } : puttLine(h.green.grid, ball, pin), ft = q.length / .3048, inch = q.climb / .0254, side = Math.abs(q.cross) < .3 ? 'Level' : `${Math.abs(q.cross).toFixed(1)}%`;
    const box = $('putt'), row = opt.tour ? [[`${Math.round(ft)} ft`, 'Ball to pin'], ['–', 'Slope hidden'], ['–', 'Tournament mode']] : flat ? [[`${Math.round(ft)} ft`, 'Ball to pin'], ['–', 'No slope here']] : [[`${Math.round(ft)} ft`, 'Ball to pin'], [Math.abs(inch) < .5 ? 'Level' : `${Math.abs(inch).toFixed(0)} in`, Math.abs(inch) < .5 ? 'Up or down' : inch > 0 ? 'Uphill' : 'Downhill'], [side, Math.abs(q.cross) < .3 ? 'Side to side' : `Falls to the ${q.cross > 0 ? 'right' : 'left'}`]];
    box.textContent = ''; for (const [a, b] of row) { const e = document.createElement('div'), x = document.createElement('b'), y = document.createElement('small'); x.textContent = a; y.textContent = b; e.append(x, y); box.append(e); }

  }

  /* ---------- touch ---------- */
  const near = (a, b, r) => Math.hypot(a[0] - b[0], a[1] - b[1]) < r;
  const go = (k) => { setHole(k > 0 ? after(S.n) : before(S.n), true); render(); };
  pointers($('map'), map.v, {
    view: render,
    down(p) { if (S.target && near(p, map.v.to(S.target), 34)) { map.dragging = true; return grab('target', p, map.v.to(S.target)); } if (S.sim && near(p, map.v.to(S.sim), 36)) { stopWalk(); map.dragging = true; return grab('me', p, map.v.to(S.sim)); } return null; },
    drag(w, p) { const q = map.v.from(p[0], p[1]); if (w === 'me') moveSim(q); else aimAt(q); },
    drop() { map.dragging = false; map.force = true; render(); },
    tap(p) { aimAt(map.v.from(p[0], p[1])); },
    swipe: go,
  });
  pointers($('greenMap'), green.v, {
    view: render,
    down(p) { const h = hole(), pin = green.v.to(pins[pinKey()] || h.green.center), ball = green.v.to(S.ball[h.n] || defaultBall(h)); const dp = Math.min(Math.hypot(p[0] - pin[0], p[1] - pin[1]), Math.hypot(p[0] - pin[0] - 12, p[1] - pin[1] + 30)), db = Math.hypot(p[0] - ball[0], p[1] - ball[1]); return Math.min(dp, db) > 40 ? null : dp <= db ? grab('pin', p, pin) : grab('ball', p, ball); },
    drag(w, p) { const h = hole(), q = green.v.from(p[0], p[1]); if (!pointInPolygon(q, h.green.poly)) return; if (w === 'pin') pins[pinKey()] = q; else S.ball[h.n] = q; render(); },
    drop(h, tapped?) { store.set('pins', pins); if (tapped === false) { if (h.what === 'pin') used('pins'); else readGreen(); } },
    tap() {}, swipe: go,
  });

  /* ---------- views ---------- */
  const VIEWS = {
    tabletop: ['Tabletop', 'The hole as a 3D model. Turn it, pinch in, tap to place a shot.', '<path d="M4 17l14-9 14 9-14 9zM4 17v5l14 9 14-9v-5M18 16V5l7 3-7 3"/>', 'Drag to turn it. Tap to place a shot.'],
    behind: ['Behind the ball', 'The view from a golf game. Drag to aim, then call your shot.', '<path d="M3 31C9 20 14 15 18 12c4 3 9 8 15 19zM18 12V3l7 3-7 3"/><circle cx="18" cy="27" r="2.5"/>', 'Drag to aim. Up is farther.'],
    book: ['Yardage book', 'Flat, big and easiest to read in the sun. Lightest on the battery.', '<path d="M7 4h22v28H7zM12 27c0-9 3-9 3-14M23 27c0-9-1-9-1-14M18 15V8l5 2-5 2"/>', 'Tap to place a shot. Pinch to zoom.'],
  };
  let sayTimer; function say(t, ms = 3800) { const e = $('say'); clearTimeout(sayTimer); e.textContent = t; e.hidden = !t; if (t && ms) sayTimer = setTimeout(() => { e.hidden = true; }, ms); }
  function pickView(v) { const moved = v !== opt.view || S.flat; opt.view = v; store.set('opt', opt); S.flat = false; three.stop(); three.reset(); three.dpr = Math.min(2, devicePixelRatio || 1); map.force = true; if (moved) { say(VIEWS[v][3]); used('view_change'); } render(); }
  $('viewBtn').onclick = () => {
    const now = S.flat ? 'book' : opt.view; $('fly').hidden = $('over').hidden = now === 'book' || S.now?.flat; $('over').hidden ||= now !== 'tabletop';
    $('views').replaceChildren(...Object.entries(VIEWS).map(([k, [name, line, icon]]) => { const b = document.createElement('button'); b.setAttribute('aria-pressed', String(k === now)); b.innerHTML = `<svg viewBox="0 0 36 36">${icon}</svg><span>${name}<small>${line}</small></span>`; b.onclick = () => { $('viewBox').close(); pickView(k); }; return b; })); $('viewBox').showModal();
  };
  $('viewClose').onclick = () => $('viewBox').close();
  $('fly').onclick = () => { $('viewBox').close(); say('Tap the hole to stop', 2500); used('flyover'); three.fly(); render(); }; $('over').onclick = () => { $('viewBox').close(); used('view_change'); three.overhead(); };

  /* ---------- scores ---------- */
  const landing = (p, goal, c, w, hilly) => { const d = dist(p, goal) || 1, u = [(goal[0] - p[0]) / d, (goal[1] - p[1]) / d], r = reach(p, u, c.yards, (q) => S.pack.elevation.heightAt(q), w, hilly); return [p[0] + u[0] * r, p[1] + u[1] * r]; };
  /** Today's scores. A practice round keeps its own and never touches the real ones. */
  const scores = () => (S.sim ? S.simScores : current(rounds, S.pack.id, today())?.scores || {});
  async function saveScore(n, v, who) {
    const h = S.pack.holes[n - 1], g = group(), other = g && who && who !== g.me, before = other ? scoresOf(g, who)[n] : scores()[n]; let r = null;
    if (other) friends.score(g, who, n, v); else if (S.sim) { if (v) S.simScores[n] = v; else delete S.simScores[n]; } else {
      const pars = g?.pars?.v || fixes[S.pack.id]; r = current(rounds, S.pack.id, today()); if (!r) rounds.push(r = { id: newId(), course: S.pack.id, day: today(), at: Date.now(), scores: {}, ...(teeOk(tees[S.pack.id]) && { tee: tees[S.pack.id] }), ...(pars && { pars }), ...setup.bits(S.pack.id, S.pack.holes.length) }); track.joined(r);
      if (v) r.scores[n] = v; else delete r.scores[n]; r.edited = Date.now(); const none = !Object.keys(r.scores).length; if (none) { rounds = rounds.filter((q) => q !== r); if (r.synced) account.dropped(r.id); } keepRounds(); account.soon();
      if (g) { if (none) delete g.round; else g.round = r.id; friends.score(g, g.me, n, v); }
    }
    if (r && v && !before) { const played = Object.keys(r.scores).length, holes = S.pack.holes.length; if (played === 1) count('round_started', { holes }); if (played === 9 || played === 18) count('holes_scored', { holes, played }); }
    if (S.ask === n && (!g || !nextUp(g, n))) S.ask = null; render(); if (!v || v === before) return; used('score_entry');
    if (other && before) return say(`${friends.who(g, who)}: ${v} on ${n}`); if (g && nextUp(g, n)) return; // the rest of the group first
    const my = other ? scores()[n] : v, won = g ? friends.won(g, n) : ''; if (!my) return say(won || `${friends.who(g, who)}: ${v} on ${n}`);
    const w = versus(my, h.par), name = called(my, h.par), full = way().every((h) => scores()[h]), pack = S.pack;
    if (w >= 0) await cheer($('cheer'), { word: w ? `${name}!` : 'Bogey', line: S.sim ? 'Practice, so it isn’t kept' : won || (w ? `You beat Bogey on ${n}` : `Halved with Bogey on ${n}`), party: my < h.par }); else say(`Hole ${n}: ${my}. ${won ? `${won}.` : 'Bogey takes this one.'}`);
    if (S.pack !== pack) return; r ||= S.sim ? null : current(rounds, S.pack.id, today()); if (full && !S.sim && r && !r.done) return book.finish(r);
    if (n === S.n && n !== way().at(-1) && (S.sim || !standing().live)) { setHole(after(n), true); render(); } // GPS moves you on by itself when you're out there
  }
  let scoring = 1, scorer = null, allScores = false, parFor = 0;
  const stroke = (v, par, mine, tap) => { const b = btn(v, () => tap(v), 'stroke'); b.append(el('small', { textContent: called(v, par) })); b.setAttribute('aria-pressed', mine === v); return b; };
  function paintScores() {
    const g = group(), who = g && (friends.who(g, scorer) ? scorer : (nextUp(g, scoring)?.id || g.me)), h = S.pack.holes[scoring - 1], mine = g ? scoresOf(g, who) : scores(), holes = span(S.sim ? null : plan(), S.pack.holes.length, scores()), then = lastRound(rounds, S.pack.id, today(), holes), pars = S.pack.holes.map((q) => q.par), m = match(mine, pars), at = mine[h.n]; text('scoreTitle', `Hole ${h.n}, par ${h.par}${h.parGuess === h.par ? ', a guess' : ''}`); $('parFix').open &&= parFor === h.n; parFor = h.n; $('parPick').replaceChildren(...[3, 4, 5, 6].map((p) => { const b = btn(`Par ${p}`, () => fixPar(h.n, p)); b.setAttribute('aria-pressed', p === h.par); return b; }));
    scorer = who; const tap = (v) => { const off = mine[h.n] === v, rest = g && friends.asks(g, h.n).find((p) => p.id !== who); if (off) { saveScore(h.n, 0, who); paintScores(); } else if (rest) { saveScore(h.n, v, who); scorer = rest.id; allScores = false; paintScores(); } else { $('scoreBox').close(); saveScore(h.n, v, who); } }, few = [h.par - 1, h.par, h.par + 1, h.par + 2, h.par + 3], all = allScores || (at && !few.includes(at)), list = all ? Array.from({ length: 12 }, (_, i) => i + 1) : few;
    $('strokes').className = all ? 'all' : ''; $('strokes').replaceChildren(...list.map((v) => stroke(v, h.par, at, tap)), ...(all ? [] : [(() => { const b = btn('…', () => { allScores = true; paintScores(); }, 'stroke'); b.append(el('small', { textContent: 'Other' })); return b; })()]));
    $('scoreWho').hidden = !g; if (g) $('scoreWho').replaceChildren(...people(g, g.me).map((p) => { const v = scoresOf(g, p.id)[h.n], b = btn('', () => { scorer = p.id; allScores = false; paintScores(); }); b.append(el('span', { textContent: friends.who(g, p.id) }), el('b', { textContent: v || '–' })); b.setAttribute('aria-pressed', p.id === who); return b; }));
    $('scoreBox').classList.toggle('grouped', !!g); $('scoreFriends').hidden = !!S.sim; text('scoreFriends', g ? 'Friends and sharing' : 'Play with friends');
    if (g) {
      $('card').className = ''; $('card').replaceChildren(el('p', { className: 'lead', textContent: friends.says(g) }), friends.card(g, (n, id) => { scoring = n; scorer = id; allScores = false; paintScores(); $('scoreBox').scrollTop = 0; }, h.n)); text('scoreSum', ''); text('scoreNote', [at && 'Tap a score again to clear it.', friends.state(g)].filter(Boolean).join(' ')); return;
    }
    $('card').className = 'card'; $('card').replaceChildren(...S.pack.holes.slice(holes[0] - 1, holes[1]).map((q) => { const b = el('button', { onclick: () => { scoring = q.n; allScores = false; paintScores(); } }, el('small', { textContent: q.n }), scoreMark(mine[q.n], mark(mine[q.n], q.par))); b.setAttribute('aria-label', `Hole ${q.n}, par ${q.par}, ${mine[q.n] ? `you made ${mine[q.n]}` : 'no score'}`); b.setAttribute('aria-current', q.n === scoring); return b; }));
    const done = Object.keys(mine).map(Number), sum = done.reduce((t, n) => t + mine[n], 0), o = done.reduce((t, n) => t + mine[n] - pars[n - 1], 0), L = then && !S.sim ? versusLast(mine, then, pars.length) : null;
    text('scoreSum', done.length ? `${sum} through ${done.length}, ${over(o)}. ${tell(m)}.` : 'Par or better beats Bogey.');
    text('scoreNote', S.sim ? 'This is practice, so these scores go away when you leave.' : [L?.played && `${L.up === 0 ? 'Level with' : L.up > 0 ? `${L.up} up on` : `${-L.up} down to`} your last round here.`, at && 'Tap a score again to clear it.', account.me ? '' : 'Kept on this device only.'].filter(Boolean).join(' '));
  }
  /** Volunteers enter the pars, and some are wrong. The fix stays on this device and with your rounds here. */
  function fixPar(n, par) {
    S.pack.holes[n - 1].par = par; fixes[S.pack.id] = S.pack.holes.map((h) => h.par); store.set('pars', fixes); if (group()) friends.setPars(group(), fixes[S.pack.id]); const r = !S.sim && current(rounds, S.pack.id, today()); if (r) { r.pars = fixes[S.pack.id]; changed(r); } render(); paintScores();
  }
  function openScores(n) { scoring = n; scorer = null; allScores = false; paintScores(); $('scoreBox').showModal(); $('scoreBox').scrollTop = 0; friends.catchUp(true); }
  $('scoreFriends').onclick = $('menuFriends').onclick = () => { $('scoreBox').close(); $('menu').close(); friends.open(S.pack.id, true); };
  $('scoreBtn').onclick = () => openScores(asked() || S.n); $('chip').onclick = () => openScores(S.n); $('scoreClose').onclick = () => $('scoreBox').close();
  /** After you walk off a green, one tap saves the score for it. It takes the buttons' place, so it covers nothing. */
  function paintAsk() {
    const g = group(), p = g && S.ask ? nextUp(g, S.ask) : null; if (g && S.ask && !p) S.ask = null; // a friend's phone got there first
    const e = $('ask'), n = S.tab === 'hole' && !recorder.on ? asked() : null, key = n ? `${n}|${p?.id || ''}` : ''; e.hidden = !n; $('playNav').hidden = !!n; if (!n) { e.dataset.n = ''; return; } if (e.dataset.n === key) return; e.dataset.n = key; const par = S.pack.holes[n - 1].par;
    e.replaceChildren(el('div', { className: 'top' }, el('p', { textContent: `What did ${p && p.id !== g.me ? p.name : 'you'} make on ${n}?` }), btn('Skip', () => { if (p) skipped.add(`${g.id}|${n}|${p.id}`); if (!p || !nextUp(g, n)) S.ask = null; render(); })), el('div', { className: 'pick' }, ...[par - 1, par, par + 1, par + 2, par + 3].map((v) => stroke(v, par, 0, (x) => saveScore(n, x, p?.id))), (() => { const b = btn('…', () => openScores(n), 'stroke'); b.append(el('small', { textContent: 'Other' })); return b; })()));
  }
  const missText = (j) => { const a = yards(Math.abs(j.long)), b = yards(Math.abs(j.right)); return [a ? `${a} ${j.long > 0 ? 'long' : 'short'}` : '', b ? `${b} ${j.right > 0 ? 'right' : 'left'}` : ''].filter(Boolean).join(', ') || 'dead on'; };
  function callShot() { used('call_shot'); const { from, to } = shot(); S.call = { from: [...from], to: [...to], ring: ringSize(dist(from, to)), hole: S.n }; S.target = null; track.called(from); say(opt.shots ? 'Called. When you reach your ball, tap Record shot.' : 'Called.', 6000); render(); }
  /** You're at your ball. One tap measures the shot, and settles the call if you made one. */
  function judged(p, d?) {
    if (!S.call || S.sim) return; const j = judge(S.call, p); calls.push({ course: S.pack.id, hole: S.call.hole, at: Date.now(), d: Math.round(dist(S.call.from, S.call.to)), long: +j.long.toFixed(1), right: +j.right.toFixed(1), in: j.inRing }); calls = calls.slice(-500); store.set('calls', calls); S.call = null;
    say(`${d ? `${d} yards. ` : ''}${j.inRing ? 'In the ring' : 'Outside the ring'}: ${missText(j)}. ${calls.filter((c) => c.in).length} of ${calls.length} called shots in the ring.`, 7000);
  }
  function atBall() { const at = standing(); if (!at.live || (gps.fix && gps.fix.acc > 15)) return say('GPS isn’t steady enough to measure that yet. Give it a few seconds.'); judged(at.p); render(); }
  /** Simulated rounds only: a made-up swing, so you can see how calling a shot works. */
  function simHit() {
    if (three.anim) return; stopWalk(); const { from, to } = shot(), d = dist(from, to) || 1, u = [(to[0] - from[0]) / d, (to[1] - from[1]) / d], n = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15, long = n() * d * .055, right = n() * d * .06, land = [to[0] + u[0] * long + u[1] * right, to[1] + u[1] * long - u[0] * right];
    say(''); three.play({ shot: true, land, ms: 2400, end: () => {
      const j = judge({ from, to }, land), wet = S.pack.features.water.some((w) => pointInPolygon(land, w.poly)); S.simCalls.push(j.inRing && !wet); S.target = null; if (!wet) { moveSim(land); track.landed(from, land); }
      say(wet ? `In the water: ${missText(j)}. Hit another.` : `${j.inRing ? 'In the ring' : 'Outside the ring'}: ${missText(j)}.`, 6000); render();
    } });
  }
  /** Behind the ball, before you hit: call the shot. The shot row takes it from there. */
  let actSig = '';
  function paintAct(at) {
    const on = S.tab === 'hole' && opt.view === 'behind' && !S.flat && !opt.tour && !flying() && (S.sim || S.call || at.live) && (S.sim || track.now()?.kind !== 'live'), sig = [on, !!S.sim, !!S.call, !!three.anim, opt.shots].join(); if (sig === actSig) return; actSig = sig;
    $('act').replaceChildren(...(!on ? [] : S.sim ? [Object.assign(btn('Hit it', simHit, 'bb-btn'), { disabled: !!three.anim })] : S.call ? [...(opt.shots ? [] : [btn('Record shot', atBall, 'bb-btn')]), Object.assign(btn(opt.shots ? 'Cancel the call' : '✕', () => { S.call = null; say(''); render(); }, 'bb-btn x'), { ariaLabel: 'Cancel the call' })] : [btn('Call it', callShot, 'bb-btn')]));
  }
  function openClubs() {
    const saved = store.get('clubs', {}), got = Object.fromEntries(bagFor(hitting.list(), saved).filter((c) => c.from === 'real').map((c) => [c.name, c.yards])), any = Object.keys(got).length > 0; $('clubsReal').hidden = !any; text('clubsReal', opt.real ? 'The green numbers are what you really hit: where the ball stops, roll included, from at least 5 good shots. The app goes by those.' : 'The green numbers are what you really hit, roll included. You’ve set the app to go by what you typed.'); $('clubList').replaceChildren(...CLUBS.map((c) => { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'number'; i.inputMode = 'numeric'; i.min = '10'; i.max = '400'; i.value = saved[c] || ''; i.setAttribute('aria-label', `${c}, yards`); i.oninput = () => { used('my_clubs'); const v = Math.round(+i.value); if (v >= 10 && v <= 400) saved[c] = v; else delete saved[c]; store.set('clubs', saved); store.set('bagAt', Date.now()); account.soon(); rebag(); S.club = null; render(); }; const r = got[c]; l.append(el('span', {}, c, r && el('small', { textContent: `Really ${r}` })), i); return l; })); $('clubsBox').showModal();
  }
  $('clubsHit').onclick = () => { $('clubsBox').close(); hitting.open(); }; $('menuClubs').onclick = () => { $('menu').close(); openClubs(); }; $('clubsClose').onclick = () => { $('clubsBox').close(); repaint(); };

  /* ---------- controls ---------- */
  $('prev').onclick = () => go(-1); $('next').onclick = () => go(1);
  $('tabGreen').onclick = () => { S.tab = S.tab === 'green' ? 'hole' : 'green'; saw(S.tab); if (S.tab === 'green') readGreen(); map.force = true; render(); };
  /** The green's slopes, where there are any to see. */
  function readGreen() { if (!opt.tour && hole().green.grid) used('green_slope'); }
  $('auto').onclick = () => { S.manual = false; S.auto.n = null; if (S.me) autoHole(S.me, Date.now()); render(); };
  $('walk').onclick = walk;
  $('holeBtn').onclick = () => {
    const B = bests(rounds, S.pack.id, S.pack.holes.length), good = B.filter((v, i) => v !== null && v <= S.pack.holes[i].par).length, w = way();
    $('holeGrid').replaceChildren(...S.pack.holes.map((h) => { const b = btn(h.n, () => { $('holes').close(); setHole(h.n, true); render(); }), m = metal(B[h.n - 1], h.par); b.append(el('small', { textContent: h.unset ? 'No green' : `Par ${h.par}${h.parGuess === h.par ? '?' : ''}` })); if (m && m !== 'played') b.className = m; b.setAttribute('aria-current', h.n === S.n); if (!w.includes(h.n)) { b.classList.add('off'); b.title = 'Not in this round'; } return b; }));
    text('holesNote', B.some((v) => v !== null) ? `Your best here: gold is under par, silver is par, bronze is bogey. ${good} of ${B.length} at par or better.` : 'Holes turn gold, silver or bronze as you score them.'); $('holes').showModal();
  };
  $('holesClose').onclick = () => $('holes').close();
  $('menuBtn').onclick = () => { const r = !S.sim && current(rounds, S.pack.id, today()); text('menuTitle', S.pack.name); $('finish').hidden = !r; $('menuShots').hidden = !opt.shots; $('menuFriends').hidden = !!S.sim; $('menuSetup').hidden = !!S.sim; $('menuTees').hidden = !!S.pack.open; $('menuNumber').hidden = !S.pack.open || !!hole().unset; text('menuNumber', `Pick hole ${S.n}’s green again`); text('menuTees', picker.on ? `Tees: ${picker.on}` : 'Pick your tees'); text('menuFriends', group() ? 'Friends and sharing' : 'Play with friends'); text('leave', S.sim ? 'End practice' : 'Leave course'); text('menuClose', S.sim ? 'Keep practicing' : 'Keep playing'); $('menu').showModal(); };
  $('menuClose').onclick = () => $('menu').close(); $('leave').onclick = () => { $('menu').close(); store.set('last', null); home(); };
  $('menuSetup').onclick = () => { $('menu').close(); three.stop(); screen('setup'); setup.open(true); };
  $('menuShots').onclick = () => { $('menu').close(); track.open(); }; $('trackSpread').onclick = () => { $('trackBox').close(); spreads.open(S.pack.id, track.view); }; $('menuCard').onclick = () => { $('menu').close(); openScores(S.n); }; $('menuSettings').onclick = () => { $('menu').close(); openSettings(); };
  $('finish').onclick = () => { const r = current(rounds, S.pack.id, today()); $('menu').close(); store.set('last', null); home('roundsBox').then(() => book.finish(r)); };
  function openSettings() {
    $('setHome').checked = opt.home; $('setPlays').checked = opt.plays; $('setTour').checked = opt.tour; $('setWind').checked = opt.wind; $('setDark').checked = opt.dark; $('setAwake').checked = opt.awake; $('setClubs').checked = opt.clubs; $('setShots').checked = opt.shots; $('setAskClub').checked = opt.askClub; $('setReal').checked = opt.real; $('setPlan').checked = opt.plan;
    $('about').textContent = !S.pack ? '' : ['map', 'traced', 'player'].includes(S.pack.card.from) ? `${S.pack.card.from === 'traced' ? `${S.pack.name} was drawn by hand from USDA aerial photos${S.pack.hills ? ' and USGS terrain' : ''}, with some shapes from OpenStreetMap. Lengths are measured on the drawing, and par and stroke index are from ${S.pack.card.sources.join(' and ')}. ${S.pack.card.notes.join(' ')}` : S.pack.open ? `${S.pack.name} was built from open maps, which don’t number its holes here. The numbers are yours and stay on this phone.` : `${S.pack.name} was built from open maps, not from the club’s scorecard. Hole numbers and pars are what OpenStreetMap’s volunteers entered, and lengths are measured along the map’s lines, so check them against the card on the first tee.`} ${S.pack.hills ? `Greens and ground: ${forecasts(S.course) ? 'USGS 1 m heights' : S.pack.flight.source}, ${S.course.flight ? `flown ${S.course.flight}` : 'no flight date given'}` : `Ground, for the picture only: ${S.pack.flight.source}`}. ${S.pack.treeSurvey === 'canopy' ? 'Trees: Meta and World Resources Institute canopy height map, CC BY 4.0.' : `Trees: USGS laser survey from ${S.pack.treeSurvey || '2011'}.`} Tabletop raises heights 1.6 times.` : `${S.pack.name}: greens ${S.pack.flight.source}. The 3D ground is USGS laser data too; its trees are from a ${S.pack.treeSurvey || '2011'} survey, so some have grown or gone. Their shapes, the sky and ball flight are drawn for looks, and Tabletop raises heights 1.6 times. Par and stroke index from ${S.pack.card.sources.join(' and ')}. ${S.pack.card.notes.join(' ')}`; $('settings').showModal();
  }
  $('settingsClose').onclick = () => $('settings').close();
  for (const [id, k] of [['setHome', 'home'], ['setPlays', 'plays'], ['setWind', 'wind'], ['setTour', 'tour'], ['setDark', 'dark'], ['setAwake', 'awake'], ['setClubs', 'clubs'], ['setShots', 'shots'], ['setAskClub', 'askClub'], ['setReal', 'real'], ['setPlan', 'plan']]) $(id).onchange = (e) => setOpt(k, e.target.checked);
  function setOpt(k, on) { if (k === 'tour' && on) used('tournament_mode'); opt[k] = on; store.set('opt', opt); look(); if (k === 'real') rebag(); if (k === 'home') { arrange(); if (!$('home').hidden) paintTab(); } if (k === 'awake' && S.pack) stayAwake(); render(); }
  $('full').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); $('settings').close(); };
  if (!document.documentElement.requestFullscreen) $('full').hidden = true;
  function look() { document.documentElement.classList.toggle('dark', opt.dark); document.querySelector<HTMLMetaElement>('meta[name=theme-color]').content = '#0b1f17'; }

  let lock = null;
  async function stayAwake() {
    if (!opt.awake) return sleepOk();
    if (!navigator.wakeLock) { $('awakeNote').textContent = 'This browser can’t do it. Raise the screen timeout in the device settings.'; return; }
    try { lock ||= await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { /* low battery mode */ }
  }
  function sleepOk() { lock?.release(); lock = null; }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.pack) { stayAwake(); weather.refresh(windy()); render(); } });
  addEventListener('online', () => weather.refresh(windy())); addEventListener('resize', () => { if (!$('home').hidden) paintTab(); }); setInterval(() => { if (S.pack && document.visibilityState === 'visible') { weather.refresh(windy()); render(); } }, 5 * 60e3);
  new ResizeObserver(() => { map.force = true; render(); }).observe($('stage')); // the panel changes height between tabs

  /* ---------- legend, offline, start ---------- */
  $('legend').innerHTML = COLORS.map((c, i) => `<span style="background:${c};color:${i > 3 ? '#fff' : '#000'}">${bandLabels[i]}</span>`).join('');
  function fresh(reg) {
    for (const id of ['update', 'menuUpdate']) $(id).hidden = false; $('menuBtn').classList.add('new'); document.querySelector('[data-tab=tabPlay]').classList.add('dot');
    $('updateBtn').onclick = $('menuUpdate').onclick = () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload()); reg.waiting?.postMessage('go'); };
  }
  let shell = 'busy'; // whether the app itself is stored: busy, yes, no or never
  function paintOffline() {
    const e = $('offline'), n = saved.ready ? courses.filter((c) => saved.has(c.id)).length : 0; e.classList.toggle('ok', shell === 'yes' && n > 0);
    e.textContent = shell === 'never' || !saved.ready ? 'This browser can’t store the app for offline use.' : shell === 'busy' ? 'Saving the app to this device…' : shell === 'no' ? 'Couldn’t save the app yet. Check your connection and reload this page.' : n ? `Ready to play offline, with ${n === 1 ? '1 course' : `${n} courses`} saved` : '';
  }
  async function offline() {
    if (!('serviceWorker' in navigator)) { shell = 'never'; return paintOffline(); }
    if (process.env.NODE_ENV === 'development') { shell = 'no'; return paintOffline(); } // npm run dev changes files as you go, so nothing is stored there
    try {
      const had = !!navigator.serviceWorker.controller, reg = await navigator.serviceWorker.register('/sw.js');
      const follow = () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && had) fresh(reg); }); };
      reg.addEventListener('updatefound', follow); follow(); // it can have started before we got here
      if (reg.waiting && had) fresh(reg);
      await navigator.serviceWorker.ready; shell = 'yes';
    } catch { shell = navigator.serviceWorker.controller ? 'yes' : 'no'; }
    paintOffline();
  }
  addEventListener('appinstalled', () => { document.documentElement.classList.add('app'); installed(); guide.done(); });
  /** Once per device. An iPhone never says it installed, so there it's the first time it opens from the home screen. */
  function installed() { if (!store.get('installed')) { store.set('installed', 1); count('app_installed'); } }
  $('betaBtn').onclick = () => guide.invite(() => home('tabMe'));
  $('installBtn').onclick = () => { if (guide.p) guide.offer(() => home('tabMe')); else if (guide.prompt) guide.prompt.prompt(); else $('installNote').textContent = 'Best on your phone. Open beatbogey.com there.'; };
  arrange(); look(); document.fonts?.ready.then(() => { map.force = true; homeSig = ''; repaint(); render(); });
  const last = store.get('last', null), midRound = last && Date.now() - last.at < 6 * 3600e3;
  const sentTo = new URLSearchParams(location.search).get('open'); if (sentTo) history.replaceState(null, '', location.pathname);
  startCounting()?.then(() => guide.ready()); if (app) installed();
  const again = /[?&]front\b/.test(location.search) && !app; if (again) history.replaceState(null, '', location.pathname); // ?front shows the first screen to someone who already plays
  (async () => {
    const sent = /[?&]phone\b/.test(location.search) && guide.can; if (sent) { const id = /[?&]phone=([\w-]{20,40})/.exec(location.search)?.[1]; if (id && !store.get('started')) players.adopt({ id, from: today() }); } if (sent) history.replaceState(null, '', location.pathname); // from the guide, in another app's browser
    if (sent) { await load(); guide.offer(justPlay); } else if (!again && (midRound || store.get('started') || account.me)) { await load(); if (guide.due && !midRound && store.get('join') === null && crew.sent === null && !lately() && !account.invite && !account.reset) guide.invite(() => home()); else await home(); if (midRound) await open(last.id, false, last); } else { screen('start'); if (!app) count('landing_viewed'); if (!mineIds().size) lookAround(); await load(); if (rounds.length) $('guestNote').textContent = `Your ${rounds.length === 1 ? 'round is' : `${rounds.length} rounds are`} still on this device. Without an account, that’s the only copy.`; }
    friends.arrive(); if (mineIds().size) leave(); await account.start(); account.arrive(); if (!account.invite && !account.reset) crew.arrive(); openFrom(sentTo); push.check(); asks.send(); rate.send(); if (store.get('started') && account.on !== false) news.start();
  })();
  offline(); brought = bring(); players.hello();
}
