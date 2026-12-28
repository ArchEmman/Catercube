# CaterCube project brain

**Status:** Product/discovery records remain in this docs-only checkout; application implementation exists on the separate code-bearing branch described below. A protected Vercel Preview is READY; no Production release or store submission is approved.
**Last verified:** 2026-12-04 (UTC; Vercel deployment status checked in this session).
**Current checkout:** `ArchEmman/Catercube`, branch `arena/e4382f25-catercube` (docs/assets only; work only on the active branch named by Arena).
**Implementation branch (cross-session handoff):** origin's `arena/93c462e8-catercube` was read-only verified at `14155e78ddef6f3d1cf8ddf5f10ddbd051af6e81`. The owner-provided code-session report claims local commits through `bb77444`, not present on origin and not independently verified in this docs checkout. Continue code work only in the existing code-bearing Arena session; reconcile its actual local state before claiming results.

## Product in one sentence
CaterCube is envisioned as a trustworthy event-services booking and operations platform, launching with catering: clients book menus for events and a company-operated field team handles pickup, delivery, serving, supervision, equipment return, and traceable proof.

## Current owner update
The first APK is the Version 0 baseline and is excluded from the owner's four-version plan. The owner directs four cumulative gates: V1 25% (next private synthetic-showcase APK), V2 50% (secure connected catering foundation), V3 75% (operational beta), V4 100% (approved Android+iOS MVP submission-ready). The plan and V1 scope are in `docs/VERSION_PLAN.md` and D-029. Keep D-012 OPEN, `productionAuthReady=false`, and do not imply unresolved provider/legal/account approvals are complete.

## Source materials in this repository
- Original product brief: `docs/product/originals/event-services-product-brief.pdf`
- Original user-provided design/build skill: `docs/product/originals/skill1-buildwithomar.pdf`
- Original user-provided UX/app architecture skill: `docs/product/originals/skill2-amanbirdi.pdf`
- Owner-provided design kit: `docs/product/originals/AI-Design-Kit-Unvibe.pdf`; native app adaptation: `docs/skills/brand-specific-unvibe-design.md`.
- Brand mark and icon: `assets/brand/catercube-logo.png`, `assets/brand/catercube-icon.png`
- Derived, cross-session working requirements: `docs/PRODUCT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/VERSION_PLAN.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md`, `docs/SESSION_HANDOFF.md`, `docs/PILOT_RELEASE_PLAN.md`, and `docs/skills/`.
- Additional owner-provided security/release skill PDFs are preserved in `docs/product/originals/`; their project-specific adaptations are in `docs/skills/` (Sentry, ZAP, Grafana, Gitleaks, k6).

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
- This active checkout is documentation/bootstrap only and does not contain `apps/admin`, `packages/core`, or mobile app source. Do not deploy it or assume it is the application branch.
- Origin's separate code-bearing branch `arena/93c462e8-catercube` was read-only verified at `14155e78ddef6f3d1cf8ddf5f10ddbd051af6e81`; the owner-pasted code session reports newer local commits through `bb77444`, which are not pushed and not inspectable in this checkout. Do not conflate the remote SHA with that local worktree. `main` remains the Production Branch; no Production change was made.
- Vercel SSO protection is configured as `all_except_custom_domains`; the signed-out browser challenge has not been independently verified. Do not claim that Preview access behavior is proven by configuration alone.
- D-022 (historical) selected MSG91 for Preview SMS, but the owner has now directed email to replace its role; MSG91/DLT setup is deferred. See D-024.
- D-023 least-privilege staff/admin default: no admin bearer mapping now; future admins individually owner-designated and server-assigned; ordinary staff do not get cross-tenant admin access.
- D-024 working auth delivery path: Supabase Auth email one-time codes (code entry), with Supabase as sole OTP generator/verifier. No custom OTP logic, real email send, or Production change is implied. Confirm current Preview email delivery limits before claiming delivery works.
- D-012 remains OPEN and `productionAuthReady` false. Owner direction is to keep progressing; account setup must not stall unrelated engineering, and MSG91 must not be resumed unless the owner changes direction again.
- Session 27 completed the phone-to-email Supabase OTP migration in the mobile app; CI passed at `8af04eae68ddb24ff4375867ebc58d50f3e5c001`. Actual email delivery and real-user enrollment are not configured.
- Owner target: a limited private Android APK for ~10 invited people by the 25th, no store launch. Android-only is confirmed for this pilot; use local synthetic demo mode, independent per device, no real account/data/payment/operations. See `docs/PILOT_RELEASE_PLAN.md`.
- Main goal preserved: complete standard MVP for Android+iOS over the next two-plus months; this APK is not MVP completion. Public store launch waits for later final versions and release gates.
- No public Vercel deployment, store submission, or Production change is part of the pilot milestone. D-012 remains OPEN; `productionAuthReady` false. Mobile foreground revalidation is queued after the pilot package.

## Persistent context contract
Start each new Arena session by reading `AGENTS.md`, then all files listed in its mandatory startup section. At session end, update the persistent files specified there. `docs/NEXT_SESSION_PROMPT.md` is the copy/paste bootstrap prompt, but the repo contract and latest handoff remain authoritative.

## Owner UI finishing request — 2026-12-04
Owner prefers the newer warm / near-black / burnt-orange preview to the prior purple version and requests a careful, app-wide pass over tracking summary/icons, synthetic caterer listing, receipt-like estimate, navigation icons, four-stage row, hero catering symbol, planner active-step styling and descriptive progress. A sparse outline background motif is a hypothesis to test rather than a universal theme. The exact implementation/review work order and focused research are in `docs/UX_FINISHING_BRIEF.md`; eight latest screenshots are included in the local 129-image encrypted archive. This does not authorize app-code changes from this docs-only checkout, any build/merge/V2-B, or changes to V1 safety boundaries.

**Current local-vs-remote check (2026-12-04):** local active branch `arena/e4382f25-catercube` was fast-forwarded to `1b3b7c2d41c473b027020d2addc66ede108f9d67`, matching the remote PR head. The current local brief/archive refresh are still uncommitted; push the handoff commit before claiming cross-session availability. No mobile source, implementation, app tests, build or preview exists in this checkout.