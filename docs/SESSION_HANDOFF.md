# CaterCube session handoff

**Updated:** 2026-12-04 (UTC)
**State:** Gate 1 foundation implemented: `@catercube/core` domain/authz/pricing/state-machine package + `@catercube/admin` Next.js Operations Console.

## Immediate next action
1. Add server-side session authentication and API route handlers to `apps/admin` (enforcing `authorizeAction` and `transitionBookingStatus` on the server).
2. Add `.github/workflows/ci.yml` running `npm run typecheck`, `npm test`, and `npm run build`.
3. Scaffold `apps/mobile` (Expo / React Native) with role-separated entry flows consuming `@catercube/core`.

## Read first
Read `AGENTS.md`, then `docs/PROJECT_BRAIN.md`, `docs/PRODUCT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md`, this handoff, `docs/TESTING_AND_RELEASE.md`, and `docs/skills/README.md`. Read the relevant skill files before work.

## Owner answers / current recommendations
- Owner selected India as the launch country. City, languages and legal entity remain open; verify India/state-specific requirements rather than treating the brief as legal advice.
- Owner confirmed standalone CaterCube; no Swiggy integration without written authorization.
- Owner confirmed partner caterers prepare the food, while CaterCube provides its own team, pickup, plates/utensils, serving, return and supervisor oversight.
- Owner prioritized Android and iOS and asked the agent to choose a suitable admin/review approach.
- Recommended baseline: one role-separated cross-platform mobile app plus secure responsive web admin/operations console. No public customer website or purchased domain needed for MVP. Use Vercel preview/default host as appropriate; store/privacy/support URLs must be verified before submission.
- No repeated install/uninstall: fast refresh/dev builds for daily work; isolated web previews; TestFlight/Google Play internal tracks for installed device QA; OTA only for eligible compatible JS/assets, native changes need a new build. See `docs/TESTING_AND_RELEASE.md`.
- Commercial model recommendation: transparent hybrid quote, fee lines clear, internal vendor commission, configurable deposit/balance. Rates, taxes, settlement, cancellation/refunds are not decided; do not enable live payment.
- Privacy pilot recommendation: stage checklist and limited private photos; avoid guests; no call recording, event video, or continuous client-visible GPS. Consent, access and retention need policy/legal review.

## Immediate next action
Next session: inspect actual repo/branch and read all context. Decide whether any remaining unanswered item truly blocks the next safe step; do not ask the owner to repeat answered items. Compare and record a stack/architecture ADR, threat model, design-token proposal, and first vertical slice acceptance criteria. Research current authoritative India/provider guidance when selecting auth/payment/storage/store requirements. Begin implementation in small tested slices; keep rates/providers configurable and clearly sandboxed. No assumptions about real vendor listings or certifications.

## Existing assets and records
- Original user docs: `docs/product/originals/`.
- Supplied brand assets: `assets/brand/`.
- Master prompt: `docs/NEXT_SESSION_PROMPT.md`.
- Source-informed playbooks: `docs/skills/`.
- Release/test loop: `docs/TESTING_AND_RELEASE.md`.
- No app source code, selected stack, payment/call/provider integration, preview deployment, or store submission exists yet.

## Session close checklist
Update `PROGRESS.md`, `ROADMAP.md`, `DECISIONS.md`, and this file before stopping. Update brain/spec/architecture/security docs when impacted. State exact tests and results; call out blockers and precise next actions. Never mark a store submission or production integration complete without external confirmation.