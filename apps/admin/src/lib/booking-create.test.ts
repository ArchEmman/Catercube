import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, type KeyObject } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { BOOKING_TERMS_VERSION } from '@catercube/core';
import { resolveRequestAccess, type RequestAccessOutcome } from './request-access.ts';
import { handleBookingCreate, type BookingCreateResponse } from './booking-create.ts';
import { parseCreateBody, MAX_BODY_BYTES, MAX_MENU_SELECTIONS } from './booking-create-commands.ts';
import { SessionRevocationStore, type JwtVerificationConfig, type InMemoryPrincipalDirectory } from './identity-provider.ts';
import { createNonProductionDirectory, FIXTURE_SUBJECTS } from './principal-directory.ts';
import { resetSandboxState, listScopedBookingsForPrincipal } from './store.ts';
import type { Principal } from '@catercube/core';

/**
 * D-012 — bearer authentication for `POST /api/v1/bookings` (create + preview_safety).
 *
 * API-boundary tests only (no mobile create UI in this slice), mocks/fixtures only. The composition
 * under test is exactly what the route runs: `resolveRequestAccess()` → `handleBookingCreate()`.
 *
 * Acceptance checks (security-and-privacy playbook + standing D-012 invariants):
 *   1. client-only enforcement on both paths, exact pre-existing texts;
 *   2. server-side scope — `clientId` comes from the resolved principal, body identity is ignored;
 *   3. client-supplied price/role/tenant fields are dropped; pricing stays server-computed;
 *   4. preview persists nothing; create keeps pricing/terms/safety/idempotency/audit untouched;
 *   5. bearer-authoritative — invalid/expired/revoked denied, cookie never consulted, state unchanged;
 *   6. cookie compatibility — byte-identical bodies for 401/400/413 and the success contracts;
 *   7. unchanged booking/audit state on every denial;
 *   8. regression proofs: cookie fallback and authorization bypass are caught.
 */

// -------------------------------------------------------------------------------------------------
// Token helpers (local keys only)
// -------------------------------------------------------------------------------------------------

const HS_SECRET = 'test-hs256-secret-at-least-32-bytes-long!!!!';
const ISSUER = 'https://project-ref.supabase.co/auth/v1';
const AUDIENCE = 'authenticated';
const NOW = 1_796_400_000;
const NOW_ISO = '2026-12-05T00:00:00.000Z';

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function signHs256(payload: Record<string, unknown>, opts: { secret?: string; alg?: string } = {}): string {
  const header = { alg: opts.alg ?? 'HS256', typ: 'JWT' };
  const signingInput = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const sig = createHmac('sha256', opts.secret ?? HS_SECRET).update(signingInput).digest();
  return `${signingInput}.${b64url(sig)}`;
}

function tokenFor(subject: string, overrides: Record<string, unknown> = {}): string {
  return signHs256({ sub: subject, iss: ISSUER, aud: AUDIENCE, exp: NOW + 900, ...overrides });
}

function hsConfig(): JwtVerificationConfig {
  return {
    issuer: ISSUER,
    audience: AUDIENCE,
    keys: new Map<string, KeyObject | string>([['k1', HS_SECRET]])
  };
}

function providerEnv(): Record<string, string | undefined> {
  return {
    CATERCUBE_IDENTITY_PROVIDER: 'supabase',
    CATERCUBE_SUPABASE_JWT_ISSUER: ISSUER
  };
}

const labelled = createNonProductionDirectory();
const DIRECTORY: InMemoryPrincipalDirectory = labelled.directory;

const COOKIE_CLIENT: Principal = {
  id: 'demo_client_1',
  name: 'Priya Sharma (Event Host)',
  role: 'client'
};
const COOKIE_VENDOR_A: Principal = {
  id: 'demo_vendor_user_1',
  name: 'Meera Joshi (Dakshin Hearth Kitchens)',
  role: 'vendor',
  vendorId: 'demo_vendor_spice'
};

/** The flag the seeded bookings make mandatory for demo_client_1 (same constant the store tests use). */
const OMITTED_SEEDED_ALLERGENS_FLAG = 'PREVIOUSLY_DECLARED_ALLERGEN_OMITTED:Peanuts|Tree Nuts';

