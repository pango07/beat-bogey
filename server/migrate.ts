// Runs in every build. Adds whatever tables are missing; never drops anything, except on a private test copy,
// where the test tables start empty each time.
export {}; // makes this a module, so it can wait for things
if (process.env.DATABASE_URL_UNPOOLED) process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED; // table changes go straight to the database
const { getMigrations } = await import('better-auth/db/migration'), { auth } = await import('./auth.ts'), { pool, TABLES, LOCK, testCopy } = await import('./db.ts');
if (!auth) console.log('No database yet, so accounts stay off.');
else {
  if (testCopy) await pool.query('drop schema if exists preview_mail cascade; create schema preview_mail;');
  const m = await getMigrations(auth.options); await m.runMigrations(); await pool.query(TABLES); await pool.query(LOCK);
  console.log(`Database ready${testCopy ? ', on test tables' : ''}.`);
}
await pool?.end();
