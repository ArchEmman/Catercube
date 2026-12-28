# CaterCube product specification (discovery draft)

**State:** Draft assembled from the owner-supplied brief; not approved for implementation. Resolve items marked **Owner decision required** before locking architecture, scope, payment/legal flows, or production release.

> **Payment flow update (2026-12-04, `D-021`) — supersedes the ordering in `D-020` A5.** Checkout is
> initiated **before** caterer and field-team capacity review. After payment the order is
> **`PENDING REVIEW`**, explicitly **not confirmed**. If capacity is unavailable or CaterCube cannot
> fulfil, the customer is **refunded**. **A successful checkout must never be rendered as a confirmed
> booking.** Product intent pending CA/legal review.
>
> **Product direction update (2026-12-04, `D-020`).** The owner/board confirmed: **nationwide India launch intent, English first, public access**; **Swiggy as broad UX inspiration only** (no integration/copying/brand imitation); the **intended caterer↔customer contract with a single CaterCube-collected checkout and later caterer settlement** — *pending CA/legal validation*; **at least 48 hours' advance booking**; **refund if CaterCube fails to deliver a confirmed booking** (amount/timing/exceptions still undecided); and a **customer-facing, auditable charge breakdown** (exact rates and terms deferred). These are confirmed *intent*. The legal/tax/operational facts behind them are **not** validated, and **coverage/capacity remain unresolved**.

## Product vision
A one-stop event-services platform, beginning with catering. It combines booking and menu choice with company-controlled logistics, serving, supervision, event-stage traceability, equipment return, food-safety information, support, and reviews. Later service categories should plug into shared booking, payments, communication, reviews, and support without destabilizing catering.

## Target user and value hypothesis
- **Primary:** hosts planning weddings, birthdays, corporate functions, house events, festivals, and other gatherings.
- **Other users:** caterers/hotels, company drivers and serving teams, supervisors, internal operations/admin.
- **Value hypothesis:** one accountable service coordinates food, delivery, serving, reusable equipment, and proof, with clearer allergy handling than a basic catering directory.
- **Market direction (confirmed, `D-020`):** nationwide India intent, English first, publicly accessible. **Nationwide intent is not a coverage claim** — there is no serviceable-area matrix and no approved capacity limit (`D-005`).
- **Validation needed:** buyer segment, actual operating model, supply and field capacity per location, competitor/customer research, and commercial assumptions.

## Core journey (from the supplied brief)
1. Discover/filter caterers by cuisine, budget, veg/non-veg, rating, location, and capacity. **A caterer appearing in a list is not proof of availability for a specific date.** Availability may only be shown once both the caterer *and* CaterCube's field team are verified as having capacity for that location and date; otherwise the screen must say "request", not "available".
2. Review vendor profile, menus, photos, ratings, and verified hygiene/license information (only if actually verified).
3. Select dishes, event guest count, preparation customizations, and dietary/allergy instructions.
4. Enter event date/time, venue, contact, and clear price/payment/cancellation terms. **Events must be at least 48 hours out** (`D-020`); the floor is enforced server-side and a caterer's own longer lead time still applies.
5. **Pay for the order (`D-021`).** Checkout happens **before** anyone has verified capacity. The
   customer must be told, at the point of payment, that paying does not confirm the booking.
6. **Order enters `PENDING REVIEW`.** CaterCube then checks caterer capacity and its own field-team
   capacity for that venue and date. The customer sees a review state — never a confirmed booking.
7. **Review resolves.** If capacity is available and CaterCube can fulfil, the order is confirmed by
   normal vendor acceptance + operations assignment. If capacity is unavailable or CaterCube cannot
   fulfil, the customer is **refunded**.
8. Vendor reviews the requirements and explicitly acknowledges safety/allergy instructions before accepting.
9. Vendor prepares and marks ready; operations assigns a vehicle, field team, and supervisor.
10. Staff record pickup and load/equipment checks; client sees truthful status updates.
11. Staff record arrival, setup/serving, relevant photos/evidence, issues, and inventory return; supervisors sign off.
12. Close with report/invoice, an **itemised and auditable charge breakdown** (`D-020` A6 — line items and rates still deferred to `D-006`), support/dispute path, and separate ratings for vendor and CaterCube team.

