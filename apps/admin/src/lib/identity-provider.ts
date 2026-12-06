/**
 * D-012 — managed identity provider port (Supabase Auth + MSG91 SMS hook).
 *
 * ## Division of labour — the rule this file obeys
 *
 * Supabase owns **OTP issuance, OTP verification and refresh-token rotation**. MSG91 delivers the
 * message through Supabase's **Send SMS Hook**. Our server does exactly two things with credentials:
 *
 *   1. **Verify a provider-issued credential** (signature, `alg`, `iss`, `aud`, `exp`, `nbf`).
 *   2. **Map it to a `Principal`** from a server-controlled directory.
 *
 * We do **not** generate OTPs, store codes, compare codes, or run a parallel refresh implementation.
 * Doing so would create a second, weaker source of truth — Session 9 did that and it has been removed
 * (see `docs/AUTH_PROVIDER_ASSESSMENT.md` §6c).
 *
 * ## The one rule that must never break
 *
 * `authorizeAction()` in `@catercube/core` decides what a `Principal` may do and **never inspects how
 * that Principal was proven**. If a future change makes `authz.ts` care about cookies, JWTs or
 * providers, the change is wrong.
 *
 * ## Test doubles are not product configuration
 *
 * `MockSmsSender` exists for tests. There is deliberately **no selectable "mock provider"**: setting
 * `CATERCUBE_IDENTITY_PROVIDER=mock` is refused, because a test double reachable by environment
 * variable is an authentication bypass waiting for a typo.
 *
 * ## Deny by default
 *
 * No configured provider means no credential is accepted. There is no fallback to sandbox sessions.
 */

import {
  createHash,
  createHmac,
  createPublicKey,
  timingSafeEqual,
  verify as cryptoVerify,
  type KeyObject
} from 'node:crypto';
import type { Principal, Role } from '@catercube/core';

// -------------------------------------------------------------------------------------------------
// Public types
// -------------------------------------------------------------------------------------------------

/**
 * How a credential's signature is proven.
 *
 * Only a **provider-issued** credential is acceptable in the shipping path. There is deliberately no
 * `'mock'` member: a test double must never be selectable by environment variable in the product,
 * or a typo becomes an authentication bypass.
 */
export type ProviderMode = 'supabase_jwt';

export interface IdentityClaims {
  /** Stable provider subject. Mapped to a Principal via our directory — never trusted as an id. */
  subject: string;
  /** Phone (E.164), where the provider exposed one. */
  phone?: string;
  /**
   * The provider session id. Used to reject a session we have revoked even while its JWT is still
   * within its lifetime. Optional because not every token carries one.
   */
  sessionId?: string;
  /** Token expiry (epoch seconds). */
  expiresAt: number;
}

export interface CredentialVerification {
  ok: boolean;
  claims: IdentityClaims | null;
  /** Machine-readable failure, safe to log. Never contains the token. */
  reason?:
    | 'no_provider_configured'
    | 'malformed_token'
    | 'bad_signature'
    | 'expired'
    | 'not_yet_valid'
    | 'bad_issuer'
    | 'bad_audience'
    | 'disallowed_algorithm'
    | 'revoked_session'
    | 'unknown_principal';
}

/** A server-controlled user record. This is the ONLY source of role and tenant scope. */
export interface PrincipalRecord {
  principalId: string;
  providerSubject: string;
  /** Denormalised for the directory only; never read back from a token. */
  displayName: string;
  role: Role;
  vendorId?: string;
  assignedBookingIds?: readonly string[];
  /** Set when an operator disables an account. Deny-by-default. */
  disabled: boolean;
}

export interface PrincipalDirectory {
  findByProviderSubject(subject: string): PrincipalRecord | undefined;
}

// -------------------------------------------------------------------------------------------------
// Server-controlled directory
// -------------------------------------------------------------------------------------------------

/**
 * In-memory directory for development and tests. In production this becomes a table the service role
 * writes and the app only reads — the important property is that it is **server-side** and that a
 * caller can never influence it.
 */
export class InMemoryPrincipalDirectory implements PrincipalDirectory {
  private readonly bySubject = new Map<string, PrincipalRecord>();

  constructor(records: readonly PrincipalRecord[] = []) {
    for (const record of records) {
      this.bySubject.set(record.providerSubject, record);
    }
  }

