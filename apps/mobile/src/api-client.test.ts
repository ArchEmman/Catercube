import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  bearerHeader,
  bookingsCopy,
  fetchBookings,
  fetchWhoAmI,
  interpretBookings,
  interpretWhoAmI,
  whoAmICopy,
  type BookingsResult,
  type FetchLike
} from './api-client.ts';
import type { StoredSession } from './secure-session.ts';

/**
 * Mocked server responses only — no network, no provider, no credential.
 *
 * The most important assertions in this file are not about status codes: they are that the refresh
 * token can never leave the device, and that an unexpected body is never interpreted as a role.
 */

const SESSION: StoredSession = {
  accessToken: 'access-token-abc123',
  refreshToken: 'refresh-token-SECRET-do-not-send',
  expiresAtMs: 1_700_000_000_000,
  subject: 'sb-user-client-1'
};

const BASE = 'https://console.example.com';

interface Recorded {
  url: string;
  init: { method: string; headers: Record<string, string> };
}

/** Captures every request so the whole outgoing message can be inspected, not just headers. */
function fakeFetch(
  responder: (url: string, init: Recorded['init']) => { ok: boolean; status: number; body?: unknown }
): { fetchImpl: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (url, init) => {
    calls.push({ url, init });
    const result = responder(url, init);
    return {
      ok: result.ok,
      status: result.status,
      json: async () => result.body ?? {}
    };
  };
  return { fetchImpl, calls };
}

// -------------------------------------------------------------------------------------------------
// The refresh token must never leave the device
// -------------------------------------------------------------------------------------------------

describe('only the access token is sent', () => {
  it('builds a bearer header from the access token', () => {
    assert.equal(bearerHeader(SESSION), 'Bearer access-token-abc123');
  });

  it('the bearer header never contains the refresh token', () => {
    assert.doesNotMatch(bearerHeader(SESSION), /refresh-token-SECRET/);
  });

  it('no part of the outgoing request contains the refresh token', async () => {
    const { fetchImpl, calls } = fakeFetch(() => ({ ok: true, status: 200, body: { unassigned: true } }));
    await fetchWhoAmI(SESSION, { baseUrl: BASE, fetchImpl });

    assert.equal(calls.length, 1);
    const serialised = JSON.stringify(calls[0]);
    assert.doesNotMatch(
      serialised,
      /refresh-token-SECRET/,
      'the refresh token must not appear in the URL, headers or body'
    );
    // Positive control: the access token IS there, so the assertion above is meaningful.
    assert.match(serialised, /access-token-abc123/);
  });

  it('sends exactly the authorization and accept headers, nothing else', async () => {
    const { fetchImpl, calls } = fakeFetch(() => ({ ok: true, status: 200, body: { unassigned: true } }));
    await fetchWhoAmI(SESSION, { baseUrl: BASE, fetchImpl });

    const headers = calls[0]!.init.headers;
    assert.deepEqual(Object.keys(headers).sort(), ['accept', 'authorization']);
    assert.equal(headers.authorization, 'Bearer access-token-abc123');
  });

  it('sends no request body at all', async () => {
    const { fetchImpl, calls } = fakeFetch(() => ({ ok: true, status: 200, body: { unassigned: true } }));
    await fetchWhoAmI(SESSION, { baseUrl: BASE, fetchImpl });
    // A body is where a token would most easily leak into a log.
    assert.equal('body' in calls[0]!.init, false);
  });

  it('never puts a token in the URL', async () => {
    const { fetchImpl, calls } = fakeFetch(() => ({ ok: true, status: 200, body: { unassigned: true } }));
    await fetchWhoAmI(SESSION, { baseUrl: BASE, fetchImpl });

    const url = calls[0]!.url;
    assert.equal(url, 'https://console.example.com/api/v1/auth/me');
    assert.doesNotMatch(url, /access-token|refresh-token|\?/);
  });

  it('handles a base URL with a trailing slash without doubling the separator', async () => {
    const { fetchImpl, calls } = fakeFetch(() => ({ ok: true, status: 200, body: { unassigned: true } }));
    await fetchWhoAmI(SESSION, { baseUrl: 'https://console.example.com/', fetchImpl });
    assert.equal(calls[0]!.url, 'https://console.example.com/api/v1/auth/me');
  });
});

