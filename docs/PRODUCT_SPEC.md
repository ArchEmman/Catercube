# CaterCube product specification (discovery draft)

**State:** Draft assembled from the owner-supplied brief; not approved for implementation. Resolve items marked **Owner decision required** before locking architecture, scope, payment/legal flows, or production release.

## Product vision
A one-stop event-services platform, beginning with catering. It combines booking and menu choice with company-controlled logistics, serving, supervision, event-stage traceability, equipment return, food-safety information, support, and reviews. Later service categories should plug into shared booking, payments, communication, reviews, and support without destabilizing catering.

## Target user and value hypothesis
- **Primary:** hosts planning weddings, birthdays, corporate functions, house events, festivals, and other gatherings.
- **Other users:** caterers/hotels, company drivers and serving teams, supervisors, internal operations/admin.
- **Value hypothesis:** one accountable service coordinates food, delivery, serving, reusable equipment, and proof, with clearer allergy handling than a basic catering directory.
- **Validation needed:** launch geography, buyer segment, actual operating model, supply and field capacity, competitor/customer research, and commercial assumptions.

## Core journey (from the supplied brief)
1. Discover/filter caterers by cuisine, budget, veg/non-veg, rating, location, and capacity.
2. Review vendor profile, menus, photos, ratings, and verified hygiene/license information (only if actually verified).
3. Select dishes, event guest count, preparation customizations, and dietary/allergy instructions.
4. Enter event date/time, venue, contact, and clear price/payment/cancellation terms.
5. Vendor reviews the requirements and explicitly acknowledges safety/allergy instructions before accepting.
6. Vendor prepares and marks ready; operations assigns a vehicle, field team, and supervisor.
7. Staff record pickup and load/equipment checks; client sees truthful status updates.
8. Staff record arrival, setup/serving, relevant photos/evidence, issues, and inventory return; supervisors sign off.
9. Close with report/invoice, support/dispute path, and separate ratings for vendor and CaterCube team.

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
- Payment adapter with a sandbox/test path and auditable payment/refund state machine; do not treat client-side success as payment proof.
- Field assignments, stage checklists, equipment counts, timestamped evidence, supervisor signoff, and incident/escalation flow.
- Honest client status tracking and post-event closeout; support/complaints and ratings after eligible completion.
- Internal operations/admin tools for vendor/staff verification, assignments, order status, exceptions, pricing config, and audit history.

**Not in MVP unless approved:** AI recommendations, third-party marketplace integration, live video, advanced scheduling/routing, guest dietary public links, broad future categories, corporate billing, loyalty, donations, and automated dynamic pricing.

## Trust, safety, privacy
- Treat allergies/dietary restrictions as safety-critical information, not optional decoration. Explicitly distinguish allergy vs preference; support free-text but flag ambiguity; require vendor acknowledgment and field-team read-confirmation before serving. Escalate conflicts; no medical safety guarantees.
- Collect only necessary personal data. Establish retention/deletion, consent, role-based access, secure evidence/media access, audit trails, breach/incident response, and privacy disclosures before launch.
- Verify vendors and licenses using a documented process and jurisdiction-specific requirements; never display a verified badge without evidence.
- Masked calling only through an approved provider, where legally and operationally available; disclose recording only with explicit consent and lawful basis. Recording defaults off until policy/legal approval.
- Payment, tax, consumer-protection, food-safety, employment, privacy, messaging, and app-store requirements depend on launch geography and legal review.
- Emergency, food-safety, accident, cancellation, and vendor-cancellation flows require real operational owners and written policies.

## Integrations
- **Auth/OTP working direction:** Supabase Auth generates and verifies email one-time codes; the mobile UI uses code entry rather than magic-link deep linking for the initial Preview path. MSG91/SMS is deferred by the owner's latest direction. No custom OTP/token system. Verify current Supabase email delivery limits/config before claiming Preview delivery works; D-012 remains OPEN.
- **Other provider choices remain open:** payment collection/refunds/payouts, maps/geocoding/route tracking, push/email beyond auth OTP, WhatsApp, call masking, secure media storage, analytics/monitoring. Use provider-neutral ports and tested sandbox adapters; do not claim an integration works until its actual configuration and tests confirm it.
- Swiggy has no assumed public API or authorization; any partnership is explicitly out of scope until written approval.

