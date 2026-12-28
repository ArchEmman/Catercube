import { NextResponse } from 'next/server';
import { resolveRequestPrincipal } from '@/lib/request-principal';
import { handleEscalationsRead } from '@/lib/escalations-read';

/**
 * Vendor-response escalation queue.
 *
 * Admin-only by design: it aggregates across catering partners, so exposing it to a vendor, client
 * or field worker would leak the existence and timing of other parties' bookings.
 *
 * ## D-012 (Session 20): bearer-authoritative recognition — fail-closed, no bearer access granted
 *
 * The route is admin-only and no legitimate server-side bearer admin mapping exists (the fixture
 * directory deliberately maps no admin subject; supervisor/field-worker staff mappings exist but
 * are not admin, and elevating them would widen authorization). No fixture admin was added and no
 * token role claim is trusted.
 *
 * The caller is still resolved through the **shared** `resolveRequestPrincipal()` seam, so:
 *
 *   - **Any `Authorization` header is authoritative.** An invalid, expired or revoked bearer is
 *     refused (401) and the session cookie is never read — not on failure, not ever. A deployment
 *     that cannot verify tokens answers 503, cookie untouched. A verified-but-unassigned subject
 *     gets 403 `UNASSIGNED`.
 *   - **No header** → the pre-existing sandbox-cookie flow, byte-identical: same 401 body, same
 *     store-level admin gate, same `{ escalations, policy, isApprovedPolicy, checkedAt }` shape.
 *   - **Authenticated bearer callers are denied by the untouched store gate** (`role !== 'admin'`
 *     → 403 `Denied: only internal operations admin may view the escalation queue.`) because no
 *     directory mapping can produce an admin today. If a production directory ever legitimately
 *     maps staff/admin subjects, this same path admits them with no route change — the decision
 *     stays in the store, never in the credential mechanism.
 *
 * Prerequisite for safe bearer access (D-012): a server-side, production-gated directory mapping
 * staff/admin subjects to the admin principal, with owner-approved role assignment.
 */
export async function GET(request: Request) {
  const access = await resolveRequestPrincipal(request);
  const result = handleEscalationsRead({ access });
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store' }
  });
}
