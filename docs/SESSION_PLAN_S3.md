# Session 3 task plan — client booking creation vertical slice

**Selected roadmap slice (Gate 2/3):** A client can create a catering booking request from a verified
partner caterer, with server-computed pricing, structured allergy capture, deterministic safety
ambiguity detection, menu/allergen conflict acknowledgement, terms acknowledgement, idempotent
submission, and server-enforced authorization. End-to-end: `@catercube/core` rule engine →
`apps/admin` `/api/v1/bookings` POST → authenticated console UI → negative security tests → live HTTP
verification.

## Why this slice
Session 2 completed vendor decision, operations assignment, field stages, equipment return, and
supervisor closeout against **fixture** bookings only. No client could ever create the booking that
drives that loop, so the product's primary journey was not reachable. This slice makes the loop
reachable starting from a real client request.

## Acceptance criteria
1. `createBookingRequest()` in `@catercube/core`:
   - never trusts client-submitted prices; menu subtotal is recomputed from the vendor catalog;
   - rejects non-client principals and spoofed `clientId` (403);
   - rejects unverified vendors, invalid/foreign menu items, unknown customizations, guest counts
     outside vendor min/max, event dates inside the vendor lead time, missing venue, unaccepted or
     stale terms (422 with field-level errors);
   - rejects `hasAllergies: true` without at least one structured allergen, and unknown allergen
     labels (422 — free text alone is never sufficient);
   - flags ambiguity/conflicts deterministically without ever claiming allergen-free safety
     (allergy denied in free text, undeclared allergen mentioned in free text, declared/flag
     mismatch);
   - requires explicit acknowledgement when a selected dish declares an allergen that matches the
     client's declared allergens, and records that acknowledgement in the audit trail;
   - stores an immutable quote snapshot and an append-only creation audit event;
   - is idempotent per client-supplied request key (repeat submission returns the original booking,
     `created: false`).
2. `POST /api/v1/bookings` creates the request for the authenticated client session, returns
   `401`/`403`/`422`/`429` honestly, and never accepts a client-supplied price or identity.
   Sandbox fixture reset moves to `POST /api/v1/sandbox/reset` (admin only).
3. Console UI: client-role "New event request" flow with live server-mirroring quote preview,
   safety flags, conflict acknowledgement, field-level errors, pending/submitting state, and a
   post-submit jump to the created booking. Empty/loading/error states remain intact.
4. Safety flags are visible to the vendor and field team in the booking detail view.
5. Tests: new core tests + new admin store tests (allowed and denied paths, capacity, lead time,
   allergen conflicts, idempotency, rate limiting, cross-tenant read denial).
6. `npm run typecheck`, `npm test`, `npm run build`, `npm audit` pass; live HTTP verification
   recorded in `docs/PROGRESS.md`.

## Explicitly out of scope this session (recorded, not silently dropped)
- Persistent database (`DATABASE_URL` not provisioned) — in-memory sandbox state remains, with the
  store boundary kept narrow so a repository swap is a contained change.
- `PaymentProvider` / `PrivateMediaStore` adapters — depend on `D-006`/`D-007`.
- Mobile-to-API wiring — needs an approved mobile session-token design (cookie sessions are
  browser-only). Recorded as an open decision for the next session.
- Any real rates, GST treatment, refund/cancellation rules, or legal terms. The acknowledgement text
  states plainly that commercial and legal terms are not yet approved.
