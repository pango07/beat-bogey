import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { pool, q, testCopy } from './db.ts';
import { canMail, sendMail } from './mail.ts';

const E = process.env, live = E.VERCEL_ENV === 'production';
const host = live ? E.VERCEL_PROJECT_PRODUCTION_URL : E.VERCEL_BRANCH_URL || E.VERCEL_URL;
export const baseURL = E.BETTER_AUTH_URL || (host ? `https://${host}` : 'http://localhost:4173');
const byOwner = new Set(), resets = new Map(); // email -> link, only for the moment between asking Better Auth for one and handing it to the owner

const people = async () => +(await q('select count(*) from "user"'))[0].count;
const code = (ctx) => String(ctx?.headers?.get?.('x-invite') || '').trim().toUpperCase();
/** Off unless OPEN_SIGNUP is 1. With it off, an account needs an invite. Private test copies are open, so the screens can be tried. */
export const openSignup = () => (E.OPEN_SIGNUP ? E.OPEN_SIGNUP === '1' : testCopy);
const NOPE = () => new APIError('FORBIDDEN', { message: 'That invite doesn’t work. Ask for a new one.' });

export const auth = pool && E.BETTER_AUTH_SECRET ? betterAuth({
  appName: 'Beat Bogey', database: pool, baseURL, basePath: '/api/auth', secret: E.BETTER_AUTH_SECRET, telemetry: { enabled: false },
  trustedOrigins: [E.VERCEL_URL, E.VERCEL_BRANCH_URL, live && E.VERCEL_PROJECT_PRODUCTION_URL, ...(E.TRUSTED_HOSTS || '').split(',').map((h) => h.trim())].filter(Boolean).map((h) => `https://${h}`),
  emailAndPassword: {
    enabled: true, minPasswordLength: 8, maxPasswordLength: 128, resetPasswordTokenExpiresIn: 86400, revokeSessionsOnPasswordReset: true,
    // With a mail service set up, people reset their own password. Without one, the owner gets the link from the member list and passes it on.
    sendResetPassword: async ({ user, token }) => {
      const link = `${baseURL}/?reset=${token}`; if (byOwner.delete(user.email) || !canMail) { resets.set(user.email, link); return; }
      await sendMail(user.email, 'Your new Beat Bogey password', `Open this link to choose a new password. It works once, for a day.\n\n${link}\n\nIf you didn’t ask for this, leave it. Nothing has changed.`);
    },
  },
  user: {
    additionalFields: { role: { type: 'string', defaultValue: 'player', input: false }, listed: { type: 'boolean', defaultValue: true } },
    deleteUser: { enabled: true, beforeDelete: async (u: any) => { if (u.role === 'owner') throw new APIError('FORBIDDEN', { message: 'The owner’s account can’t be deleted here.' }); } },
  },
  session: { expiresIn: 90 * 86400, updateAge: 86400 },
  rateLimit: { enabled: !!E.VERCEL || E.RATE_LIMIT === '1', storage: 'database', window: 60, max: 60, customRules: { '/sign-in/email': { window: 60, max: 6 }, '/sign-up/email': { window: 600, max: 6 }, '/request-password-reset': { window: 600, max: 4 }, '/reset-password': { window: 60, max: 6 } } },
  advanced: { ipAddress: { ipAddressHeaders: ['x-real-ip', 'x-forwarded-for'] } },
  disabledPaths: ['/change-email', ...(canMail ? [] : ['/request-password-reset'])],
  hooks: {
    // Checked before anything else, so nobody without an invite can learn which emails have accounts.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== '/sign-up/email') return; const any = await people();
      if (!any) { if (live && openSignup()) throw new APIError('FORBIDDEN', { message: 'Beat Bogey isn’t open for new accounts yet.' }); return; } // a stranger must never become the owner
      if (openSignup()) return;
      if (!(await q('select 1 from invite where code = $1 and used_at is null and expires > now()', [code(ctx)])).length) throw NOPE();
    }),
  },
  databaseHooks: { user: { create: { before: async (user, ctx) => {
    if (!(await people())) return { data: { ...user, role: 'owner' } }; // the first account runs the club
    if (openSignup()) return { data: { ...user, role: 'player' } };
    if (!(await q('update invite set used_at = now() where code = $1 and used_at is null and expires > now() returning code', [code(ctx)])).length) throw NOPE();
    return { data: { ...user, role: 'player' } };
  }, after: async (user) => { if (user.role !== 'owner') { const { later, newAccount } = await import('./players.ts'); await later(newAccount(user.name)); } } } } },
}) : null;

export async function resetLink(email) {
  byOwner.add(email);  await auth.api.requestPasswordReset({ body: { email } }); const link = resets.get(email); resets.delete(email); return link;
}
