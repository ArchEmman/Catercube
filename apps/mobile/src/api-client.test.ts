import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  bearerHeader,
  fetchWhoAmI,
  interpretWhoAmI,
  whoAmICopy,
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