// -------------------------------------------------------------------------------------------------
// Assigned
// -------------------------------------------------------------------------------------------------

describe('an assigned principal is passed through unchanged', () => {
  it('returns the server-resolved role and tenant', async () => {
    const { fetchImpl } = fakeFetch(() => ({
      ok: true,
      status: 200,
      body: {
        authenticated: true,
        principal: { id: 'demo_vendor_user_1', name: 'Meera Joshi', role: 'vendor', vendorId: 'demo_vendor_spice' },
        mechanism: 'bearer_token',
        directory: { fixture: true, description: 'Non-production fixture directory.' }
      }
    }));

    const result = await fetchWhoAmI(SESSION, { baseUrl: BASE, fetchImpl });
    assert.equal(result.kind, 'assigned');
    if (result.kind !== 'assigned') return;
    assert.equal(result.principal.role, 'vendor');
    assert.equal(result.principal.vendorId, 'demo_vendor_spice');
    assert.equal(result.fixtureDirectory, true, 'the app must be able to say the mapping is synthetic');
  });

  it('does not add, remove or reinterpret a field', async () => {
    const principal = { id: 'demo_fw_1', name: 'Karthik Rao', role: 'field_worker', assignedBookingIds: ['DEMO-BK-101'] };
    const result = interpretWhoAmI({ principal, directory: { fixture: false } });
    assert.equal(result.kind, 'assigned');
    if (result.kind !== 'assigned') return;
    assert.deepEqual(result.principal, principal);
  });

  it('reports a non-fixture directory as production data', async () => {
    const result = interpretWhoAmI({
      principal: { id: 'real-1', name: 'Real User', role: 'client' },
      directory: { fixture: false }
    });
    assert.equal(result.kind === 'assigned' && result.fixtureDirectory, false);
  });
});

// -------------------------------------------------------------------------------------------------
// Unassigned — the pending-role state
// -------------------------------------------------------------------------------------------------

describe('an unassigned caller stays unassigned', () => {
  it('maps the 200 unassigned body to the unassigned outcome', async () => {
    const { fetchImpl } = fakeFetch(() => ({
      ok: true,
      status: 200,
      body: {
        authenticated: true,
        unassigned: true,
        principal: null,
        reason: 'unknown_or_suspended',
        directory: { fixture: true }
      }
    }));

    const result = await fetchWhoAmI(SESSION, { baseUrl: BASE, fetchImpl });
    assert.equal(result.kind, 'unassigned');
    if (result.kind !== 'unassigned') return;
    assert.equal(result.reason, 'unknown_or_suspended');
  });

  it('treats an unassigned body as unassigned even if it also carries a principal', async () => {
    // Defensive: the server should never send both, but if it did the safe reading is "no access".
    const result = interpretWhoAmI({
      unassigned: true,
      principal: { id: 'x', name: 'X', role: 'admin' }
    });
    assert.equal(result.kind, 'unassigned');
  });

  it('never invents a role for an unassigned caller', () => {
    const result = interpretWhoAmI({ unassigned: true, principal: null, reason: 'unknown_or_suspended' });
    assert.equal(result.kind, 'unassigned');
    assert.equal(JSON.stringify(result).includes('role'), false);
  });

  it('the copy explains the state without implying an error or an account', () => {
    const copy = whoAmICopy({ kind: 'unassigned', reason: 'unknown_or_suspended', fixtureDirectory: true });
    assert.match(copy, /not yet enrolled/i);
    assert.match(copy, /server/i, 'must say the server resolves access');
    assert.doesNotMatch(copy, /error|failed|denied/i);
  });
});

