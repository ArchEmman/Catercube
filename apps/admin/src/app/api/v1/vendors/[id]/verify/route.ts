import { NextResponse } from 'next/server';
import { resolveRequestPrincipal } from '@/lib/request-principal';
import { handleVendorVerify } from '@/lib/vendor-verify';

/**
 * POST /api/v1/vendors/[id]/verify — record a vendor verification decision (status + evidence note).
 *
 * Privileged vendor-verification write: the verification status gates which caterers may receive
 * bookings, so this route is admin-only by design. Admin-only aggregation of trust decisions is
 * exactly what the store's `updateVendorVerificationByAdmin()` enforces (defence in depth).
 *
 * ## D-012 (Session 23): bearer-authoritative recognition — fail-closed, no bearer access granted
 *
 * The route is admin-only and no legitimate server-side bearer admin mapping exists (the fixture
 * directory deliberately maps no admin subject; no token role claim is trusted). No fixture admin
 * was added and no authorization was widened — the same fail-closed outcome as the escalations
 * investigation (Session 20).
 *
 * The caller is still resolved through the **shared** `resolveRequestPrincipal()` seam, so:
 *
 *   - **Any `Authorization` header is authoritative.** An invalid, expired or revoked bearer is
 *     refused (401) and the session cookie is never read — not on failure, not ever. A deployment
 *     that cannot verify tokens answers 503, cookie untouched. A verified-but-unassigned subject
 *     gets 403 `UNASSIGNED` before the body is parsed.
 *   - **No header** → the pre-existing sandbox-cookie flow, byte-identical: same 401 body, same 400
 *     texts, same store denial, same `{ vendor }` 200 shape, and — as always on this route — no
 *     cache headers.
 *   - **Authenticated bearer callers are denied by the untouched store admin gate** (403
 *     `Denied: only internal admin may modify vendor verification status.`) because no directory
 *     mapping can produce an admin today. If a production directory ever legitimately maps
 *     staff/admin subjects, this same path admits them with no route change — the decision stays
 *     in the store, never in the credential mechanism.
 *
 * The decision sequence lives in `@/lib/vendor-verify` (unit-tested); this file only extracts the
 * request pieces and wraps the response.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const access = await resolveRequestPrincipal(request);
  const { id } = await context.params;

  let bodyText: string | null = null;
  try {
    bodyText = await request.text();
  } catch {
    bodyText = null;
  }

  const result = handleVendorVerify({ vendorId: id, access, bodyText });
  return NextResponse.json(result.body, { status: result.status });
}
