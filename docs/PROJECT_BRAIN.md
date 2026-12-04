# CaterCube project brain

**Status:** Discovery / pre-implementation. No app code, backend, deployment, or store submission has been started.
**Last verified:** 2026-12-04 (UTC; session date provided by Arena).
**Current repository:** `ArchEmman/Catercube`, branch `arena/e4382f25-catercube` (work only on current branch).

## Product in one sentence
CaterCube is envisioned as a trustworthy event-services booking and operations platform, launching with catering: clients book menus for events and a company-operated field team handles pickup, delivery, serving, supervision, equipment return, and traceable proof.

## Source materials in this repository
- Original product brief: `docs/product/originals/event-services-product-brief.pdf`
- Original user-provided design/build skill: `docs/product/originals/skill1-buildwithomar.pdf`
- Original user-provided UX/app architecture skill: `docs/product/originals/skill2-amanbirdi.pdf`
- Brand mark and icon: `assets/brand/catercube-logo.png`, `assets/brand/catercube-icon.png`
- Derived, cross-session working requirements: `docs/PRODUCT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md`, `docs/SESSION_HANDOFF.md`, `docs/skills/`.

## Mission and differentiation from brief
The service is not merely a food-delivery marketplace. Its differentiated loop is caterer selection and customization → safety/allergy-aware booking → vendor acceptance/preparation → company-owned pickup/plates/utensils → staff delivery and service → supervisor oversight and event-stage records → equipment return/report → customer feedback. Food safety, accountability, customization, trust, and the reusability of the booking system for other event categories matter.

## Actors and surfaces (current recommendation)
- Clients / event hosts.
- Catering vendors.
- Field team: drivers, serving staff, supervisors.
- Internal administrators/operations.
Owner says Android and iOS are primary. Recommended baseline: one cross-platform mobile app with role-separated flows for clients, vendors and field team, plus a secure responsive web admin/operations console. This is internal software, not a public customer website. See testing/review guidance in `docs/TESTING_AND_RELEASE.md`; no purchased domain is required for the pilot.

## User-provided brand references
The user supplied a logo and icon. Preserve the mark; use the actual files rather than redrawing/approximating them. The provided image art uses a cream/ivory geometric cube and open C on near-black. Exact brand palette, font, logo clear-space, and light/dark usage have not been provided; document a proposed accessible token system for approval before treating it as locked. Inspect assets visually before producing application UI.

## Product and market caution
The owner selected India as the target country and confirmed the standalone model and CaterCube-owned field operations. Launch city/cities, service coverage, first language(s), capacity, providers, exact commercial policies and legal entity remain open. INR/GST/FSSAI references in the brief are not a legal determination; verify current requirements for the actual state/city and business model. Do not silently assume details not yet approved.

## Product scope baseline from brief
- MVP emphasis: catering only; client/vendor/field-team/admin workflows; menu customization and allergy fields; booking/payments/invoices; order-stage tracking; field checklists and photo evidence; masked calling/support; ratings/reviews.
- Later: guest dietary collection, quantity/budget planning, occasion packages/add-ons/tastings, messaging/localization, vendor scorecards/inventory, other services, bundles/quotes, AI menu aid, corporate accounts, loyalty/donation, live video/reports, and any approved external marketplace partnership.
- These are source-brief proposals, not all verified as launch scope. See product spec, open decisions, roadmap.

## Current operating truth
- Repository started nearly empty (README only at baseline); do not presume an existing stack or features.
- The context files and original source PDFs/assets are staged in this branch to make future sessions self-contained.
- Current work is documentation/bootstrap only; no app has been implemented. Product/provider/capacity details remain open; see `docs/SESSION_HANDOFF.md` and `docs/DECISIONS.md`.

## Persistent context contract
Start each new Arena session by reading `AGENTS.md`, then all files listed in its mandatory startup section. At session end, update the persistent files specified there. `docs/NEXT_SESSION_PROMPT.md` is the copy/paste bootstrap prompt, but the repo contract and latest handoff remain authoritative.