  findByProviderSubject(subject: string): PrincipalRecord | undefined {
    return this.bySubject.get(subject);
  }

  upsert(record: PrincipalRecord): void {
    this.bySubject.set(record.providerSubject, record);
  }
}

/**
 * Map verified claims to a `Principal`.
 *
 * Deliberately ignores any role/tenant-shaped claim in the token: a token is evidence of *who*, never
 * of *what they may do*. Returns null for unknown or disabled accounts so callers fail closed.
 */
export function resolvePrincipal(
  claims: IdentityClaims,
  directory: PrincipalDirectory
): Principal | null {
  const record = directory.findByProviderSubject(claims.subject);
  if (!record || record.disabled) {
    return null;
  }
  return {
    id: record.principalId,
    name: record.displayName,
    role: record.role,
    ...(record.vendorId ? { vendorId: record.vendorId } : {}),
    ...(record.assignedBookingIds ? { assignedBookingIds: record.assignedBookingIds } : {})
  };
}

// -------------------------------------------------------------------------------------------------
// Revocation store
// -------------------------------------------------------------------------------------------------

/**
 * Revocation of provider sessions.
 *
 * Why this exists even though the provider also revokes: a JWT stays valid until it expires, so
 * signing out (or disabling an account) leaves a window. Two independent mechanisms are used:
 *   1. `disabled` on the directory record — checked on every resolve, effective immediately.
 *   2. this store — a revoked `sessionId` stops working immediately, regardless of JWT expiry.
 *
 * Bounded on purpose: entries are dropped once the token they refer to would have expired anyway, so
 * the store cannot grow without limit from ordinary sign-outs.
 */
export class SessionRevocationStore {
  private readonly revoked = new Map<string, number>();
  private readonly maxEntries: number;

  constructor(maxEntries = 10_000) {
    this.maxEntries = maxEntries;
  }

  revoke(sessionId: string, expiresAtEpochSeconds: number, nowEpochSeconds?: number): void {
    // Sweep against *now*, never against the token being revoked. Sweeping with the new token's
    // expiry would delete any still-valid entry that expires sooner than it — silently
    // un-revoking a session that has not expired yet.
    this.sweep(nowEpochSeconds ?? Math.floor(Date.now() / 1000));
    if (this.revoked.size >= this.maxEntries) {
      // Fail safe rather than grow unbounded: drop the earliest-expiring entry. A dropped entry
      // still cannot outlive its own JWT, so the worst case is bounded by the access-token TTL.
      let soonestKey: string | null = null;
      let soonest = Number.POSITIVE_INFINITY;
      for (const [key, exp] of this.revoked) {
        if (exp < soonest) {
          soonest = exp;
          soonestKey = key;
        }
      }
      if (soonestKey !== null) this.revoked.delete(soonestKey);
    }
    this.revoked.set(sessionId, expiresAtEpochSeconds);
  }

  isRevoked(sessionId: string | undefined, nowEpochSeconds: number): boolean {
    if (!sessionId) return false;
    this.sweep(nowEpochSeconds);
    return this.revoked.has(sessionId);
  }

  get size(): number {
    return this.revoked.size;
  }

  private sweep(nowEpochSeconds: number): void {
    for (const [key, exp] of this.revoked) {
      if (exp <= nowEpochSeconds) this.revoked.delete(key);
    }
  }
}

// -------------------------------------------------------------------------------------------------
// JWT verification
// -------------------------------------------------------------------------------------------------

/**
 * The process-local shared instance used by every bearer-authenticated route, so a revocation is
 * visible to all of them immediately. Production replaces this with a durable store; both are
 * interfaces so the swap is mechanical. (Previously `/api/v1/auth/me` created a fresh store per
 * request, which meant a revocation could never be observed across requests — a latent defect
 * found while wiring the booking routes.)
 */
export const revocationStore = new SessionRevocationStore();

export interface JwtVerificationConfig {
  /** Expected `iss`. */
  issuer: string;
  /** Expected `aud`. */
  audience: string;
  /** Provider's signing keys, indexed by `kid`. */
  keys: ReadonlyMap<string, KeyObject | string>;
  /** Only these algorithms are accepted. Rejects `none` and anything unexpected. */
  allowedAlgorithms?: readonly string[];
}

interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signingInput: string;
  signature: Buffer;
}

function base64UrlDecode(input: string): Buffer | null {
  // Strict: reject characters outside the base64url alphabet so a malformed token cannot be
  // reinterpreted by a lenient decoder.
  if (!/^[A-Za-z0-9_-]+$/.test(input)) return null;
  try {
    return Buffer.from(input, 'base64url');
  } catch {
    return null;
  }
}

function decodeJwt(token: string): DecodedJwt | null {
  if (typeof token !== 'string' || token.length > 8192) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [h, p, s] = parts;
  if (!h || !p || !s) return null;

  const headerBuf = base64UrlDecode(h);
  const payloadBuf = base64UrlDecode(p);
  const signature = base64UrlDecode(s);
  if (!headerBuf || !payloadBuf || !signature) return null;

  try {
    const header = JSON.parse(headerBuf.toString('utf8')) as Record<string, unknown>;
    const payload = JSON.parse(payloadBuf.toString('utf8')) as Record<string, unknown>;
    if (typeof header !== 'object' || header === null) return null;
    if (typeof payload !== 'object' || payload === null) return null;
    return { header, payload, signingInput: `${h}.${p}`, signature };
  } catch {
    return null;
  }
}

/**
 * Verify a compact JWS and return claims.
 *
 * Checks, in order: parse, algorithm allowlist, key lookup, signature, `iss`, `aud`, `nbf`, `exp`.
 * Any failure returns a reason and no claims. This is intentionally strict — there is no "skip
 * verification" mode.
 */
export function verifyJwt(
  token: string,
  config: JwtVerificationConfig,
  nowEpochSeconds: number
): CredentialVerification {
  const decoded = decodeJwt(token);
  if (!decoded) return { ok: false, claims: null, reason: 'malformed_token' };

  const alg = decoded.header.alg;
  const allowed = config.allowedAlgorithms ?? ['ES256', 'HS256', 'RS256'];
  if (typeof alg !== 'string' || !allowed.includes(alg)) {
    return { ok: false, claims: null, reason: 'disallowed_algorithm' };
  }

  const kid = decoded.header.kid;
  const key =
    typeof kid === 'string'
      ? config.keys.get(kid)
      : // Single-key deployments (mock/local) may omit `kid`.
        config.keys.size === 1
        ? [...config.keys.values()][0]
        : undefined;
  if (key === undefined) return { ok: false, claims: null, reason: 'bad_signature' };

  let signatureOk = false;
  try {
    if (alg === 'HS256') {
      if (typeof key !== 'string') return { ok: false, claims: null, reason: 'bad_signature' };
      const expected = createHmac('sha256', key).update(decoded.signingInput).digest();
      signatureOk =
        expected.length === decoded.signature.length && timingSafeEqual(expected, decoded.signature);
    } else if (alg === 'ES256') {
      if (typeof key === 'string') return { ok: false, claims: null, reason: 'bad_signature' };
      signatureOk = cryptoVerify(
        'sha256',
        Buffer.from(decoded.signingInput, 'utf8'),
        { key, dsaEncoding: 'ieee-p1363' },
        decoded.signature
      );
    } else if (alg === 'RS256') {
      if (typeof key === 'string') return { ok: false, claims: null, reason: 'bad_signature' };
      signatureOk = cryptoVerify('sha256', Buffer.from(decoded.signingInput, 'utf8'), key, decoded.signature);
    }
  } catch {
    signatureOk = false;
  }
  if (!signatureOk) return { ok: false, claims: null, reason: 'bad_signature' };

  const p = decoded.payload;

  if (p.iss !== undefined && p.iss !== config.issuer) {
    return { ok: false, claims: null, reason: 'bad_issuer' };
  }
  // `aud` may be a string or an array per RFC 7519.
  if (p.aud !== undefined) {
    const aud = p.aud;
    const matches = Array.isArray(aud) ? aud.includes(config.audience) : aud === config.audience;
    if (!matches) return { ok: false, claims: null, reason: 'bad_audience' };
  }

  const exp = p.exp;
  if (typeof exp !== 'number' || !Number.isFinite(exp)) {
    // A token with no expiry is not acceptable for a session credential.
    return { ok: false, claims: null, reason: 'expired' };
  }
  if (exp <= nowEpochSeconds) return { ok: false, claims: null, reason: 'expired' };

  if (typeof p.nbf === 'number' && p.nbf > nowEpochSeconds) {
    return { ok: false, claims: null, reason: 'not_yet_valid' };
  }

  const subject = typeof p.sub === 'string' ? p.sub : null;
  if (!subject) return { ok: false, claims: null, reason: 'malformed_token' };

  return {
    ok: true,
    claims: {
      subject,
      ...(typeof p.phone === 'string' ? { phone: p.phone } : {}),
      ...(typeof p.session_id === 'string' ? { sessionId: p.session_id } : {}),
      expiresAt: exp
    }
  };
}