// -------------------------------------------------------------------------------------------------
// Unauthorized
// -------------------------------------------------------------------------------------------------

describe('a refused credential is unauthorized, not a role', () => {
  it('maps 401 to unauthorized', async () => {
    const { fetchImpl } = fakeFetch(() => ({ ok: false, status: 401, body: { error: 'no' } }));
    const result = await fetchWhoAmI(SESSION, { baseUrl: BASE, fetchImpl });
    assert.equal(result.kind, 'unauthorized');
  });

  it('the unauthorized result carries no principal', async () => {
    const { fetchImpl } = fakeFetch(() => ({
      ok: false,
      status: 401,
      // A hostile/buggy server sending a principal with a 401 must not be believed.
      body: { principal: { id: 'admin', name: 'Admin', role: 'admin' } }
    }));
    const result = await fetchWhoAmI(SESSION, { baseUrl: BASE, fetchImpl });
    assert.equal(result.kind, 'unauthorized');
    assert.equal(JSON.stringify(result).includes('admin'), false);
  });
});

// -------------------------------------------------------------------------------------------------
// Unavailable — API down, not configured, malformed
// -------------------------------------------------------------------------------------------------

describe('an unavailable API never becomes an assignment', () => {
  it('maps a transport failure to a retryable unavailable', async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error('network down');
    };
    const result = await fetchWhoAmI(SESSION, { baseUrl: BASE, fetchImpl });
    assert.equal(result.kind, 'unavailable');
    assert.equal(result.kind === 'unavailable' && result.retryable, true);
  });

  it('maps 503 (auth not configured) to unavailable', async () => {
    const { fetchImpl } = fakeFetch(() => ({ ok: false, status: 503, body: {} }));
    const result = await fetchWhoAmI(SESSION, { baseUrl: BASE, fetchImpl });
    assert.equal(result.kind, 'unavailable');
    assert.equal(result.kind === 'unavailable' && result.code, 'AUTH_NOT_CONFIGURED');
  });

  it('marks a 5xx as retryable and a 4xx as not', async () => {
    const server = fakeFetch(() => ({ ok: false, status: 500, body: {} }));
    const client = fakeFetch(() => ({ ok: false, status: 403, body: {} }));

    const a = await fetchWhoAmI(SESSION, { baseUrl: BASE, fetchImpl: server.fetchImpl });
    const b = await fetchWhoAmI(SESSION, { baseUrl: BASE, fetchImpl: client.fetchImpl });
    assert.equal(a.kind === 'unavailable' && a.retryable, true);
    assert.equal(b.kind === 'unavailable' && b.retryable, false);
  });

  it('treats an unparseable 200 as unavailable, never as assigned', async () => {
    const fetchImpl: FetchLike = async () => ({
      ok: true,
      status: 200,
      json: async () => {
        throw new Error('not json');
      }
    });
    const result = await fetchWhoAmI(SESSION, { baseUrl: BASE, fetchImpl });
    assert.equal(result.kind, 'unavailable');
  });

  it('treats an unexpected 200 shape as unavailable, never as assigned', () => {
    for (const body of [
      {},
      { authenticated: true },
      null,
      'yes',
      { principal: {} },
      { principal: { id: 'x' } }, // no name or role
      { principal: { name: 'X', role: 'admin' } } // no id
    ]) {
      const result = interpretWhoAmI(body);
      assert.equal(result.kind, 'unavailable', `body ${JSON.stringify(body)} must not grant access`);
    }
  });

  it('does not read a role from a nested or alternate field', () => {
    // A server bug that puts the role somewhere unexpected must not be trusted.
    const result = interpretWhoAmI({ user: { role: 'admin' }, app_metadata: { role: 'admin' } });
    assert.equal(result.kind, 'unavailable');
  });
});