## Roles and access boundaries
- Client: own profile, addresses, bookings, payment records, allowed event records, support, reviews.
- Vendor: only assigned/owned catalog, availability, incoming orders, safety instructions, order status, payouts, reviews.
- Field worker: only assigned jobs and minimum necessary event/contact/allergy information; assigned checklists and incident reporting.
- Supervisor: assigned jobs, team, verification/sign-off, evidence and incidents.
- Admin/operations: scoped operational views and explicit privileged actions; sensitive access should be logged and minimized.

**Open:** one role-based app versus separate client/vendor/staff apps; whether admin is web-only; exact role switching, vendor staffing, delegated access, and support access rules. Authorization must be enforced server-side, not only by hiding UI.

## MVP recommendation for owner review
Favor a testable catering operations loop rather than shipping every future feature. Candidate MVP capabilities:
- Account/authentication appropriate to chosen region; profile and event address.
- Vendor discovery/profile/menu and availability/capacity, with admin-managed verified status.
- Event configuration, dish selection, customization, allergy capture with strong prominence, quote/price breakdown, terms acceptance.
- Booking lifecycle, vendor accept/reject with timeout/operations escalation, controlled event assignment.
- Payment adapter with a sandbox/test path and auditable payment/refund state machine; do not treat client-side success as payment proof. **Payments remain sandbox-only** (`D-019`) until the contract structure and provider are professionally reviewed and the owner approves (`D-020` C).
- Field assignments, stage checklists, equipment counts, timestamped evidence, supervisor signoff, and incident/escalation flow.
- Honest client status tracking and post-event closeout; support/complaints and ratings after eligible completion.
- Internal operations/admin tools for vendor/staff verification, assignments, order status, exceptions, pricing config, and audit history.

**Not in MVP unless approved:** AI recommendations, third-party marketplace integration, live video, advanced scheduling/routing, guest dietary public links, broad future categories, corporate billing, loyalty, donations, and automated dynamic pricing.

## Trust, safety, privacy
- Treat allergies/dietary restrictions as safety-critical information, not optional decoration. Explicitly distinguish allergy vs preference; support free-text but flag ambiguity; require vendor acknowledgment and field-team read-confirmation before serving. Escalate conflicts; no medical safety guarantees.
- Collect only necessary personal data. Establish retention/deletion, consent, role-based access, secure evidence/media access, audit trails, breach/incident response, and privacy disclosures before launch.
- Verify vendors and licenses using a documented process and jurisdiction-specific requirements; never display a verified badge without evidence.
- Masked calling only through an approved provider, where legally and operationally available; disclose recording only with explicit consent and lawful basis. Recording defaults off until policy/legal approval.
- Payment, tax, consumer-protection, food-safety, employment, privacy, messaging, and app-store requirements depend on launch geography and legal review. **Nationwide India intent raises this**: consumer-protection and payment rules are national, but food-safety licensing, labour and local-service considerations vary by state and municipal body. Nationwide operation is therefore a *sequence* of verified localities, not a switch.
- **Contract and money-handling structure is not legally settled (`D-020`).** Treat the caterer↔customer contract with CaterCube-collected funds as *intended* until a CA/legal adviser confirms seller status, GST, e-commerce-operator TCS/TDS, invoicing and refund liability. Until then no checkout may handle real money.
- **A refund principle is not a refund policy (`D-020`).** "Refunded if CaterCube fails to deliver a confirmed booking" is confirmed intent; amount, timing and exceptions are undecided and must never be rendered as a specific promise.
- Emergency, food-safety, accident, cancellation, and vendor-cancellation flows require real operational owners and written policies.

## Integrations (provider TBD)
Auth/OTP, payment collection/refunds/payouts, maps/geocoding/route tracking, push/email/SMS/WhatsApp, call masking, secure media storage, analytics/monitoring. Use provider-neutral ports and tested sandbox adapters; do not claim an integration works until credentials and provider tests confirm it.

**On Swiggy (`D-020` A2).** Swiggy is **broad UX inspiration only** — the convenience and breadth of a mature ordering experience may inform *our* design thinking. It is **not** an integration target, **not** an API dependency, and **not** a visual or brand reference to copy. No Swiggy interface, asset, copy, colour system or brand mark may be reproduced or imitated, and CaterCube must not be presented as affiliated with or endorsed by Swiggy. There is no assumed public API or authorization; any partnership is explicitly out of scope until written approval (`D-002`).

