// Runs in the build of a private test copy only: the account tests against its own throwaway tables, which start empty again afterwards.
// A copy with a failing test doesn't get built. The live site's build skips this.
import { spawnSync } from 'node:child_process';
if (process.env.VERCEL_ENV === 'preview' && (process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL)) {
  const env = { ...process.env, TEST_DATABASE_URL: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL, VERCEL: '', OPEN_SIGNUP: '0', BETTER_AUTH_URL: 'http://localhost:4173' }, run = (...a) => spawnSync(process.execPath, a, { env: a[0] === 'server/migrate.ts' ? process.env : env, stdio: 'inherit' }).status;
  if (run('--test', 'test/accounts.test.ts') || run('server/migrate.ts')) process.exit(1);
}
