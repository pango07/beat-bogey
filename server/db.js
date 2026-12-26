import pg from 'pg';
/** Set by the database connected to the Vercel project. With none, accounts are simply off and the app works as before. */
const E = process.env;
/** Private test copies share the database but keep their own set of tables, so testing never touches real accounts or scores. */
export const testCopy = E.VERCEL_ENV === 'preview';
const url = ((testCopy && E.DATABASE_URL_UNPOOLED) || E.DATABASE_URL || E.POSTGRES_URL)?.replace('sslmode=require', 'sslmode=verify-full'); // always check it's really the database we're talking to
export const pool = url ? new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 5000, ...(testCopy && { options: '-c search_path=preview' }) }) : null;
export const q = async (text, args) => (await pool.query(text, args)).rows;

/** The app's own tables. Better Auth makes user, session, account, verification and rateLimit itself. */
export const TABLES = `
create table if not exists round (
  id text primary key,
  user_id text not null references "user"(id) on delete cascade,
  course text not null, day text not null, at bigint not null,
  scores jsonb not null, done boolean not null default false,
  edited bigint not null, gone boolean not null default false);
alter table round add column if not exists extra jsonb; -- { tee: { rating, slope }, pars: [corrected] }
create index if not exists round_user on round (user_id);
create index if not exists round_course on round (course) where not gone;
create table if not exists bag (
  user_id text primary key references "user"(id) on delete cascade,
  clubs jsonb not null, edited bigint not null);
create table if not exists invite (
  code text primary key, made_by text references "user"(id) on delete cascade,
  expires timestamptz not null, used_at timestamptz);`;
/** The app connects as the tables' owner, which this doesn't limit. Any other way into the database sees no rows. */
export const LOCK = ['user', 'session', 'account', 'verification', 'rateLimit', 'round', 'bag', 'invite'].map((t) => `alter table "${t}" enable row level security;`).join('\n');