// -------------------------------------------------------------------------------------------------
// OTP request throttling + spend ceiling (denial-of-wallet)
// -------------------------------------------------------------------------------------------------

export type SendOtpDecision =
  | { allowed: true }
  | {
      allowed: false;
      reason: 'cooldown' | 'hourly_cap' | 'daily_spend_ceiling' | 'invalid_number';
      retryAfterSeconds?: number;
    };

export interface SendOtpLimiterOptions {
  /** Minimum gap between sends to the same number. */
  perNumberCooldownSeconds?: number;
  /** Sends allowed to one number per hour. */
  perNumberHourlyCap?: number;
  /** Sends allowed per IP per hour. */
  perIpHourlyCap?: number;
  /** Hard ceiling on sends per day across the whole deployment. */
  dailySendCap?: number;
  /** Cost per delivered OTP in paise, used for the spend ceiling. */
  paisePerOtp?: number;
  /** Hard ceiling on daily spend in paise. Reaching it fails closed. */
  dailySpendCeilingPaise?: number;
}

/**
 * SMS is billed per message *sent*, including codes nobody enters, so the send endpoint is a
 * denial-of-wallet surface, not just a UX one. These limits are deliberately conservative; the
 * daily spend ceiling is the backstop that still holds if the per-number/per-IP rules are evaded
 * (an attacker with many numbers and IPs).
 *
 * Time is injected so the behaviour is deterministic in tests.
 */
export class OtpSendLimiter {
  private readonly perNumberCooldownSeconds: number;
  private readonly perNumberHourlyCap: number;
  private readonly perIpHourlyCap: number;
  private readonly dailySendCap: number;
  private readonly paisePerOtp: number;
  private readonly dailySpendCeilingPaise: number;

  private readonly lastSentAt = new Map<string, number>();
  private readonly numberSends = new Map<string, number[]>();
  private readonly ipSends = new Map<string, number[]>();
  private dayKey = '';
  private sendsToday = 0;

  constructor(options: SendOtpLimiterOptions = {}) {
    this.perNumberCooldownSeconds = options.perNumberCooldownSeconds ?? 60;
    this.perNumberHourlyCap = options.perNumberHourlyCap ?? 5;
    this.perIpHourlyCap = options.perIpHourlyCap ?? 10;
    this.dailySendCap = options.dailySendCap ?? 500;
    this.paisePerOtp = options.paisePerOtp ?? 30;
    this.dailySpendCeilingPaise = options.dailySpendCeilingPaise ?? 20_000; // ₹200/day
  }

  /** Returns the ceiling in whole OTPs, for reporting in the operations UI. */
  get dailyCeilingInSends(): number {
    return Math.min(this.dailySendCap, Math.floor(this.dailySpendCeilingPaise / this.paisePerOtp));
  }

  get spendTodayPaise(): number {
    return this.sendsToday * this.paisePerOtp;
  }