// -------------------------------------------------------------------------------------------------
// Bookings — GET /api/v1/bookings (role-scoped, server-owned data)
// -------------------------------------------------------------------------------------------------

/** Server bodies mirroring the Session-15 live evidence: what each role's scoped projection returns. */
const BOOKINGS_BODY_CLIENT = {
  principal: { id: 'demo_client_1', name: 'Priya Sharma (Event Host)', role: 'client' },
  bookings: [
    {
      id: 'DEMO-BK-101',
      status: 'REQUESTED',
      guestCount: 120,
      eventDateIso: '2026-12-19T10:00:00.000Z',
      venueSummary: 'Sushant Lok, Sector 43'
    }
  ],
  access: { mechanism: 'bearer_token', directory: { fixture: true } }
};
const BOOKINGS_BODY_VENDOR_A = {
  principal: { id: 'demo_vendor_user_1', role: 'vendor', vendorId: 'demo_vendor_spice' },
  bookings: [
    {
      id: 'DEMO-BK-101',
      status: 'REQUESTED',
      guestCount: 120,
      eventDateIso: '2026-12-19T10:00:00.000Z',
      venueSummary: 'Sushant Lok, Sector 43'
    },
    {
      id: 'DEMO-BK-102',
      status: 'REQUESTED',
      guestCount: 80,
      eventDateIso: '2026-12-20T10:00:00.000Z',
      venueSummary: 'DLF Phase 2'
    }
  ],
  access: { mechanism: 'bearer_token', directory: { fixture: true } }
};
const BOOKINGS_BODY_VENDOR_B = {
  principal: { id: 'demo_vendor_user_2', role: 'vendor', vendorId: 'demo_vendor_coastal' },
  bookings: [],
  access: { mechanism: 'bearer_token', directory: { fixture: true } }
};

describe('the bookings request carries only the access token', () => {
  it('sends exactly authorization + accept, no body, token never in the URL', async () => {
    const { fetchImpl, calls } = fakeFetch(() => ({ ok: true, status: 200, body: BOOKINGS_BODY_CLIENT }));
    await fetchBookings(SESSION, { baseUrl: BASE, fetchImpl });

    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.url, 'https://console.example.com/api/v1/bookings');
    assert.doesNotMatch(calls[0]!.url, /\?/);
    const serialised = JSON.stringify(calls[0]);
    assert.doesNotMatch(serialised, /refresh-token-SECRET/, 'the refresh token must never leave');
    assert.match(serialised, /access-token-abc123/, 'positive control: the access token is sent');
    assert.deepEqual(Object.keys(calls[0]!.init.headers).sort(), ['accept', 'authorization']);
    assert.equal('body' in calls[0]!.init, false);
  });

  it('reads the access token through the same single header builder as /me', () => {
    assert.equal(bearerHeader(SESSION), 'Bearer access-token-abc123');
  });
});

