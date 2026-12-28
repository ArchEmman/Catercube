# CaterCube architecture (initial proposal, not yet approved)

**Status:** This remains the initial architecture proposal, not an audit of the current implementation. The active `arena/e4382f25-catercube` checkout contains context/assets only; application code exists on separate branch `arena/93c462e8-catercube`. Inspect that code-bearing branch before relying on any proposed stack or implementation-state statements below. Owner selected India as the target country, standalone CaterCube, own field operations, Android/iOS as primary, and asked the agent to recommend the admin approach. This document records a recommended surface architecture and a bounded reference architecture.

## Requirements that architecture must satisfy
- First release supports distinct client, vendor, field-team, supervisor, and admin permissions.
- Domain lifecycle spans event request/booking → vendor decision/preparation → operations assignment → pickup → arrival → setup/serving → return/closeout; all critical changes are attributable and auditable.
- Allergy and event data are private and safety-critical; operations can see only authorized bookings; field staff get least-privilege task information.
- Payments/refunds/payouts, communications, maps, call masking, and storage remain behind replaceable provider interfaces.
- Support service category growth without service-specific conditionals contaminating the common booking/payment/identity core.
- Mobile clients must remain usable under unreliable network conditions and respect native input, permissions, safe areas, and accessibility.

## Recommended product surface (provisional baseline)
- One Android/iOS cross-platform app for clients, vendors, field workers, and supervisors, with role-oriented entry/navigation and strict server-enforced access controls. Keep experiences separate inside the product; users should not see another role's screens/data just because they share an installed app. If research proves role workflows/releases need separation, split apps later.
- A separate authenticated responsive web admin/operations console, because dense booking queues, vendor verification, team/vehicle assignment, exception handling and analytics are more efficient on larger screens. This is internal software, not a customer marketing website.
- Do not buy a custom domain for the pilot. Use generated preview/deployment hostname (e.g., Vercel `.vercel.app`) for review and a stable internal admin URL if acceptable; enforce authentication and avoid indexing. Stable privacy/support/legal pages can initially use a free hosted URL if current store rules allow. Validate current store rules before release.
- Proposed technology direction for later ADR: TypeScript monorepo; Expo/React Native mobile; Next.js (or a simpler proven React web app) for admin; typed versioned API plus relational database. This fits cross-platform mobile and Vercel previews, but is not an approved stack yet. Choose after evaluating data residency, India's available provider contracts, access control, costs, deployment, offline needs, team's capabilities, dependency/security posture and operational complexity. Do not assume a backend vendor.
- See `docs/TESTING_AND_RELEASE.md` for how preview, device testing, internal tracks and updates-in-place address the owner's concern about repeated installation. No public customer website is an MVP requirement.

### Logical modules (independent of stack)
- Identity and access control: principals, roles, organization membership, device/session controls.
- Catalog: service categories, vendors, menus/items, allergens, customizations, capacity, availability.
- Events and bookings: event details, quote/price snapshots, lifecycle state and cancellation.
- Safety: structured dietary needs/allergy information, acknowledgement records, escalation and incident workflow.
- Operations: assignments, vehicles/equipment inventory, stage checklist, evidence metadata, supervisor signoff.
- Money: price/tax snapshot, payment intent/state, refunds, vendor settlement ledger; payment provider adapter.
- Communications: in-app support/threading, notification events, masked-call adapter, consent and audit metadata.
- Media: private object storage, scoped signed access, retention/deletion policies, evidence metadata.
- Trust: verification evidence, ratings, complaint cases, admin audit trail.
- Future category adapters: category-specific listing/package/availability detail over common booking interface.

### Data and workflow invariants
1. Server is source of truth; user-supplied client state cannot authorize pricing, booking transitions, payments, roles, or evidence access.
2. Booking state changes use explicit server-side transitions, actor/role validation, timestamps, idempotency, and append-only audit events for privileged/important changes.
3. Store an immutable price/terms snapshot for each confirmed booking; never silently rewrite a booked price when catalog pricing changes.
4. A vendor cannot accept without acknowledging the order's dietary/allergy instructions; serving cannot be signed off until the assigned team sees the safety brief or a documented exception is approved.
5. Payment state is confirmed server-to-server from provider webhooks with signature validation, idempotency, replay handling, reconciliation, and audit trail; no payment credentials are stored by CaterCube.
6. Private media is not exposed through guessable/public URLs. Authorize each retrieval and apply retention/deletion policy.
7. Avoid logging OTPs, payment data, full phone numbers, exact sensitive allergy detail unless strictly necessary, access tokens, or raw signed URLs.
8. Track physical operations honestly: do not fabricate live GPS or stage completion; report timestamps and source/provenance.

### API and integration boundaries
- Define versioned, typed API contracts and schema validation at every boundary.
- Provider ports: `PaymentProvider`, `MessagingProvider`, `MapsProvider`, `CallMaskingProvider`, `PrivateMediaStore`, `IdentityProvider` (names illustrative; adapt to selected stack).
- Webhooks: signature verification, idempotency, bounded payload size, replay defense, secret rotation, event deduplication, and dead-letter/reconciliation path.
- External marketplace integration is dormant; do not implement or call Swiggy without written authorization and confirmed API terms.

### Initial engineering conventions
- Strict typing, feature/domain-oriented modules, service/business logic separated from screen rendering, documented API contracts, migrations reviewed, tests with synthetic data.
- Secure config via environment variables and managed secret stores; `.env.example` contains names only; ensure real secrets are excluded from Git.
- Accessible component primitives, semantic design tokens, design references in `docs/skills/`, realistic fixtures clearly marked as demo.
- CI should run formatting/lint, type checks, unit/integration tests, migration checks, dependency/security scanning where available, and a production build. Coverage is evidence, not a substitute for threat-based testing.

## Cross-branch implementation snapshot (read-only, 2026-12-04)
Origin's code-bearing branch `arena/93c462e8-catercube` was verified at `14155e78ddef6f3d1cf8ddf5f10ddbd051af6e81`. The tree contains an Expo/React Native mobile app, Next.js admin/API, shared TypeScript core, server-side Principal resolution, bearer-authoritative read routes, role-scoped booking lifecycle, deterministic safety rules, pricing and a local synthetic demo mode. The mobile app excludes admin from its persona chooser; core operations assignment is admin-authorized and is exposed in the web ops architecture. Real email delivery, real-user enrollment, durable production data and live operations remain unverified/not approved. The owner-provided code-session report claims local, unpushed commits `5bbf5dc` and `bb77444` add an event builder and simulated dispatch continuation; these are not in the inspected remote tree and are not independently verified here. `D-012` remains OPEN and `productionAuthReady` false. Treat this as a code snapshot, not Production approval; use the code-bearing session's exact local SHA for implementation.

## Decisions still pending
The existing application stack is implemented on the code-bearing branch, but this docs-only branch does not approve Production topology, persistent storage, external provider contracts, or legal/commercial policy. Revisit those through explicit decisions/ADRs before they become Production behavior. Do not hold safe, reversible app work idle while owner-side account or legal prerequisites remain open.