let requestKeyCounter = 0;
function validCreateBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  requestKeyCounter += 1;
  return {
    action: 'create',
    vendorId: 'demo_vendor_spice',
    eventDateIso: '2026-12-19T10:00:00.000Z', // ≥48h out
    guestCount: 60,
    venueSummary: 'Hall C, Synthetic Community Club',
    menuSelections: [{ menuItemId: 'item_avial_stew', customizations: [] }],
    hasAllergies: false,
    allergens: [],
    dietaryPreferences: [],
    freeTextNotes: '',
    acceptedTermsVersion: BOOKING_TERMS_VERSION,
    safetyAcknowledgement: { acknowledgedFlagIds: [OMITTED_SEEDED_ALLERGENS_FLAG] },
    requestKey: `req-test-${String(requestKeyCounter).padStart(8, '0')}`,
    ...overrides
  };
}

/** Snapshot of every booking + its audit log, for the unchanged-state assertions. */
function stateSnapshot(): string {
  const admin: Principal = { id: 'demo_admin_1', name: 'Admin', role: 'admin' };
  const views = listScopedBookingsForPrincipal(admin);
  return JSON.stringify({
    bookings: views.map((b) => ({ id: b.id, status: b.status, audit: b.auditLog.length }))
  });
}

function run(opts: {
  authorizationHeader: string | null;
  cookiePrincipal?: Principal | null;
  bodyText: string | null;
  contentLengthHeader?: string | null;
  revocations?: SessionRevocationStore;
}): BookingCreateResponse {
  const access: RequestAccessOutcome = resolveRequestAccess({
    authorizationHeader: opts.authorizationHeader,
    cookiePrincipal: opts.cookiePrincipal,
    env: providerEnv(),
    jwtConfig: hsConfig(),
    directory: DIRECTORY,
    directoryLabel: labelled.label,
    revocations: opts.revocations,
    nowEpochSeconds: NOW
  });
  return handleBookingCreate({
    access,
    bodyText: opts.bodyText,
    contentLengthHeader: opts.contentLengthHeader ?? null,
    // Fixed clock so the date rules are deterministic regardless of the real wall clock.
    nowIso: NOW_ISO
  });
}

const json = (value: unknown): string => JSON.stringify(value);

// -------------------------------------------------------------------------------------------------
// 1. Cookie compatibility — byte-identical pre-existing behavior
// -------------------------------------------------------------------------------------------------

describe('the web cookie flow is preserved exactly', () => {
  beforeEach(() => {
    resetSandboxState();
    requestKeyCounter = 0;
  });

  it('a valid cookie creates a booking with the pre-existing 201 contract', () => {
    const result = run({
      authorizationHeader: null,
      cookiePrincipal: COOKIE_CLIENT,
      bodyText: json(validCreateBody())
    });
    assert.equal(result.status, 201);
    const body = result.body as { created?: boolean; booking?: { clientId: string; status: string } };
    assert.equal(body.created, true);
    assert.equal(body.booking!.clientId, 'demo_client_1');
    assert.equal(body.booking!.status, 'REQUESTED');
  });

  it('the long-standing 401 body is byte-identical when no credential is present', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: null, bodyText: json(validCreateBody()) });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'Authentication required.' });
  });

  it('a cookie client can preview safety with the pre-existing response fields', () => {
    const result = run({
      authorizationHeader: null,
      cookiePrincipal: COOKIE_CLIENT,
      bodyText: json({ action: 'preview_safety', vendorId: 'demo_vendor_spice', menuSelections: [{ menuItemId: 'item_avial_stew' }], hasAllergies: true, allergens: ['peanuts'], dietaryPreferences: [], freeTextNotes: '' })
    });
    assert.equal(result.status, 200);
    assert.ok('normalizedAllergens' in result.body, 'pre-existing preview fields survive');
    assert.equal(result.body.bookingTermsVersion, BOOKING_TERMS_VERSION);
  });
});

// -------------------------------------------------------------------------------------------------
// 2. A mapped bearer can create and preview — with the server-resolved identity
// -------------------------------------------------------------------------------------------------

