/**
 * Session cookie policy — the single source of truth for how the console's session cookie is set.
 *
 * Why this is its own module (D-012): while validating Supabase Auth it turned out that
 * `@supabase/ssr` ships `{ httpOnly: false, maxAge: 400 days }` as its DEFAULT cookie options.
 * Adopting a provider and letting library defaults win would silently make the console's session
 * cookie script-readable (XSS token theft) and persist it for over a year — strictly worse than the
 * cookie we ship today. Keeping the policy in one pure function means it can be unit-tested directly
 * instead of only being observable through a Next.js route handler.
 *
 * Invariants enforced by `admin-security.test.ts`:
 *   - `httpOnly` is always true
 *   - the lifetime never exceeds `SESSION_MAX_AGE_SECONDS`
 *   - the cookie is `SameSite=Lax`
 *   - the browser never holds a long-lived provider refresh credential
 */

/** Absolute ceiling for the session cookie lifetime. A 400-day session (a library default) fails. */
export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

export type SessionCookieOptions = {
  httpOnly: true;
  sameSite: 'lax';
  secure: boolean;
  path: '/';
  maxAge: number;
};

/**
 * Decide whether the cookie must carry `Secure`. Derived from the *request*, not from NODE_ENV, so
 * a local http run still works while anything served over https is always marked Secure.
 */
export function shouldRequireSecureCookie(request: Request): boolean {
  const proto = request.headers.get('x-forwarded-proto');
  if (proto) {
    return proto.split(',')[0]?.trim() === 'https';
  }
  return request.url.startsWith('https://');
}

/** Options for issuing a session. `maxAge` is not caller-controllable on purpose. */
export function sessionCookieOptions(request: Request): SessionCookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldRequireSecureCookie(request),
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS
  };
}

/** Options for clearing it. `maxAge: 0` expires the cookie immediately. */
export function clearedSessionCookieOptions(request: Request): SessionCookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldRequireSecureCookie(request),
    path: '/',
    maxAge: 0
  };
}