describe('role-scoped results are the server\'s answer, passed through unchanged', () => {
  it('a client sees exactly its own booking, in server order', () => {
    const result = interpretBookings(BOOKINGS_BODY_CLIENT);
    assert.equal(result.kind, 'loaded');
    if (result.kind !== 'loaded') return;
    assert.deepEqual(result.bookings.map((b) => b.id), ['DEMO-BK-101']);
    assert.deepEqual(result.bookings[0], {
      id: 'DEMO-BK-101',
      status: 'REQUESTED',
      guestCount: 120,
      eventDateIso: '2026-12-19T10:00:00.000Z',
      venueSummary: 'Sushant Lok, Sector 43',
      vendorAllergyAckedAtIso: null
    });
    assert.equal(result.fixtureDirectory, true);
  });

  it('a vendor sees exactly the server-projected list (vendor A: two, vendor B: none)', () => {
    const a = interpretBookings(BOOKINGS_BODY_VENDOR_A);
    const b = interpretBookings(BOOKINGS_BODY_VENDOR_B);
    assert.equal(a.kind, 'loaded');
    assert.equal(b.kind, 'loaded');
    if (a.kind !== 'loaded' || b.kind !== 'loaded') return;
    assert.deepEqual(a.bookings.map((x) => x.id), ['DEMO-BK-101', 'DEMO-BK-102'], 'server order kept');
    assert.deepEqual(b.bookings, [], 'cross-tenant absence is the server decision, not a filter');
  });

  it('over HTTP, a mapped client receives its scoped list', async () => {
    const { fetchImpl } = fakeFetch(() => ({ ok: true, status: 200, body: BOOKINGS_BODY_VENDOR_A }));
    const result = await fetchBookings(SESSION, { baseUrl: BASE, fetchImpl });
    assert.equal(result.kind, 'loaded');
    if (result.kind !== 'loaded') return;
    assert.equal(result.bookings.length, 2);
  });

  it('never adds, defaults or reorders a field the server sent (the ack timestamp is the one deliberate guidance field)', () => {
    const result = interpretBookings({
      bookings: [
        {
          id: 'X-1',
          status: 'CLOSED',
          guestCount: 10,
          eventDateIso: '2026-01-01T00:00:00.000Z',
          venueSummary: 'V',
          auditLog: ['server-only-field']
        }
      ]
    });
    assert.equal(result.kind, 'loaded');
    if (result.kind !== 'loaded') return;
    assert.deepEqual(Object.keys(result.bookings[0]!).sort(), [
      'eventDateIso',
      'guestCount',
      'id',
      'status',
      'vendorAllergyAckedAtIso',
      'venueSummary'
    ]);
    assert.equal(result.bookings[0]!.vendorAllergyAckedAtIso, null,
      'a booking without a safety brief gets null, never a guessed value');
  });

  it('drops a malformed item instead of defaulting it into existence', () => {
    const result = interpretBookings({
      bookings: [
        { id: 'GOOD-1', status: 'REQUESTED', guestCount: 5, eventDateIso: '2026-01-01', venueSummary: 'V' },
        { id: 'BAD-1' }, // no status/guestCount/date — must not become a card with "undefined"
        { id: 'BAD-2', status: 'REQUESTED', guestCount: 'many', eventDateIso: '2026-01-02', venueSummary: 'V' },
        'not-an-object'
      ]
    });
    assert.equal(result.kind, 'loaded');
    if (result.kind !== 'loaded') return;
    assert.deepEqual(result.bookings.map((b) => b.id), ['GOOD-1']);
  });

  it('a body with no bookings array is unavailable — never an empty list', () => {
    for (const body of [{}, { bookings: 'nope' }, null, 'x', { principal: { id: 'x' } }]) {
      const result = interpretBookings(body);
      assert.equal(result.kind, 'unavailable', JSON.stringify(body));
    }
  });

  it('an empty array is a real loaded answer (the empty state), not an error', () => {
    const result = interpretBookings({ bookings: [], access: { directory: { fixture: true } } });
    assert.equal(result.kind, 'loaded');
    if (result.kind !== 'loaded') return;
    assert.deepEqual(result.bookings, []);
    assert.equal(result.fixtureDirectory, true);
  });

  it('marks fixture data via the access.directory label the route sends', () => {
    const fixture = interpretBookings(BOOKINGS_BODY_CLIENT);
    const live = interpretBookings({ bookings: [], access: { directory: { fixture: false } } });
    assert.equal(fixture.kind === 'loaded' && fixture.fixtureDirectory, true);
    assert.equal(live.kind === 'loaded' && live.fixtureDirectory, false);
  });
});