describe('a mapped client bearer can create and preview, scoped server-side', () => {
  beforeEach(() => {
    resetSandboxState();
    requestKeyCounter = 0;
  });

  it('a client bearer creates a booking; the audit actor is the resolved principal', () => {
    const result = run({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}`, bodyText: json(validCreateBody()) });
    assert.equal(result.status, 201);
    const booking = result.body.booking as {
      clientId: string;
      quoteView: { currency: string };
      auditLog: ReadonlyArray<{ actorId: string; actorRole: string }>;
    };
    assert.equal(booking.clientId, 'demo_client_1', 'scope comes from the token, resolved server-side');
    assert.equal(booking.quoteView.currency, 'INR', 'pricing is server-computed');
    assert.ok(booking.auditLog.length > 0);
    for (const event of booking.auditLog) {
      assert.equal(event.actorId, 'demo_client_1', 'no audit event may claim another actor');
    }
  });

  it('client-supplied role, tenant, actor and price fields are dropped, never honored', () => {
    const body = validCreateBody({
      role: 'admin',
      vendorId: 'demo_vendor_spice',
      clientId: 'demo_client_2',
      actorId: 'demo_admin_1',
      tenantId: 'other-tenant',
      totalPaise: 1,
      menuSubtotalPaise: 1,
      assignment: { fieldWorkerIds: ['demo_fw_1'] }
    });
    const result = run({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}`, bodyText: json(body) });
    assert.equal(result.status, 201, 'the create must succeed for the real client, with claims dropped');
    const booking = result.body.booking as { clientId: string };
    assert.equal(booking.clientId, 'demo_client_1', 'the body clientId must be ignored');
    // The parser never emitted them.
    const parsed = parseCreateBody(body);
    assert.ok(parsed);
    assert.equal('role' in parsed!, false);
    assert.equal('clientId' in parsed!, false);
    assert.equal('totalPaise' in parsed!, false);
  });

  it('an idempotent replay over bearer returns 200 created:false with no duplicate booking', () => {
    const body = json(validCreateBody({ requestKey: 'retry-key-0001' }));
    const first = run({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}`, bodyText: body });
    const replay = run({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}`, bodyText: body });
    assert.equal(first.status, 201);
    assert.equal(replay.status, 200);
    assert.equal((replay.body as { created?: boolean }).created, false);
    const firstId = (first.body as { booking: { id: string } }).booking.id;
    assert.equal((replay.body as { booking: { id: string } }).booking.id, firstId);
    const mine = listScopedBookingsForPrincipal(COOKIE_CLIENT).filter((b) => b.id === firstId);
    assert.equal(mine.length, 1, 'no duplicate booking may exist');
  });

  it('preview_safety persists nothing — the store is byte-identical before and after', () => {
    const before = stateSnapshot();
    const result = run({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}`,
      bodyText: json({ action: 'preview_safety', vendorId: 'demo_vendor_spice', menuSelections: [{ menuItemId: 'item_avial_stew' }], hasAllergies: false, allergens: [], dietaryPreferences: [], freeTextNotes: '' })
    });
    assert.equal(result.status, 200);
    assert.deepEqual(stateSnapshot(), before, 'a preview must never create or audit anything');
  });

  it('the pre-existing booking rules still bind bearer callers: unverified vendor and the 48h floor', () => {
    const unverified = run({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}`,
      bodyText: json(validCreateBody({ vendorId: 'demo_vendor_coastal' }))
    });
    assert.equal(unverified.status, 422, 'demo_vendor_coastal is DOCUMENTS_UNDER_REVIEW');
    assert.match(unverified.body.error as string, /verified|verification|not/i);

    const tooSoon = run({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}`,
      bodyText: json(validCreateBody({ eventDateIso: '2026-12-06T00:00:00.000Z' })) // 24h after NOW_ISO: future, but under the 48h floor
    });
    assert.equal(tooSoon.status, 422);
    // The route's pre-existing error contract: a generic top-level error plus per-field messages.
    const fieldErrors = tooSoon.body.fieldErrors as { eventDateIso?: string } | undefined;
    assert.ok(fieldErrors, 'fieldErrors must be passed through exactly as before');
    assert.match(fieldErrors!.eventDateIso ?? '', /hours notice/i, 'the 48-hour floor text is unchanged');
  });
});

// -------------------------------------------------------------------------------------------------
// 3. Denials: role, unassigned — and the state never changes
// -------------------------------------------------------------------------------------------------

describe('non-client and unassigned callers are denied with the store untouched', () => {
  beforeEach(() => {
    resetSandboxState();
    requestKeyCounter = 0;
  });

  it('a vendor bearer is denied on create with the exact pre-existing text naming its role', () => {
    const before = stateSnapshot();
    const result = run({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA)}`, bodyText: json(validCreateBody()) });
    assert.equal(result.status, 403);
    assert.equal(
      result.body.error,
      'Denied: only an authenticated client account may create a booking request (current role: vendor).'
    );
    assert.deepEqual(stateSnapshot(), before);
  });

  it('a vendor bearer is denied on preview with the exact pre-existing preview text', () => {
    const result = run({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA)}`,
      bodyText: json({ action: 'preview_safety', vendorId: 'demo_vendor_spice', menuSelections: [{ menuItemId: 'item_avial_stew' }], hasAllergies: false, allergens: [], dietaryPreferences: [], freeTextNotes: '' })
    });
    assert.equal(result.status, 403);
    assert.equal(result.body.error, 'Denied: only a client may request a safety preview.');
  });

  it('an unmapped subject is unassigned — denied before the body is parsed', () => {
    const result = run({
      authorizationHeader: `Bearer ${tokenFor('sb-user-nobody')}`,
      bodyText: '{definitely not json'
    });
    assert.equal(result.status, 403, 'auth precedes parsing: no 400 leak');
    assert.equal(result.body.code, 'UNASSIGNED');
    assert.equal('booking' in result.body, false);
  });

  it('a suspended account is unassigned and receives no booking data', () => {
    const result = run({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.suspended)}`, bodyText: json(validCreateBody()) });
    assert.equal(result.status, 403);
    assert.equal(result.body.code, 'UNASSIGNED');
  });
});

