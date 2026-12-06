/**
 * D-012 — the POST /api/v1/bookings/[id]/payments decision, as a pure core (Session 22).
 *
 * The route file cannot be imported by `node --test` (`next/server`), so the decision lives here
 * and the route is a thin wrapper. The sequence is **exactly** what the route has always done,
 * with one change — *who* is resolved:
 *
 *   1. resolve the caller (shared `resolveRequestAccess()` — bearer-authoritative; the cookie is
 *      only read when no `Authorization` header was sent),
 *   2. map a non-authenticated outcome to its refusal (same table as every other bearer route),
 *   3. parse the body (same 400s, same texts, same strict parsers as before — see
 *      `payments-commands.ts`, moved verbatim from the route),
 *   4. `executePaymentCommand()` — the **unchanged** write logic: `authorizePaymentAction()`
 *      (owning client initiates deposits; admin applies events and refunds; vendor/field/supervisor
 *      roles never touch payment state), the server-computed amount, the purpose-scoped
 *      idempotency key, the `isSandboxOnly` provider invariant, and the simulation branding.
 *
 * **Simulation-only, verified before this slice changed anything:** the only provider
 * implementation is the in-process synthetic double, the core refuses any provider not branded
 * `isSandboxOnly: true`, no network primitive is reachable from this chain, and every outcome
 * carries the simulation notice. This file adds no gateway call, no live-charge path, no provider
 * configuration, and no Production flag.
 *
 * This file performs **no authorization and no pricing of its own**: it never reads an actor, role,
 * tenant, booking scope, or amount from the body beyond what the verbatim parser passes through,
 * and the store compares any claimed amount against the server quote (tamper detection only).
 */

import { PAYMENT_SIMULATION_NOTICE } from '@catercube/core';
import type { RequestAccessOutcome } from './request-access.ts';
import { accessErrorResponse } from './request-access.ts';
import { executePaymentCommand } from './store.ts';
import { parseCommandPayload } from './payments-commands.ts';

export interface PaymentWriteResponse {
  status: number;
  body: Record<string, unknown>;
}

export interface PaymentWriteRequest {
  bookingId: string;
  /** The outcome of the shared resolver for this request. */
  access: RequestAccessOutcome;
  /**
   * The raw request body text, or `null` when the body is absent. JSON parsing happens here so the
   * 400 text and ordering (auth before parse) stay exactly as the route always behaved.
   */
  bodyText: string | null;
  /** Injectable clock for deterministic tests. Production uses the store's default. */
  nowIso?: string;
}

/**
 * Execute one sandbox payment command. Pure and synchronous; the route wraps the result in a
 * `NextResponse` with `no-store`.
 */
export function handlePaymentWrite(req: PaymentWriteRequest): PaymentWriteResponse {
  const { access, bookingId } = req;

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

  // ---- 2. Parse the body exactly as before (auth still precedes parsing) ------------------
  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(req.bodyText ?? '');
  } catch {
    return { status: 400, body: { error: 'Invalid JSON request body.' } };
  }
  const parsed = parseCommandPayload(parsedRaw);
  if (!parsed) {
    return { status: 400, body: { error: 'Invalid payment command schema.' } };
  }

  // ---- 3. Execute the unchanged sandbox command with the server-resolved principal --------
  // `executePaymentCommand` owns everything security-relevant and is untouched:
  //   - `authorizePaymentAction()` (owning client deposits, admin events/refunds, nobody else),
  //   - the server-computed amount from the booking's quote snapshot,
  //   - the purpose-scoped idempotency key and the no-double-collect invariant,
  //   - the `isSandboxOnly` provider invariant (no real provider can be injected),
  //   - the simulation notice on every outcome.
  const outcome = executePaymentCommand(bookingId, access.principal, parsed, req.nowIso);
  if (!outcome.ok) {
    return {
      status: outcome.statusHttp,
      body: {
        error: outcome.error,
        simulation: true,
        simulationNotice: outcome.simulationNotice ?? PAYMENT_SIMULATION_NOTICE
      }
    };
  }

  return {
    status: 200,
    body: {
      simulation: true,
      simulationNotice: PAYMENT_SIMULATION_NOTICE,
      outcome: outcome.outcome,
      booking: outcome.booking,
      intent: outcome.intent
    }
  };
}
