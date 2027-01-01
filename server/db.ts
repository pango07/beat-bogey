import pg from 'pg';
/** Set by the database connected to the Vercel project. With none, accounts are simply off and the app works as before. */
const E = process.env;
/** Private test copies share the database but keep their own set of tables, so testing never touches real accounts or scores. */
export const testCopy = E.VERCEL_ENV === 'preview';
const url = ((testCopy && E.DATABASE_URL_UNPOOLED) || E.DATABASE_URL || E.POSTGRES_URL)?.replace('sslmode=require', 'sslmode=verify-full'); // always check it's really the database we're talking to
export const pool = url ? new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 5000, ...(testCopy && { options: '-c search_path=preview' }) }) : null;
export const q = async (text: string, args?: unknown[]): Promise<any[]> => (await pool.query(text, args)).rows;

/** The app's own tables. Better Auth makes user, session, account, verification and rateLimit itself. */
export const TABLES = `
create table if not exists round (
  id text primary key,
  user_id text not null references "user"(id) on delete cascade,
  course text not null, day text not null, at bigint not null,
  scores jsonb not null, done boolean not null default false,
  edited bigint not null, gone boolean not null default false);
alter table round add column if not exists extra jsonb; -- { tee: { rating, slope }, pars: [corrected], nine, from, skip, hide, share, note }
create index if not exists round_user on round (user_id);
create index if not exists round_course on round (course) where not gone;
create table if not exists bag (
  user_id text primary key references "user"(id) on delete cascade,
  clubs jsonb not null, edited bigint not null);
create table if not exists invite (
  code text primary key, made_by text references "user"(id) on delete cascade,
  expires timestamptz not null, used_at timestamptz);
-- One browser that plays, not a person: a random number and nothing about who it is. See players.ts for the kinds.
create table if not exists player (
  id text primary key, kind text not null, day date not null, -- the day they started, where they are
  first timestamptz not null default now(), last timestamptz not null default now(), app boolean not null default false);
create index if not exists player_first on player (first);
create table if not exists player_day (
  player text not null references player(id) on delete cascade, day date not null,
  started int not null default 0, finished int not null default 0, primary key (player, day));
create index if not exists player_day_day on player_day (day);
create table if not exists looked (user_id text primary key references "user"(id) on delete cascade, at timestamptz not null);
-- Phones with notifications on. user_id is only there for the owner's own alerts.
create table if not exists push (
  endpoint text primary key, p256dh text not null, auth text not null, kinds text[] not null,
  user_id text references "user"(id) on delete cascade, home text not null, made timestamptz not null default now());
-- iPhones with the app's notifications on. user_id is only there when it's about someone's own friends, or for the owner's alerts. test: a copy that isn't from Apple's store or TestFlight.
create table if not exists phone (
  token text primary key, kinds text[] not null, user_id text references "user"(id) on delete cascade, test boolean not null default false, made timestamptz not null default now());
create index if not exists phone_user on phone (user_id);
-- Finished rounds friends were told about, so each is told once.
create table if not exists told (round text primary key references round(id) on delete cascade, user_id text not null references "user"(id) on delete cascade, at timestamptz not null default now());
-- What the owner sent to everyone, and which browsers showed it.
create table if not exists news (
  id text primary key, title text not null, body text not null, link text, at timestamptz not null default now(),
  phones int not null default 0, took int not null default 0, gone boolean not null default false);
alter table news add column if not exists screen text, add column if not exists app_only boolean not null default false; -- what a tap opens in the iPhone app, and whether only the app gets it
create table if not exists news_seen (
  news text not null references news(id) on delete cascade, player text not null references player(id) on delete cascade, primary key (news, player));
-- A round friends share, for a week. Names and scores as they typed them, and no accounts. See party.ts.
create table if not exists party (code text primary key, body jsonb not null, v int not null default 1, until timestamptz not null);
-- Who is whose friend, a line each way, and the code people give out to become one. See friends.ts.
create table if not exists friend (
  user_id text not null references "user"(id) on delete cascade, friend_id text not null references "user"(id) on delete cascade,
  since timestamptz not null default now(), primary key (user_id, friend_id));
create index if not exists friend_other on friend (friend_id);
create table if not exists friend_code (user_id text primary key references "user"(id) on delete cascade, code text not null unique);
-- The color and mark friends see by a player's name, like sky-star.
create table if not exists marker (user_id text primary key references "user"(id) on delete cascade, look text not null);
-- Courses people asked for, one line for each phone and course. The number is made for this and used for nothing else. See requests.ts.
create table if not exists wish (
  who text not null, course text not null, name text not null, city text not null, at timestamptz not null default now(), primary key (who, course));
create index if not exists wish_course on wish (course);
create table if not exists wish_off (course text primary key); -- typed ones the owner took off the list
-- Where to write once a course is in, for the phones that gave an address. It goes as soon as there's nothing left to tell. See courseMail.ts.
create table if not exists wish_mail (who text primary key, email text not null, stop text not null unique, at timestamptz not null default now());
-- Who was told about which course, scrambled, so nobody hears twice and no address has to stay for it.
create table if not exists wish_told (tag text primary key, at timestamptz not null default now());
-- What players think of the app, one line for each browser that answered. The number is made for this and used for nothing else. See ratings.ts.
create table if not exists rating (who text primary key, stars smallint not null, want text, at timestamptz not null default now());
create table if not exists secret (name text primary key, value text not null);
create table if not exists tries (who text primary key, n int not null, until timestamptz not null);`;
/** The app connects as the tables' owner, which this doesn't limit. Any other way into the database sees no rows. */
export const LOCK = ['user', 'session', 'account', 'verification', 'rateLimit', 'round', 'bag', 'invite', 'player', 'player_day', 'looked', 'push', 'phone', 'told', 'news', 'news_seen', 'party', 'friend', 'friend_code', 'marker', 'wish', 'wish_off', 'wish_mail', 'wish_told', 'rating', 'secret', 'tries'].map((t) => `alter table "${t}" enable row level security;`).join('\n');