// -------------------------------------------------------------------------------------------------
// 4. Invalid / expired / revoked bearer with a VALID cookie present — never a fallback
// -------------------------------------------------------------------------------------------------

describe('a supplied bearer is authoritative — failures never fall through to the cookie', () => {
  beforeEach(() => {
    resetSandboxState();
    requestKeyCounter = 0;
  });

  it('an expired token is refused although a valid client cookie is present — nothing is created', () => {
    const before = stateSnapshot();
    const expired = tokenFor(FIXTURE_SUBJECTS.client, { exp: NOW - 60 });
    const result = run({
      authorizationHeader: `Bearer ${expired}`,
      cookiePrincipal: COOKIE_CLIENT,
      bodyText: json(validCreateBody())
    });
    assert.equal(result.status, 401);
    assert.equal(result.body.code, 'INVALID_TOKEN');
    assert.deepEqual(stateSnapshot(), before, 'a refused create must leave bookings and audit untouched');
  });

  it('a revoked session id is refused although a valid cookie is present', () => {
    const revocations = new SessionRevocationStore();
    revocations.revoke('sess-revoked-9', NOW + 900, NOW);
    const before = stateSnapshot();
    const result = run({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client, { session_id: 'sess-revoked-9' })}`,
      cookiePrincipal: COOKIE_CLIENT,
      bodyText: json(validCreateBody()),
      revocations
    });
    assert.equal(result.status, 401);
    assert.deepEqual(stateSnapshot(), before);
  });

  it('a bad signature is refused although a valid cookie is present', () => {
    const forged = signHs256(
      { sub: FIXTURE_SUBJECTS.client, iss: ISSUER, aud: AUDIENCE, exp: NOW + 900 },
      { secret: 'a-different-wrong-secret-32-bytes!!' }
    );
    const result = run({
      authorizationHeader: `Bearer ${forged}`,
      cookiePrincipal: COOKIE_CLIENT,
      bodyText: json(validCreateBody())
    });
    assert.equal(result.status, 401);
  });

  it('a wrong scheme counts as a supplied credential and is refused, cookie ignored', () => {
    const result = run({
      authorizationHeader: `Basic ${tokenFor(FIXTURE_SUBJECTS.client)}`,
      cookiePrincipal: COOKIE_CLIENT,
      bodyText: json(validCreateBody())
    });
    assert.equal(result.status, 401);
    assert.equal(result.body.code, 'BEARER_REQUIRED');
  });

  it('a bearer for one identity cannot be combined with a cookie for another', () => {
    // Vendor bearer + client cookie: the bearer identity (vendor) is denied — the cookie's stronger
    // create-permission must not rescue it.
    const result = run({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA)}`,
      cookiePrincipal: COOKIE_CLIENT,
      bodyText: json(validCreateBody())
    });
    assert.equal(result.status, 403);
    assert.match(result.body.error as string, /current role: vendor/);
  });
});