describe('denied and broken answers never become booking data', () => {
  it('403 UNASSIGNED is the unassigned outcome with no bookings field at all', async () => {
    const { fetchImpl } = fakeFetch(() => ({
      ok: false,
      status: 403,
      body: { error: 'This account is not enrolled for any events yet.', code: 'UNASSIGNED' }
    }));
    const result = await fetchBookings(SESSION, { baseUrl: BASE, fetchImpl });
    assert.equal(result.kind, 'unassigned');
    assert.equal('bookings' in result, false, 'an unassigned caller must carry no booking data');
    assert.equal(JSON.stringify(result).includes('DEMO-BK'), false);
  });

  it('401 is unauthorized — even if the body tries to include bookings', async () => {
    const { fetchImpl } = fakeFetch(() => ({
      ok: false,
      status: 401,
      body: { error: 'no', bookings: [{ id: 'EVIL', status: 'X', guestCount: 1, eventDateIso: 'z', venueSummary: 'v' }] }
    }));
    const result = await fetchBookings(SESSION, { baseUrl: BASE, fetchImpl });
    assert.equal(result.kind, 'unauthorized');
    assert.equal(JSON.stringify(result).includes('EVIL'), false);
  });

  it('503 and transport failures are retryable-unavailable', async () => {
    const server = fakeFetch(() => ({ ok: false, status: 503, body: {} }));
    const transport: FetchLike = async () => {
      throw new Error('down');
    };
    const a = await fetchBookings(SESSION, { baseUrl: BASE, fetchImpl: server.fetchImpl });
    const b = await fetchBookings(SESSION, { baseUrl: BASE, fetchImpl: transport });
    assert.equal(a.kind === 'unavailable' && a.retryable, true);
    assert.equal(b.kind === 'unavailable' && b.retryable, true);
  });

  it('an unparseable 200 is unavailable, never empty and never populated', async () => {
    const fetchImpl: FetchLike = async () => ({
      ok: true,
      status: 200,
      json: async () => {
        throw new Error('not json');
      }
    });
    const result = await fetchBookings(SESSION, { baseUrl: BASE, fetchImpl });
    assert.equal(result.kind, 'unavailable');
  });
});

describe('the bookings screen copy matches the state it describes', () => {
  it('fixture data is labelled synthetic; live data says live', () => {
    assert.match(bookingsCopy({ kind: 'loaded', bookings: [], fixtureDirectory: true }), /synthetic/i);
    assert.doesNotMatch(bookingsCopy({ kind: 'loaded', bookings: [], fixtureDirectory: false }), /synthetic/i);
  });

  it('unassigned copy promises no data and never blames the user', () => {
    const copy = bookingsCopy({ kind: 'unassigned' });
    assert.match(copy, /not yet enrolled/i);
    assert.doesNotMatch(copy, /error|failed|denied/i);
  });

  it('session-ended copy tells the user what to do', () => {
    assert.match(bookingsCopy({ kind: 'unauthorized', code: 'INVALID_TOKEN' }), /sign in again/i);
  });
});

describe('the bookings client has no synthesis, no fallback, no token leakage', () => {
  const readSource = async (file: string) => {
    const { readFileSync } = await import('node:fs');
    const raw = readFileSync(new URL(`./${file}`, import.meta.url), 'utf8');
    return raw
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .filter((line) => !line.trim().startsWith('//'))
      .join('\n');
  };

  it('contains no fixture booking or identity it could render from memory', async () => {
    const code = await readSource('api-client.ts');
    assert.doesNotMatch(code, /DEMO-BK|demo_client|demo_vendor|DEMO_PRINCIPALS/, 'no fixture data in source');
    assert.match(code, /api\/v1\/bookings/, 'positive control: real request code exists');
  });

  it('never references the refresh token and never logs', async () => {
    const code = await readSource('api-client.ts');
    assert.doesNotMatch(code, /\.refreshToken/);
    assert.doesNotMatch(code, /console\./);
  });

  it('every outcome producer is in one of the two closed outcome sets', async () => {
    const code = await readSource('api-client.ts');
    // No other `kind:` may appear beyond the documented read outcomes and the Session-21 write
    // outcomes (BookingActionOutcome): one closed set per route family, nothing open-ended.
    const kinds = [...code.matchAll(/kind:\s*'([a-z_]+)'/g)].map((m) => m[1]);
    const allowed = new Set([
      // BookingsResult / WhoAmIResult (reads)
      'assigned', 'unassigned', 'unauthorized', 'unavailable', 'refused', 'loaded', 'unauthenticated',
      // BookingActionOutcome (writes)
      'succeeded', 'forbidden', 'invalidTransition', 'rejected', 'notFound', 'ambiguous'
    ]);
    for (const k of kinds) {
      assert.ok(allowed.has(k!), `unexpected outcome kind: ${k}`);
    }
  });
});