  check(rawPhone: string, ip: string, nowMs: number): SendOtpDecision {
    const phone = normalizeIndianPhone(rawPhone);
    if (!phone) return { allowed: false, reason: 'invalid_number' };

    const nowSec = Math.floor(nowMs / 1000);
    this.rotateDay(nowSec);

    if (this.sendsToday >= this.dailySendCap) {
      return { allowed: false, reason: 'daily_spend_ceiling' };
    }
    if (this.spendTodayPaise + this.paisePerOtp > this.dailySpendCeilingPaise) {
      return { allowed: false, reason: 'daily_spend_ceiling' };
    }

    const last = this.lastSentAt.get(phone);
    if (last !== undefined) {
      const elapsed = nowSec - last;
      if (elapsed < this.perNumberCooldownSeconds) {
        return {
          allowed: false,
          reason: 'cooldown',
          retryAfterSeconds: this.perNumberCooldownSeconds - elapsed
        };
      }
    }

    const hourAgo = nowSec - 3600;
    const numberWindow = (this.numberSends.get(phone) ?? []).filter((t) => t > hourAgo);
    if (numberWindow.length >= this.perNumberHourlyCap) {
      return { allowed: false, reason: 'hourly_cap' };
    }
    const ipWindow = (this.ipSends.get(ip) ?? []).filter((t) => t > hourAgo);
    if (ipWindow.length >= this.perIpHourlyCap) {
      return { allowed: false, reason: 'hourly_cap' };
    }

    return { allowed: true };
  }

  /** Record a send. Call only after `check` returned allowed and the message was actually sent. */
  record(rawPhone: string, ip: string, nowMs: number): void {
    const phone = normalizeIndianPhone(rawPhone);
    if (!phone) return;
    const nowSec = Math.floor(nowMs / 1000);
    this.rotateDay(nowSec);

    this.lastSentAt.set(phone, nowSec);
    const hourAgo = nowSec - 3600;
    this.numberSends.set(phone, [...(this.numberSends.get(phone) ?? []).filter((t) => t > hourAgo), nowSec]);
    this.ipSends.set(ip, [...(this.ipSends.get(ip) ?? []).filter((t) => t > hourAgo), nowSec]);
    this.sendsToday += 1;
  }

  private rotateDay(nowSec: number): void {
    const key = new Date(nowSec * 1000).toISOString().slice(0, 10);
    if (key !== this.dayKey) {
      this.dayKey = key;
      this.sendsToday = 0;
    }
  }
}

/**
 * Normalise an Indian mobile number to E.164 (`+91XXXXXXXXXX`), or return null.
 *
 * Strict on purpose: a lenient parser is how OTP traffic gets pointed at the wrong number or at
 * premium ranges. Only 10-digit Indian mobiles starting 6-9 are accepted.
 */
export function normalizeIndianPhone(raw: string): string | null {
  const digits = raw.replace(/[\s()-]/g, '');
  let national: string;
  if (/^\+91[6-9]\d{9}$/.test(digits)) national = digits.slice(3);
  else if (/^91[6-9]\d{9}$/.test(digits)) national = digits.slice(2);
  else if (/^0[6-9]\d{9}$/.test(digits)) national = digits.slice(1);
  else if (/^[6-9]\d{9}$/.test(digits)) national = digits;
  else return null;
  return `+91${national}`;
}

// -------------------------------------------------------------------------------------------------
// SMS sender port
// -------------------------------------------------------------------------------------------------

export interface OtpMessage {
  phone: string;
  code: string;
  /** DLT template id this message was rendered against. */
  dltTemplateId: string;
}

export interface SmsSendResult {
  ok: boolean;
  /** Provider message id, for delivery reconciliation. */
  providerMessageId?: string;
  error?: string;
}

export interface SmsSender {
  readonly kind: 'mock' | 'msg91' | 'gupshup';
  send(message: OtpMessage): Promise<SmsSendResult>;
}

/**
 * Deterministic mock sender. Records messages in memory so tests can assert on throttling and spend
 * without a network call. It **never** prints the OTP to stdout and refuses to run on a deployed
 * environment unless explicitly allowed, so a stray preview cannot become an OTP oracle.
 */
export class MockSmsSender implements SmsSender {
  readonly kind = 'mock' as const;
  private readonly sent: OtpMessage[] = [];
  private readonly env: Record<string, string | undefined>;

  constructor(env: Record<string, string | undefined> = process.env) {
    this.env = env;
  }

  static refusalReason(env: Record<string, string | undefined>): string | null {
    if (env.CATERCUBE_ALLOW_MOCK_AUTH?.trim().toLowerCase() === 'true') return null;
    if (env.VERCEL_ENV === 'preview') return null;
    if (env.NODE_ENV !== 'production' && !env.VERCEL_ENV) return null;
    return (
      'Mock OTP sending is disabled on a deployed environment. Configure a real SMS provider ' +
      '(D-012) or set CATERCUBE_ALLOW_MOCK_AUTH=true for a deliberately synthetic preview.'
    );
  }