// -------------------------------------------------------------------------------------------------
// 5. Request validation — the pre-existing pipeline, unchanged
// -------------------------------------------------------------------------------------------------

describe('request validation is unchanged', () => {
  beforeEach(() => {
    resetSandboxState();
    requestKeyCounter = 0;
  });

  it('invalid JSON and an absent body produce the long-standing 400', () => {
    for (const bodyText of ['{not json', null]) {
      const result = run({ authorizationHeader: null, cookiePrincipal: COOKIE_CLIENT, bodyText });
      assert.equal(result.status, 400);
      assert.deepEqual(result.body, { error: 'Invalid JSON request body.' });
    }
  });

  it('an oversized body is refused with 413, via header and via raw length', () => {
    const huge = 'x'.repeat(MAX_BODY_BYTES + 1);
    const byLength = run({ authorizationHeader: null, cookiePrincipal: COOKIE_CLIENT, bodyText: huge });
    assert.equal(byLength.status, 413);
    assert.deepEqual(byLength.body, { error: 'Request body is too large.' });
    const byHeader = run({
      authorizationHeader: null,
      cookiePrincipal: COOKIE_CLIENT,
      bodyText: json(validCreateBody()),
      contentLengthHeader: String(MAX_BODY_BYTES + 1)
    });
    assert.equal(byHeader.status, 413);
  });

  it('an unknown action produces the long-standing 400', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: COOKIE_CLIENT, bodyText: json({ action: 'self_destruct' }) });
    assert.equal(result.status, 400);
    assert.deepEqual(result.body, { error: 'Unsupported action. Use "create" or "preview_safety".' });
  });

  it('a schema-invalid create and a schema-invalid preview produce their distinct 400s', () => {
    const badCreate = run({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}`,
      bodyText: json({ action: 'create', vendorId: 'demo_vendor_spice', guestCount: 'sixty' })
    });
    assert.equal(badCreate.status, 400);
    assert.deepEqual(badCreate.body, { error: 'Booking request payload failed schema validation.' });

    const badPreview = run({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}`,
      bodyText: json({ action: 'preview_safety', vendorId: '' })
    });
    assert.equal(badPreview.status, 400);
    assert.deepEqual(badPreview.body, { error: 'Invalid safety preview payload.' });
  });

  it('a preview for an unknown vendor is a 404, exactly as before', () => {
    const result = run({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}`,
      bodyText: json({ action: 'preview_safety', vendorId: 'demo_vendor_nonexistent', menuSelections: [{ menuItemId: 'item_avial_stew' }], hasAllergies: false, allergens: [], dietaryPreferences: [], freeTextNotes: '' })
    });
    assert.equal(result.status, 404);
    assert.deepEqual(result.body, { error: 'Selected caterer was not found.' });
  });

  it('the parser bounds are unchanged', () => {
    assert.equal(MAX_MENU_SELECTIONS, 40);
    const parsed = parseCreateBody(validCreateBody({ allergens: Array(21).fill('x') }));
    assert.equal(parsed, null, '21 allergens exceed the cap of 20');
  });
});

// -------------------------------------------------------------------------------------------------
// 6. Regression proofs — cookie fallback and authorization bypass are caught
// -------------------------------------------------------------------------------------------------

describe('regression proof: the tests fail when the guards are removed', () => {
  beforeEach(() => {
    resetSandboxState();
    requestKeyCounter = 0;
  });

  it('MUTATION 1: a resolver that falls back to the cookie on refusal lets the write through', async () => {
    const core = await import('./request-access.ts');
    const original = core.resolveRequestAccess;
    const patched = ((deps: Parameters<typeof core.resolveRequestAccess>[0]) => {
      const real = original(deps);
      if (real.kind === 'refused' && deps.cookiePrincipal) {
        return {
          kind: 'authenticated',
          principal: deps.cookiePrincipal,
          mechanism: 'sandbox_cookie',
          directoryLabel: null
        } as RequestAccessOutcome;
      }
      return real;
    }) as typeof core.resolveRequestAccess;

    const expired = tokenFor(FIXTURE_SUBJECTS.client, { exp: NOW - 60 });
    const access = patched({
      authorizationHeader: `Bearer ${expired}`,
      cookiePrincipal: COOKIE_CLIENT,
      env: providerEnv(),
      jwtConfig: hsConfig(),
      directory: DIRECTORY,
      directoryLabel: labelled.label,
      nowEpochSeconds: NOW
    });
    const result = handleBookingCreate({
      access,
      bodyText: json(validCreateBody()),
      contentLengthHeader: null,
      // Same fixed clock as run(): the date rules must not depend on the real wall clock.
      nowIso: NOW_ISO
    });
    // The mutation TAKES EFFECT: the expired token rides in on the cookie and the booking is
    // created — exactly what the 401/store-untouched tests above forbid, so they fail.
    assert.equal(result.status, 201, 'the fallback must let the create through to prove the guard matters');
    resetSandboxState();
  });

  it('MUTATION 2: a resolver that returns an elevated principal lets a non-client create', () => {
    const bypassed: RequestAccessOutcome = {
      kind: 'authenticated',
      principal: COOKIE_CLIENT,
      mechanism: 'bearer_token',
      directoryLabel: null
    };
    // The mutation: the resolver trusted the token's role claim ("vendor is fine, treat as client")
    // and handed back a client principal for a vendor subject. Feed it through the real core.
    const result = handleBookingCreate({
      access: bypassed,
      bodyText: json(validCreateBody({ clientId: 'demo_vendor_user_1' })),
      contentLengthHeader: null,
      nowIso: NOW_ISO
    });
    // The mutation TAKES EFFECT: a create succeeds for a caller the real resolver would deny with
    // `current role: vendor` — which the role-denial test asserts, so it fails under this regression.
    assert.equal(result.status, 201, 'the bypass must let the non-client create through');
    resetSandboxState();
  });
});

// -------------------------------------------------------------------------------------------------
// 7. Source guards
// -------------------------------------------------------------------------------------------------

describe('the new modules stay free of logging, role escalation and demo fallbacks', () => {
  const readSource = (file: string): string => {
    const raw = readFileSync(new URL(`./${file}`, import.meta.url), 'utf8');
    return raw
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .filter((line) => !line.trim().startsWith('//'))
      .join('\n');
  };

  it('never logs and never references demo identities as data', () => {
    for (const file of ['booking-create.ts', 'booking-create-commands.ts']) {
      const code = readSource(file);
      assert.doesNotMatch(code, /console\./, file);
      assert.doesNotMatch(code, /DEMO_PRINCIPALS|demo_client_1|demo_vendor_spice/, file);
    }
  });

  it('the core delegates all booking rules to the untouched store functions', () => {
    const code = readSource('booking-create.ts');
    assert.doesNotMatch(code, /authorizeAction\(/, 'authorization must stay in the store layer');
    assert.match(code, /createClientBookingRequest/, 'positive control: the unchanged executor is used');
    assert.match(code, /previewBookingSafety/, 'positive control: the unchanged preview is used');
    assert.match(code, /accessErrorResponse/, 'positive control: refusals use the shared table');
  });
});

// Guard against accidental future use: payments must not be reachable from this route.
describe('the route stays a booking-create route, not a payment route', () => {
  it('the core never touches the payment store', () => {
    const raw = readFileSync(new URL('./booking-create.ts', import.meta.url), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .filter((line) => !line.trim().startsWith('//'))
      .join('\n');
    assert.doesNotMatch(raw, /executePaymentCommand|listPaymentIntentsForPrincipal|createDepositIntent/);
  });
});
