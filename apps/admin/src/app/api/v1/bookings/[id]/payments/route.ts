import { NextResponse } from 'next/server';
import { resolveRequestPrincipal } from '@/lib/request-principal';
import { handlePaymentsRead } from '@/lib/payments-read';
import { handlePaymentWrite } from '@/lib/payments-write';

function noStore(body: unknown, status: number): NextResponse {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

/**
 * GET /api/v1/bookings/[id]/payments — the sandbox payment intents for one booking.
 *
 * ## D-012 (Session 19): bearer-authoritative authentication (read-only slice)
 *
 * The caller is resolved through the **shared** `resolveRequestPrincipal()` seam, exactly like the
 * other bearer routes:
 *
 *   - **Any `Authorization` header is authoritative.** An invalid, expired or revoked bearer is
 *     refused (401) and the session cookie is never read — not on failure, not ever. A deployment
 *     that cannot verify tokens answers 503, cookie untouched. A verified-but-unassigned subject
 *     gets 403 `UNASSIGNED` with no booking or payment data.
 *   - **No header** → the pre-existing sandbox-cookie flow, byte-identical: same 401 body, same
 *     404 masking, same response shape (`{ simulation, simulationNotice, intents }`).
 *   - The principal — role, tenant, assignment — is resolved **server-side**; object scope stays in
 *     the untouched store (`projectBookingForPrincipal()` / `booking:read`), so cross-tenant and
 *     unassociated callers get the same 404 as a missing booking — no existence leak, no payment
 *     data on any denial.
 *
 * This slice is **read-only**: the GET decision lives in `@/lib/payments-read` (unit-tested) and
 * never touches a payment command. `POST` on this route (charge simulation) keeps its cookie-only
 * flow and is deliberately unchanged.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const access = await resolveRequestPrincipal(request);
  const { id } = await context.params;

  const result = handlePaymentsRead({ bookingId: id, access });
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store' }
  });
}

/**
 * POST /api/v1/bookings/[id]/payments — sandbox payment commands (`initiate_deposit`,
 * `initiate_refund`, `apply_event`).
 *
 * ## D-012 (Session 22): bearer-authoritative authentication (simulation-only write)
 *
 * **Simulation-only, verified before this slice was allowed to change anything:** the only payment
 * provider implementation is `createSyntheticSandboxProvider()` — an in-process double whose
 * reference is a deterministic string ("no randomness, no network, no secret") — and the core
 * **refuses any provider not branded `isSandboxOnly: true`**. No network primitive is reachable
 * from this route, no provider/gateway configuration exists, and every outcome carries the
 * simulation notice. There is no live-charge path to reach.
 *
 * The caller is resolved through the **shared** `resolveRequestPrincipal()` seam:
 *
 *   - **Any `Authorization` header is authoritative.** An invalid, expired or revoked bearer is
 *     refused (401) and the session cookie is never read — not on failure, not ever. A deployment
 *     that cannot verify tokens answers 503, cookie untouched. A verified-but-unassigned subject
 *     gets 403 `UNASSIGNED` before the body is parsed.
 *   - **No header** → the pre-existing sandbox-cookie flow, byte-identical: same 401 body, same
 *     400 parse texts, same `{ error, simulation, simulationNotice }` denial and
 *     `{ simulation, simulationNotice, outcome, booking, intent }` success shapes.
 *   - The principal — role, tenant, booking scope — is resolved **server-side**; amount
 *     calculation, the purpose-scoped idempotency key, and payment-state transitions stay in the
 *     untouched store/core. A client's `claimedAmountPaise`/`claimedCurrency` are used only to
 *     DETECT tampering (the store compares them against the server quote and rejects mismatches);
 *     actor/role/tenant/assignment fields are dropped by the verbatim parser.
 *
 * The decision sequence lives in `@/lib/payments-write` (unit-tested); the parsers moved verbatim
 * to `@/lib/payments-commands`. No gateway/provider call, no live-charge path, no mobile payment
 * UI, and no Production flag was added — the sandbox gate and `D-006`/`D-007` posture are
 * unchanged.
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

  const result = handlePaymentWrite({ bookingId: id, access, bodyText });
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store' }
  });
}