## Money, contracts and booking confidence (`D-020`)

This section separates what the owner/board **decided** from what professionals must still **validate**.
It is the reference for any payment, refund or pricing surface.

### Confirmed intent

| # | Confirmed | What it means for the product |
|---|---|---|
| 1 | **Single CaterCube checkout** | The customer pays CaterCube **once**, at checkout, for the whole event — not per-caterer. |
| 2 | **Caterer settles later** | CaterCube later pays the caterer for the food it prepared. Settlement is a **separate, internal** flow the customer never sees as their problem. |
| 3 | **Intended contract: caterer ↔ customer** | The *intended* legal relationship is that the caterer contracts with the customer. **This is intent, not a settled legal position** — see validation below. |
| 4 | **Checkout precedes capacity review** | The customer pays **before** anyone verifies capacity. Payment is not a gate in front of checkout; review happens after. |
| 4a | **Paid ⇒ `PENDING REVIEW`, not confirmed** | After payment the order is explicitly pending review. Paying must never produce, or appear to produce, a confirmed booking. |
| 4b | **Refund if capacity is unavailable or CaterCube cannot fulfil** | This *extends* the original delivery-failure trigger to cover "we cannot fulfil at all". The amount/timing/exceptions are still not decided. |
| 5 | **Auditable charge breakdown** | The customer sees an itemised breakdown they can audit — not a single opaque total and not fees that appear only at payment. |
| 6 | **≥ 48 hours' advance booking** | Enforced server-side as `max(48, caterer lead time)`. |

### Requires professional validation — not settled

- **Who is the legal seller.** Caterer↔customer contracting with CaterCube collecting creates a
  three-party flow: payment collection, GST on supply, e-commerce-operator TCS/TDS, invoicing and
  refund liability **all depend on whether CaterCube is legally the seller or a facilitator**. A CA/
  legal adviser must rule on this before any live checkout. Source conflicts on the tax rates
  themselves are recorded in `docs/PAYMENT_PROVIDER_RESEARCH.md`.
- **Refund specifics.** Amount (full/partial), timing/SLA, and exceptions are **undecided**. The
  product must therefore never render a specific refund promise, percentage or deadline. It may state
  the confirmed *principle* (a refund follows a failed capacity review or a CaterCube delivery failure)
  only alongside an explicit "terms pending" note.
- **Holding customer money during review is a legal exposure (`D-021` B).** Because checkout precedes
  review, customers may pay for orders CaterCube then cannot fulfil. Two open questions: **how long** a
  review may run before a refund must be issued, and whether funds are **authorized (held) or captured**
  at checkout. Provider limits are a hard constraint — Razorpay auto-refunds uncaptured authorizations
  after **3 days**; Cashfree can defer *caterer settlement* up to 45 days but that is a different thing.
  See `docs/PAYMENT_PROVIDER_RESEARCH.md`.
- **The review SLA itself is undecided.** No maximum time for a `PENDING REVIEW` order is approved. An
  order must not be able to sit in review indefinitely without refund.
- **Charge breakdown content.** The requirement for auditability is confirmed; the exact line items,
  rates, taxes and terms are deferred (`D-006`). Current quote values are labelled illustrative sandbox
  figures.
- **48 hours in practice.** The rule is confirmed; whether CaterCube can genuinely verify caterer and
  field-team capacity inside 48 hours **nationwide** is unproven and must be tested operationally
  before it is advertised as a service promise.
- **Coverage and capacity.** No serviceable-area matrix and no approved maximum guest count /
  concurrent-event limit (`D-005`). Nationwide intent ≠ nationwide availability.

### Non-negotiable guardrails

- **Sandbox only.** No live provider, no live checkout, no real capture. `R-002` and `D-019` remain in
  force until professional review and explicit owner approval.
- **Never imply availability.** Showing a caterer, a date, or a price is not a booking. Confirmation
  requires verified caterer capacity **and** verified CaterCube field-team capacity for that specific
  location and date. When either is unknown, the only honest state is "request received — not
  confirmed, subject to capacity".
- **Never present a simulated result as a real payment or settlement.**
- **Paid is not confirmed.** Any surface that could be read as "your booking is confirmed" must first
  confirm the booking is genuinely confirmed — in code this is `isBookingConfirmedForCustomer`, which
  requires both a committed lifecycle status **and** a payment that is not pending review. Checking one
  without the other is a bug.