## Version 1 private APK (owner-directed, not full product launch)
The already-built APK is the baseline and is excluded from the four-version plan. Version 1 is the next private Android APK and the first 25% cumulative scope gate; it is a synthetic/local/non-binding showcase, not a live service or public store launch. Version 1's host event-builder flow must continue on the same synthetic event through vendor acknowledgement/acceptance, clearly simulated ops dispatch, field stages/equipment return, and supervisor closeout. No real account, backend-submitted booking, payment, external message, live fulfillment, shared cross-device state, or allergen-free guarantee. V2 targets 50%, V3 75%, and V4 is the complete approved Android+iOS MVP, submission-ready once owner-controlled requirements are met. See `docs/VERSION_PLAN.md`, D-029, and `docs/PILOT_RELEASE_PLAN.md`.

## Quality and acceptance principles
- Users understand each screen's purpose quickly; consolidate core intent and keep primary flows short.
- No navigation bloat; primary mobile navigation should normally remain within 3–5 destinations, adapted to confirmed roles and user research.
- Every screen supports meaningful loading, empty, populated, error, offline/poor-network, and permission-denied states where relevant.
- Touch targets, keyboard/screen-reader support, contrast, language expansion, reduced motion, responsive layouts, and safe areas are considered from the start.
- No dead buttons, fake data presented as genuine, fake payment success, placeholder certifications, or unknown policy details masquerading as settled terms.
- Acceptance criteria and test evidence are recorded per roadmap task.

## Owner decisions and recommended defaults (see `docs/DECISIONS.md`)
1. **Market — owner-selected country:** India. Launch city/cities, currency display, first languages and legal entity remain to be confirmed. The brief's INR/GST/FSSAI references are inputs, not a legal determination; verify current applicability with qualified local advisors/official sources before release.
2. **Swiggy — owner-confirmed:** standalone CaterCube. No Swiggy integration unless written partnership/API authorization is obtained.
3. **Operating model — owner-confirmed:** third-party caterers/hotels prepare the food; CaterCube's own team collects it, uses CaterCube plates/utensils, serves, returns and is supervised. City, vendors, fleet/staff counts, maximum guest capacity and service radius remain open.
4. **Commercial model — recommended by agent at owner's request:** transparent hybrid quote: caterer/menu price plus separately visible logistics/team/equipment/service components and applicable taxes; vendor commission should be an internal settlement line, not an unexplained checkout surprise. Use a configurable booking deposit plus balance due before the event only after the owner approves exact amounts, provider, settlement and refund/cancellation terms. No rates, tax treatment or live payment capture are approved yet.
5. **App shape — recommended by agent at owner's request:** Android/iOS is the primary product. Start with one cross-platform mobile application with carefully separated client/vendor/field-team role experiences and server-enforced authorization; use a secure responsive web operations/admin console. Do not build a separate customer website or require a purchased domain for the pilot. Detailed staging/test/review process is in `docs/TESTING_AND_RELEASE.md`.
6. **Evidence/privacy — recommended safe pilot default:** timestamped checklists and limited, private photos of food/equipment/stages; avoid capturing guests where practical. No call recording, event video, or continuous client-visible GPS tracking in the initial pilot. Do not expose evidence publicly; minimize collection, obtain appropriate consent, define role access and retention, and verify legal policy before production.
7. **Payments and integrations:** providers, account ownership/contracts, settlement, supported methods, OTP, SMS/WhatsApp, maps, call masking, and storage remain to be selected after India availability, cost, terms, and compliance review.
8. **Brand/launch:** use supplied logo/icon unchanged. Confirm if final. Launch city, language, landing/support/privacy web pages, launch date, and domain strategy remain open; a free Vercel-hosted `.vercel.app` URL can serve a private admin preview and later approved public policy/support pages if needed.

## Non-goals until separately approved
No scraping or reverse-engineering Swiggy; no actual payment capture or call recording in an unconfigured environment; no legal advice or unverified compliance badges; no production deployment/store publication without owner's account access and release approval; no broad service-category expansion before catering is validated.