// -------------------------------------------------------------------------------------------------
// The shell must read the session itself, so a caller cannot supply a token
// -------------------------------------------------------------------------------------------------

describe('the shell asks the server with the stored session, not a caller-supplied token', () => {
  it('returns null when no API is configured, so the UI stays on pending-role', async () => {
    const { createSessionShell } = await import('./session-shell.ts');
    const { SecureSessionManager } = await import('./secure-session.ts');
    const { initialSignInState } = await import('./signin-flow.ts');
    void initialSignInState;

    const store = {
      data: new Map<string, string>(),
      async getItemAsync(k: string) {
        return this.data.get(k) ?? null;
      },
      async setItemAsync(k: string, v: string) {
        this.data.set(k, v);
      },
      async deleteItemAsync(k: string) {
        this.data.delete(k);
      }
    };
    const manager = new SecureSessionManager({
      store,
      provider: {
        async refresh() {
          return { ok: false as const, reason: 'revoked' as const };
        },
        async signOut() {
          return { ok: true };
        },
        async getSubject() {
          return null;
        }
      }
    });
    const shell = createSessionShell({ manager, provider: null, now: () => 0 });

    assert.equal(await shell.resolvePrincipal(), null, 'no API means no answer, not a guess');
  });

  it('reports unauthorized when the session has vanished before the call', async () => {
    const { createSessionShell } = await import('./session-shell.ts');
    const store = {
      data: new Map<string, string>(),
      async getItemAsync() {
        return null;
      },
      async setItemAsync() {},
      async deleteItemAsync() {}
    };
    const manager = {
      async restore() {
        return { status: 'signed_out' as const };
      },
      async save() {},
      async signOut() {
        return { cleared: true as const, revoked: true };
      },
      async load() {
        return null;
      }
    };
    const shell = createSessionShell({
      manager,
      provider: null,
      now: () => 0,
      api: { baseUrl: 'https://console.example.com' }
    });
    void store;

    const result = await shell.resolvePrincipal();
    assert.equal(result?.kind, 'unauthorized');
  });

  it('sends only the access token from the stored session it read', async () => {
    const { createSessionShell } = await import('./session-shell.ts');
    const calls: Array<{ headers: Record<string, string> }> = [];
    const manager = {
      async restore() {
        return { status: 'signed_out' as const };
      },
      async save() {},
      async signOut() {
        return { cleared: true as const, revoked: true };
      },
      async load() {
        return SESSION;
      }
    };
    const shell = createSessionShell({
      manager,
      provider: null,
      now: () => 0,
      api: {
        baseUrl: 'https://console.example.com',
        fetchImpl: async (_url, init) => {
          calls.push({ headers: init.headers });
          return {
            ok: true,
            status: 200,
            json: async () => ({ unassigned: true, reason: 'unknown_or_suspended' })
          };
        }
      }
    });

    const result = await shell.resolvePrincipal();
    assert.equal(result?.kind, 'unassigned');
    assert.equal(calls[0]!.headers.authorization, 'Bearer access-token-abc123');
    assert.doesNotMatch(JSON.stringify(calls[0]), /refresh-token-SECRET/);
  });
});