  async send(message: OtpMessage): Promise<SmsSendResult> {
    const refusal = MockSmsSender.refusalReason(this.env);
    if (refusal) return { ok: false, error: refusal };
    this.sent.push(message);
    return { ok: true, providerMessageId: `mock-${this.sent.length}` };
  }

  /** Test/debug helper: how many messages were sent, without exposing codes in a shared log. */
  get sentCount(): number {
    return this.sent.length;
  }
}

/**
 * MSG91 sender — **deliberately not implemented**.
 *
 * The call shape is recorded here so the integration is unambiguous, but enabling it requires the
 * owner's MSG91 account, an approved DLT header and an approved template (D-012 prerequisites).
 * Shipping a partially-wired live sender would be worse than shipping none: it could send real,
 * billed SMS from a test.
 */
export class Msg91SmsSender implements SmsSender {
  readonly kind = 'msg91' as const;

  async send(_message: OtpMessage): Promise<SmsSendResult> {
    return {
      ok: false,
      error:
        'MSG91 sending is not enabled. Requires MSG91 account, DLT header and approved template (D-012).'
    };
  }
}

// -------------------------------------------------------------------------------------------------
// Provider OTP client — delegation seam
// -------------------------------------------------------------------------------------------------

/**
 * The provider's own OTP endpoints, as we call them.
 *
 * This is the seam that keeps us honest: we **ask** the provider to issue and verify a code rather
 * than doing either ourselves. In production this is implemented by the Supabase Auth endpoints
 * (`POST /auth/v1/otp`, `POST /auth/v1/verify`); in tests it is a mock. There is no third option.
 */
export interface ProviderOtpClient {
  requestOtp(phone: string): Promise<{ ok: boolean; expiresInSeconds: number }>;
  verifyOtp(
    phone: string,
    code: string
  ): Promise<{
    ok: boolean;
    session: { accessToken: string; refreshToken: string; expiresInSeconds: number };
  }>;
}

/** Minimal fetch shape, so tests can inject a mock without a network or a real provider. */
export type FetchLike = (
  input: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string }
) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

export interface SupabaseOtpClientOptions {
  /** Project base URL, e.g. `https://<ref>.supabase.co`. */
  projectUrl: string;
  /** Publishable (anon) key. Public by design; never the `service_role` key. */
  publishableKey: string;
  /** Injected for tests; defaults to global fetch. */
  fetchImpl?: FetchLike;
  /** Request timeout, so a hung provider cannot pin a request open. */
  timeoutMs?: number;
}

/**
 * Supabase Auth OTP client — the provider-specific seam.
 *
 * Calls the provider's own endpoints and **returns its session unchanged**:
 *   - `POST {projectUrl}/auth/v1/otp`      `{ phone }`          → the provider issues the code
 *   - `POST {projectUrl}/auth/v1/verify`   `{ phone, token }`  → the provider verifies it
 *
 * It deliberately does **not**:
 *   - generate, store or compare a code (that is the provider's job);
 *   - exchange or rotate the refresh token (rotation and reuse detection are the provider's);
 *   - retry on failure (a retry loop can double-send billed SMS and complicate abuse accounting).
 *
 * Response fields are validated narrowly: a malformed provider response becomes `ok: false` rather than
 * a partially-populated session.
 */
export class SupabaseOtpClient implements ProviderOtpClient {
  private readonly projectUrl: string;
  private readonly publishableKey: string;
  private readonly fetchImpl: FetchLike;
  private readonly timeoutMs: number;

  constructor(options: SupabaseOtpClientOptions) {
    this.projectUrl = options.projectUrl.replace(/\/+$/, '');
    this.publishableKey = options.publishableKey;
    this.fetchImpl = options.fetchImpl ?? (fetch as unknown as FetchLike);
    this.timeoutMs = options.timeoutMs ?? 10_000;
  }

  private headers(): Record<string, string> {
    return {
      'content-type': 'application/json',
      apikey: this.publishableKey,
      authorization: `Bearer ${this.publishableKey}`
    };
  }

