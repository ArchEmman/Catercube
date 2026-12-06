/**
 * D-012 — the POST /api/v1/sandbox/reset decision, as a pure core (Session 24).
 *
 * The route file cannot be imported by `node --test` (`next/server`, `cookies()`), so the decision
 * lives here and the route is a thin wrapper. The sequence is **exactly** what the route has always
 * done, with one change — *who* is resolved:
 *
 *   1. resolve the caller (shared `resolveRequestAccess()` — bearer-authoritative; the cookie is
 *      only read when no `Authorization` header was sent),
 *   2. map a non-authenticated outcome to its refusal (same table as every other bearer route),
 *   3. the **verbatim route-owned admin gate** — unlike the other admin routes, this route's
 *      authorization lived in the route file itself (`role !== 'admin'` → 403); it moved here
 *      byte-identically, still running before any reset,
 *   4. `resetSandboxState()` — the **unchanged** destructive effect: it swaps the process-memory
 *      fixture store for a freshly built one (`globalThis.__catercubeSandboxState =
 *      createFreshState()`). Sandbox-only by construction: no filesystem, no network, no
 *      environment reads, no shared or Production backing store exists — the per-process fixture
 *      store is the only state the system has (recorded limitation), so a reset can never reach
 *      non-sandbox or shared state.
 *
 * Session 24 decision — **fail-closed, no bearer access granted** (the Session-20/23 pattern, third
 * application): the route is a destructive privileged operation and the fixture directory
 * deliberately maps no admin subject. No fixture admin, no trusted token role claims, no elevated
 * role. Authenticated bearer callers are denied by the verbatim admin gate.
 *
 * This file performs **no authorization of its own** beyond the moved route gate, and reaches no
 * mutation other than the single `resetSandboxState()` call.
 */

import type { RequestAccessOutcome } from './request-access.ts';
import { accessErrorResponse } from './request-access.ts';
import { listScopedBookingsForPrincipal, listVendorsForPrincipal, resetSandboxState } from './store.ts';

export interface SandboxResetResponse {
  status: number;
  body: Record<string, unknown>;
}

export interface SandboxResetRequest {
  /** The outcome of the shared resolver for this request. */
  access: RequestAccessOutcome;
}

/**
 * Reset the sandbox fixtures. Pure and synchronous; the route wraps the result in a `NextResponse`
 * with `no-store` — the pre-existing header posture on every response of this route.
 */
export function handleSandboxReset(req: SandboxResetRequest): SandboxResetResponse {
  const { access } = req;

  // ---- 1. Refuse anything that is not an authenticated principal -------------------------
  if (access.kind !== 'authenticated') {
    // No header + no cookie is the route's own long-standing 401 body — byte-identical so the web
    // console sees precisely what it saw before this module existed. Every other refusal comes
    // from the shared, tested table (401 / 403 / 503) and never consults a cookie.
    if (access.kind === 'unauthenticated') {
      return { status: 401, body: { error: 'Authentication required.' } };
    }
    const rejection = accessErrorResponse(access)!;
    return { status: rejection.status, body: rejection.body };
  }

  // ---- 2. The verbatim route-owned admin gate (still before any destructive effect) --------
  if (access.principal.role !== 'admin') {
    return { status: 403, body: { error: 'Denied: only internal admin may reset sandbox fixtures.' } };
  }

  // ---- 3. The unchanged destructive effect: in-process fixtures only -----------------------
  resetSandboxState();

  return {
    status: 200,
    body: {
      ok: true,
      bookings: listScopedBookingsForPrincipal(access.principal),
      vendors: listVendorsForPrincipal(access.principal)
    }
  };
}
