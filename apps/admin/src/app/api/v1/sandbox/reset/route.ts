import { NextResponse } from 'next/server';
import { resolveRequestPrincipal } from '@/lib/request-principal';
import { handleSandboxReset } from '@/lib/sandbox-reset';

/**
 * POST /api/v1/sandbox/reset — restore the sandbox fixtures.
 *
 * A **destructive privileged operation**: it swaps the process-memory fixture store for a freshly
 * built one. Sandbox-only by construction — the store touches no filesystem, no network and no
 * shared or Production backing store (the per-process fixture store is the only state the system
 * has, a recorded limitation) — and admin-only by design. It is deliberately a separate route so a
 * client can never reach fixture state by choosing an "action" value.
 *
 * ## D-012 (Session 24): bearer-authoritative recognition — fail-closed, no bearer access granted
 *
 * The route is a destructive privileged operation and no legitimate server-side bearer admin
 * mapping exists (the fixture directory deliberately maps no admin subject; no token role claim is
 * trusted). No fixture admin was added and no authorization was widened — the same fail-closed
 * outcome as the escalations (S20) and vendor-verify (S23) investigations.
 *
 * The caller is still resolved through the **shared** `resolveRequestPrincipal()` seam, so:
 *
 *   - **Any `Authorization` header is authoritative.** An invalid, expired or revoked bearer is
 *     refused (401) and the session cookie is never read — not on failure, not ever. A deployment
 *     that cannot verify tokens answers 503, cookie untouched. A verified-but-unassigned subject
 *     gets 403 `UNASSIGNED` before anything happens.
 *   - **No header** → the pre-existing sandbox-cookie flow, byte-identical: same 401 body, same
 *     route-owned admin gate (moved verbatim into `@/lib/sandbox-reset`), same
 *     `{ ok, bookings, vendors }` shape and `no-store` header.
 *   - **Authenticated bearer callers are denied by the verbatim admin gate** (403
 *     `Denied: only internal admin may reset sandbox fixtures.`) because no directory mapping can
 *     produce an admin today. If a production directory ever legitimately maps staff/admin
 *     subjects, this same path admits them with no route change.
 *
 * Every denial leaves the entire resettable state byte-unchanged — a refused caller must never
 * trigger the destructive effect.
 */
export async function POST(request: Request) {
  const access = await resolveRequestPrincipal(request);
  const result = handleSandboxReset({ access });
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store' }
  });
}