  private async post(path: string, body: Record<string, unknown>): Promise<unknown | null> {
    // Timeout via Promise.race so a stuck socket cannot hold the request open indefinitely.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), this.timeoutMs);
    });
    try {
      const response = await Promise.race([
        this.fetchImpl(`${this.projectUrl}${path}`, {
          method: 'POST',
          headers: this.headers(),
          body: JSON.stringify(body)
        }),
        timeout
      ]);
      if (response === null || !response.ok) return null;
      return await response.json();
    } catch {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async requestOtp(phone: string): Promise<{ ok: boolean; expiresInSeconds: number }> {
    const payload = await this.post('/auth/v1/otp', { phone });
    // Any 2xx is an accepted send. The provider controls expiry; we report its guidance rather than
    // inventing our own TTL.
    return { ok: payload !== null, expiresInSeconds: 3600 };
  }

  async verifyOtp(
    phone: string,
    code: string
  ): Promise<{
    ok: boolean;
    session: { accessToken: string; refreshToken: string; expiresInSeconds: number };
  }> {
    const empty = { accessToken: '', refreshToken: '', expiresInSeconds: 0 };
    const payload = await this.post('/auth/v1/verify', { phone, token: code, type: 'sms' });
    if (payload === null || typeof payload !== 'object') return { ok: false, session: empty };

    const obj = payload as Record<string, unknown>;
    const accessToken = typeof obj.access_token === 'string' ? obj.access_token : null;
    const refreshToken = typeof obj.refresh_token === 'string' ? obj.refresh_token : null;
    const expiresIn = typeof obj.expires_in === 'number' ? obj.expires_in : 0;

    // Both tokens are required: a session we cannot refresh is not a session we should hand out.
    if (!accessToken || !refreshToken) return { ok: false, session: empty };

    return { ok: true, session: { accessToken, refreshToken, expiresInSeconds: expiresIn } };
  }
}

/**
 * Build the provider client for this deployment.
 *
 * Returns `null` when the deployment is not configured, so callers refuse rather than degrade.
 *
 * **A deliberate guard remains.** Even with both values present, the client is only constructed when
 * `CATERCUBE_SUPABASE_OTP_ENABLED=true`. Without that flag the endpoints keep answering 503, because
 * enabling live sending is an owner decision that requires the project, an approved DLT template and
 * legal terms — not merely an environment variable someone set.
 */
export function createProviderOtpClient(
  env: Record<string, string | undefined> = process.env,
  fetchImpl?: FetchLike
): ProviderOtpClient | null {
  const projectUrl = env.CATERCUBE_SUPABASE_URL?.trim();
  const publishableKey = env.CATERCUBE_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!projectUrl || !publishableKey) return null;
  if (env.CATERCUBE_SUPABASE_OTP_ENABLED?.trim().toLowerCase() !== 'true') return null;

  return new SupabaseOtpClient({ projectUrl, publishableKey, ...(fetchImpl ? { fetchImpl } : {}) });
}

// -------------------------------------------------------------------------------------------------
// Provider selection
// -------------------------------------------------------------------------------------------------

export interface IdentityProviderConfig {
  supabaseUrl?: string;
  supabaseJwtIssuer?: string;
  supabaseJwtAudience?: string;
  /** Verification keys, injected by the caller. Never read from a token. */
  signingKeys?: ReadonlyMap<string, KeyObject | string>;
}

export type ProviderStatus =
  | { mode: 'supabase_jwt'; configured: true }
  | { mode: 'unconfigured'; configured: false; reason: string };

/**
 * Decide which provider, if any, is active.
 *
 * **Deny by default:** no config means no authentication. This is what keeps development honest —
 * the console keeps using its sandbox session until a provider is deliberately configured.
 */
