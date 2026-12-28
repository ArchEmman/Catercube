# Session 6 plan — payment sandbox vertical slice

**Branch:** `arena/93c462e8-catercube` · **HEAD at start:** `171e095` (clean, in sync) · **`main`:** `7fcb98d` untouched

## What already exists (inspected, not assumed)

| Finding | Evidence |
| --- | --- |
| `PaymentStatus` is a **display-only label** | `packages/core/src/types.ts` union of 4 `*_SANDBOX` values |
| It is **never mutated** by any code path | grep: only read in `authz.ts:188` (projection) and rendered raw in `page.tsx:862` |
| There is **no** provider port, adapter, webhook handler, or idempotency for payments | grep for `PaymentProvider`/`webhook`/`idempoten` finds only booking-creation idempotency |
| Quote money is computed and immutable per booking | `quoteSnapshot` with `clientTotalPaise`, `depositDuePaise`, `currency: 'INR'` |
| Authorization is deny-by-default with explicit scopes | `BookingAction` union + `authorizeAction` |
| Mutations append an `AuditEvent` and return a new record | `booking.ts` `{ ok, booking }` / `{ ok: false, error }` |
| Commercial terms are **not approved** | `D-006` (rates/taxes/deposits/refunds) and `D-007` (provider) explicitly open |
| No exhaustive switch over `PaymentStatus` exists | only `page.tsx` prints it, so adding values cannot break a switch |

## Decision to extend, not duplicate

The existing `PaymentStatus` union and `quoteSnapshot` money fields are the payment boundary. This slice
**extends** them with an explicit pending/failed outcome and an append-only payment event log. It does
**not** add a parallel "Payment" model, and it does **not** rename existing sandbox values (that would
churn fixtures and records for no benefit).

## Scope of this slice (deliberately small)

`packages/core/src/payments.ts` — pure, clock-injected:

1. **Provider port** `SandboxPaymentProvider` with an explicit `isSandboxOnly: true` brand, so a
   production provider can never be silently substituted for it. Test-only adapter
   `createSyntheticSandboxProvider()`.
2. **Server-side binding**: every intent and every provider event carries `bookingId`, `amountPaise`,
   `currency`. Mismatched amount, currency or booking is **rejected**, not reconciled silently.
3. **Idempotency**: `payment:{bookingId}:{purpose}` dedupe keys; replaying a create returns the original
   intent. Event dedupe by `providerEventId`.
4. **Out-of-order/replay handling**: an event older than the last applied one is ignored as
   `stale_ignored`; a terminal event is not overwritten by a later conflicting one.
5. **State machine**: `QUOTE_ONLY_SANDBOX → DEPOSIT_PENDING_SANDBOX → DEPOSIT_RECORDED_SANDBOX`
   plus `DEPOSIT_FAILED_SANDBOX` on failure; refund path `REFUND_PENDING_SANDBOX → REFUNDED_SANDBOX`.
6. **Authorization**: new scopes `payment:read`, `payment:initiate_deposit`, `payment:refund`. Clients
   pay only their own booking; vendors and field crew get **nothing**; admin may refund.
7. **Honest labelling**: results carry `isSimulation: true` and a `SIMULATION_NOTICE` string so no
   consumer, UI or report can present a synthetic result as a real payment or settlement.

## Explicitly out of scope

Provider selection, fees, settlement, custody, tax treatment, real webhooks, card data, KYC, and any
live capture. No card fields are added anywhere. `D-006`/`D-007` stay open and are reported as
owner decisions with researched options.

## Acceptance checks

- Amount/currency/booking binding rejected on mismatch (server-side, not UI-side).
- Duplicate create → same intent id, no second charge.
- Replayed event → applied once; duplicate event id → no-op.
- Out-of-order event → `stale_ignored`, state unchanged.
- Failure → `DEPOSIT_FAILED_SANDBOX`, retry allowed.
- Refund: admin-only; client/vendor/field/supervisor denied.
- Cross-booking: a client cannot pay or refund another client's booking.
- Every result carries `isSimulation: true`.
- typecheck, tests, build, audit all green.