## Quality and acceptance principles
- Users understand each screen's purpose quickly; consolidate core intent and keep primary flows short.
- No navigation bloat; primary mobile navigation should normally remain within 3–5 destinations, adapted to confirmed roles and user research.
- Every screen supports meaningful loading, empty, populated, error, offline/poor-network, and permission-denied states where relevant.
- Touch targets, keyboard/screen-reader support, contrast, language expansion, reduced motion, responsive layouts, and safe areas are considered from the start.
- No dead buttons, fake data presented as genuine, fake payment success, placeholder certifications, or unknown policy details masquerading as settled terms.
- **No implied availability.** Any surface that lists caterers, dates or prices must make clear that a request is not a confirmed booking and that confirmation depends on verified caterer *and* CaterCube field-team capacity for that location and date (`D-020` E).
- Acceptance criteria and test evidence are recorded per roadmap task.

## Owner decisions and recommended defaults (see `docs/DECISIONS.md`)
1. **Market — owner-confirmed (`D-001`, updated by `D-020`):** India, **nationwide launch intent**, **English first**, **public access**. This is confirmed *intent* and is **not** a coverage or readiness claim: no serviceable-area matrix, city rollout sequence, currency display for all cases, additional languages, or legal entity exist yet. The brief's INR/GST/FSSAI references are inputs, not a legal determination; verify current applicability with qualified local advisors/official sources before release.
2. **Swiggy — owner-confirmed (`D-002`, restated by `D-020` A2):** standalone CaterCube. **Broad UX inspiration only** — no integration, no API dependency, no copying or imitation of Swiggy's interface, assets, copy or brand. Any partnership is out of scope until written authorization is obtained.
3. **Operating model — owner-confirmed:** third-party caterers/hotels prepare the food; CaterCube's own team collects it, uses CaterCube plates/utensils, serves, returns and is supervised. City, vendors, fleet/staff counts, maximum guest capacity and service radius remain open.
4. **Commercial model — partly owner-confirmed, partly open (`D-020`, `R-002`):** the owner/board confirmed the **one-CaterCube-checkout + later-caterer-settlement** shape, the **refund-on-delivery-failure** principle, and the need for a **customer-facing, auditable charge breakdown**. Still open: exact line items and rates, deposit percentage and balance timing, tax treatment, vendor payout timing, refund amount/timing/exceptions, cancellation terms, and the underlying contract structure (pending CA/legal). No live payment capture is approved; current quote values are labelled illustrative sandbox figures.
5. **App shape — recommended by agent at owner's request:** Android/iOS is the primary product. Start with one cross-platform mobile application with carefully separated client/vendor/field-team role experiences and server-enforced authorization; use a secure responsive web operations/admin console. Do not build a separate customer website or require a purchased domain for the pilot. Detailed staging/test/review process is in `docs/TESTING_AND_RELEASE.md`.
6. **Evidence/privacy — recommended safe pilot default:** timestamped checklists and limited, private photos of food/equipment/stages; avoid capturing guests where practical. No call recording, event video, or continuous client-visible GPS tracking in the initial pilot. Do not expose evidence publicly; minimize collection, obtain appropriate consent, define role access and retention, and verify legal policy before production.
7. **Payments and integrations:** the **intended** collections/settlement model is confirmed (`D-020`), but providers, account ownership/contracts, settlements, supported methods, OTP, SMS/WhatsApp, maps, call masking, and storage remain to be selected after India availability, cost, terms, and compliance review. Researched options and source conflicts: `docs/PAYMENT_PROVIDER_RESEARCH.md`. **Payments stay sandbox-only** (`D-019`).
8. **Brand/launch:** use supplied logo/icon unchanged. Confirm if final. **Nationwide-India intent, English first and public access are confirmed (`D-020`)**, but the coverage matrix, additional languages, landing/support/privacy web pages, launch date, domain strategy, and legal entity remain open; a free Vercel-hosted `.vercel.app` URL can serve a private admin preview and later approved public policy/support pages if needed. Public access does **not** authorize a Production deploy — that stays gated behind professional review and owner approval.

## Non-goals until separately approved
No scraping or reverse-engineering Swiggy; no actual payment capture or call recording in an unconfigured environment; no legal advice or unverified compliance badges; no production deployment/store publication without owner's account access and release approval; no broad service-category expansion before catering is validated.