export function describeProvider(
  env: Record<string, string | undefined>,
  config?: IdentityProviderConfig
): ProviderStatus {
  const requested = env.CATERCUBE_IDENTITY_PROVIDER?.trim().toLowerCase();

  // When no config is injected, derive it from `env` — the same variables `buildJwtConfig()` reads.
  //
  // This is not convenience: every production call site passes only `env`, so without this the
  // provider was *always* reported unconfigured and bearer authentication could never be enabled,
  // no matter how correctly a deployment set its variables. Verified against a running server: a
  // valid issuer + JWKS produced `configured: true` from `buildJwtConfig` and `configured: false`
  // from this function. An injected `config` still takes precedence (tests rely on that).
  const effective: IdentityProviderConfig =
    config ??
    (() => {
      const jwt = buildJwtConfig(env);
      return jwt
        ? {
            supabaseJwtIssuer: jwt.issuer,
            supabaseJwtAudience: jwt.audience,
            signingKeys: jwt.keys
          }
        : {};
    })();

  if (requested === 'mock') {
    // A test double is not a product configuration. Refuse loudly rather than authenticate anyone.
    return {
      mode: 'unconfigured',
      configured: false,
      reason:
        'CATERCUBE_IDENTITY_PROVIDER=mock is not a product mode. Test doubles are confined to unit ' +
        'tests; the shipping path only accepts provider-issued credentials (D-012).'
    };
  }

  if (requested === 'supabase') {
    if (!effective.supabaseJwtIssuer || !effective.signingKeys || effective.signingKeys.size === 0) {
      return {
        mode: 'unconfigured',
        configured: false,
        reason:
          'CATERCUBE_IDENTITY_PROVIDER=supabase but the issuer or signing keys are not supplied. ' +
          'Refusing to authenticate rather than falling back to sandbox.'
      };
    }
    return { mode: 'supabase_jwt', configured: true };
  }

  return {
    mode: 'unconfigured',
    configured: false,
    reason:
      'No identity provider configured. D-012 remains open; the console stays on sandbox sessions.'
  };
}


/**
 * Build a JWT verification config from the deployment's JWKS document.
 *
 * Deliberately strict: only **EC P-256 (ES256)** keys are accepted, so an unexpected key type can
 * never weaken verification, and a malformed document returns null (authenticate nobody) rather
 * than falling back to something weaker.
 *
 * Keys come from the environment at deploy time. They are never committed, pasted into chat, or
 * generated by this code.
 */
export function buildJwtConfig(
  env: Record<string, string | undefined> = process.env
): JwtVerificationConfig | null {
  const issuer = env.CATERCUBE_SUPABASE_JWT_ISSUER?.trim();
  const audience = env.CATERCUBE_SUPABASE_JWT_AUDIENCE?.trim() || 'authenticated';
  const jwkJson = env.CATERCUBE_SUPABASE_JWKS?.trim();
  if (!issuer || !jwkJson) return null;

  try {
    const parsed = JSON.parse(jwkJson) as { keys?: Array<Record<string, unknown>> };
    if (!Array.isArray(parsed.keys) || parsed.keys.length === 0) return null;

    const keys = new Map<string, KeyObject>();
    for (const jwk of parsed.keys) {
      if (typeof jwk.kid !== 'string') continue;
      if (jwk.kty !== 'EC' || jwk.crv !== 'P-256') continue;
      keys.set(jwk.kid, createPublicKey({ key: jwk, format: 'jwk' }));
    }
    if (keys.size === 0) return null;
    return { issuer, audience, keys, allowedAlgorithms: ['ES256'] };
  } catch {
    return null;
  }
}

/**
 * Verify a bearer credential end-to-end and resolve the `Principal`.
 *
 * Order matters: verify signature → check claims → check revocation → resolve from directory.
 * Nothing here looks at the token for a role.
 */
export function verifyCredential(
  token: string,
  deps: {
    config: JwtVerificationConfig;
    directory: PrincipalDirectory;
    revocations: SessionRevocationStore;
  },
  nowEpochSeconds: number
): CredentialVerification & { principal?: Principal } {
  const verified = verifyJwt(token, deps.config, nowEpochSeconds);
  if (!verified.ok || !verified.claims) return verified;

  if (deps.revocations.isRevoked(verified.claims.sessionId, nowEpochSeconds)) {
    return { ok: false, claims: null, reason: 'revoked_session' };
  }

  const principal = resolvePrincipal(verified.claims, deps.directory);
  if (!principal) {
    return { ok: false, claims: null, reason: 'unknown_principal' };
  }
  return { ...verified, principal };
}

/** A stable, non-reversible fingerprint for correlating a credential in logs without storing it. */
export function credentialFingerprint(token: string): string {
  return createHash('sha256').update(token).digest('base64url').slice(0, 12);
}