describe('the shell fetches bookings with the stored session it reads itself', () => {
  it('returns null when no API is configured — no request, no guess', async () => {
    const { createSessionShell } = await import('./session-shell.ts');
    const manager = {
      async restore() {
        return { status: 'signed_out' as const };
      },
      async save() {},
      async signOut() {
        return { cleared: true as const, revoked: true };
      },
      async load() {
        return SESSION;
      }
    };
    const shell = createSessionShell({ manager, provider: null, now: () => 0 });
    assert.equal(await shell.fetchBookings(), null);
  });

  it('reports unauthorized when the session has vanished before the call', async () => {
    const { createSessionShell } = await import('./session-shell.ts');
    const manager = {
      async restore() {
        return { status: 'signed_out' as const };
      },
      async save() {},
      async signOut() {
        return { cleared: true as const, revoked: true };
      },
      async load() {
        return null;
      }
    };
    const shell = createSessionShell({
      manager,
      provider: null,
      now: () => 0,
      api: { baseUrl: 'https://console.example.com' }
    });
    const result = await shell.fetchBookings();
    assert.equal(result?.kind, 'unauthorized');
  });

  it('sends the stored access token and no refresh token, over the real request path', async () => {
    const { createSessionShell } = await import('./session-shell.ts');
    const calls: Array<{ headers: Record<string, string> }> = [];
    const manager = {
      async restore() {
        return { status: 'signed_out' as const };
      },
      async save() {},
      async signOut() {
        return { cleared: true as const, revoked: true };
      },
      async load() {
        return SESSION;
      }
    };
    const shell = createSessionShell({
      manager,
      provider: null,
      now: () => 0,
      api: {
        baseUrl: 'https://console.example.com',
        fetchImpl: async (_url, init) => {
          calls.push({ headers: init.headers });
          return { ok: true, status: 200, json: async () => BOOKINGS_BODY_CLIENT };
        }
      }
    });

    const result = await shell.fetchBookings();
    assert.equal(result?.kind, 'loaded');
    assert.equal(calls[0]!.headers.authorization, 'Bearer access-token-abc123');
    assert.doesNotMatch(JSON.stringify(calls[0]), /refresh-token-SECRET/);
  });
});

// -------------------------------------------------------------------------------------------------
// Source guards
// -------------------------------------------------------------------------------------------------

describe('the API client contains no fallback and no role inference', () => {
  const readSource = async (file: string) => {
    const { readFileSync } = await import('node:fs');
    const raw = readFileSync(new URL(`./${file}`, import.meta.url), 'utf8');
    // Strip comments so prose cannot satisfy a guard.
    return raw
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .filter((line) => !line.trim().startsWith('//'))
      .join('\n');
  };

  it('never references a demo identity as a fallback', async () => {
    const code = await readSource('api-client.ts');
    assert.doesNotMatch(code, /DEMO_PRINCIPALS|demo_identity|selectPrincipal|fixturePrincipal/i);
    // Positive control: the file must contain real request code.
    assert.match(code, /authorization/);
  });

  it('never derives a role from anything but the server response', async () => {
    const code = await readSource('api-client.ts');
    // No hardcoded default role, and no role chosen by branch.
    assert.doesNotMatch(code, /role\s*[:=]\s*['"](admin|client|vendor|supervisor|field_worker)['"]/);
    // Positive control against the real expression: the role is copied out of the parsed server body
    // (`p` is `principal` narrowed to a record), never chosen locally.
    assert.match(code, /role:\s*p\.role/, 'the role must be copied from the server payload');
    assert.match(code, /typeof p\.role === 'string'/);
  });

  it('never logs a token', async () => {
    const code = await readSource('api-client.ts');
    assert.doesNotMatch(code, /console\.(log|info|warn|error|debug)/);
  });

  it('never reads the refresh token', async () => {
    const code = await readSource('api-client.ts');
    // `StoredSession` is passed whole, so this is the guard that matters.
    assert.doesNotMatch(code, /\.refreshToken/, 'the client must not touch the refresh token');
    assert.match(code, /\.accessToken/, 'positive control: it does read the access token');
  });
});
