# Skill applicability ledger — V1 visual redesign (session 32)

Record for the skill index (`docs/skills/README.md` apply-by-task map): which playbooks were
applied to the visual-redesign task, how, and what could not apply. Read-before-edit evidence:
all seven playbooks + root `AGENTS.md` + `docs/skills/README.md` were read before the first edit
of this task.

| Skill (local playbook) | Applicability | How it was applied / evidence | Gaps & honest limits |
| --- | --- | --- | --- |
| `product-and-session-workflow.md` | **Applied (mandatory)** | Oriented from repo state, not chat memory: re-fetched base, re-baselined the branch onto the integrated head `8b03fb4` (PR #3 intact), re-read AGENTS + core records. Scope written down before UI code: audit → ledger → direction note → preview → owner approval pause. Vertical slices; evidence named per claim. Handoff records updated at session end. | Multi-session: direction approval and native type pass are later slices, explicitly not started. |
| `security-and-privacy.md` | **Applied (mandatory)** | Role switching reviewed as a trust boundary: stays a demo-only labelled control with accessibility hints; provider and demo render branches remain separate (no decay into synthetic identity); preview forces `demo_only` (Supabase factory not constructed, no network calls, fixtures only). Allergy/safety disclosures and acknowledgement semantics untouched (PR #3 behavior frozen). No secrets, no telemetry, no external runtime font CDN (fonts bundled via npm). | No new auth/payment/media code, so no new threat-model entries; residual risk is unchanged from `D-012` open state. |
| `design-system-and-frontend.md` | **Applied** | Visual thesis first (`UX_REDESIGN_DIRECTION.md`), logo inspected and preserved, compact token plan drafted **before** screens, single token source of truth kept (`tokens.ts` mirrors `globals.css`), one memorable moment per treatment, real domain copy only. Owner sign-off gate = the whole point of this task (tokens explicitly NOT locked). | Photographic/event imagery: no approved assets exist — recorded as an owner decision, not fabricated. |
| `responsive-and-accessible-ui.md` | **Applied** | Verification plan + execution: 320/360/375/390 widths, larger-text check, 44 px targets, contrast computed on actual tokens (values in direction note), focus/pressed/disabled/error states, reduced motion, safe areas (native vs web distinguished). Evidence kinds labelled: raster ≠ browser ≠ device. | TalkBack, real gestures, native insets, text-scaling on device: **pending** an authorized device run. Web preview proves DOM layout only. |
| `interaction-and-motion.md` | **Applied** | No new motion introduced; existing welcome motion kept (already reduced-motion aware via `motion-preference.ts`); direction switching is an instant reload (no animation); stage-progress elements are static structure. Feedback/truth rules untouched. | Motion on low-end hardware untested (no device). |
| `components-and-shadcn-workflow.md` | **Inapplicable — recorded** | Native app = React Native (no Tailwind/Radix); preview surface = react-native-web (still no shadcn stack); admin app = hand-rolled CSS, not shadcn. **No shadcn installs or web component libraries.** Existing project components/tokens reused; new code follows current composition conventions. | If a future web surface adopts a compatible stack, re-evaluate per playbook §1 (inspect repo first). |
| `visual-review-and-anti-slop.md` | **Applied** | Anti-template redlines enforced in the direction note (no gradients/glow/badges/emoji/pill forests/decorative motion); findings ranked blocking→polish in the audit with exact screens; review against **actual renders** (rasterized at target widths) + live DOM; external reference sites: none contacted, no telemetry. | Review happens again after preview implementation — this audit is the pre-code pass. |
| “Unvibe” (named in task) | **No local playbook by that name — nearest applied** | The repo’s anti-template/unslop lineage lives in `visual-review-and-anti-slop.md` (heydamir/unslop, CC BY 4.0, adapted with attribution) and was applied in full. | If the owner means a specific external “Unvibe” skill, it is not present in this repo; the local summary is used per README rule (“if a linked original is inaccessible, use the local summary and record the limitation”). |
| Owner-uploaded design guidance | **Applied** | `skill1-buildwithomar.pdf` (lock tokens before UI, realistic functioning interfaces, visual/browser verification, sync docs every session) → direction note + preview-first plan + records. `skill2-amanbirdi.pdf` (3-second hierarchy, consolidate journeys, shipping-quality states) → first-screen journey focus, finding #3 hierarchy, states preserved. `event-services-product-brief.pdf` extracted and checked: **no visual-direction content** (product requirements only, already in `PRODUCT_SPEC`). | PDFs remain the source; local distillations in `docs/skills/README.md` items 14–15 were the working summaries. |
| Project product constraints | **Applied** | D-020/Swiggy = inspiration only, no visual imitation; brand mark unchanged; demo/sandbox honesty preserved; safety copy pins preserved; no build/EAS/merge/V2-B. | — |

**Session-end check:** every applicable playbook above was read before the first edit; the one
skill named by the owner that has no local file is recorded as a limitation, not silently skipped.

## Session 35 addendum (2026-12-14) — what changed in how the playbooks were applied

| Skill | Change in application | Evidence / limit |
| --- | --- | --- |
| `design-system-and-frontend.md` | Token discipline tightened after the owner rejected the Session-34 result: the palette was re-derived **once** (v5) with a written ratio table in `tokens.ts`, and every screen was then re-checked against it rather than adjusted per screen. Component rules (status line, rail, fact row, money row) were written down before the pass-5 edits. | `apps/mobile/src/tokens.ts`, `docs/UX_REDESIGN_DIRECTION.md` (current section). Limit: the harness PNGs cannot show typeface fidelity, so the Newsreader/Plex pairing is unproven visually on device. |
| `visual-review-and-anti-slop.md` | Applied as a **grader, not a checklist**: each pass-4 render was critiqued (squint, 320 dp width, dense/two-item content) and the defects it found were fixed in component rules — clipping money rows, a duplicated progress readout, a heading overrunning its block, a CTA with no guaranteed gap. | `docs/ux-audit/after/*` (pass-5 renders), `docs/ux-audit/rejected-s34/*` (rejected candidate). |
| `responsive-and-accessible-ui.md` | Re-verified at 320/360/390 after every structural change; 44 dp minimums asserted from tokens (`touchTargetMin`, `primaryControlHeight`); the guest control's bounds copy and disabled reasons kept intact while its geometry changed. | `.rendercheck/contrast.mjs` (34 pairs), mobile tests 450/450, smoke 131/131. Limit: no device, no screen reader, no OS text scaling — stated in the handoff rather than implied. |
| `interaction-and-motion.md` | No motion added; the welcome sequence stays the only entrance animation and keeps its reduced-motion branch. Rail and status changes are static state, not transitions. | `src/motion-preference.ts`, unchanged call sites. |
| `product-and-session-workflow.md` | Session closed with the required 8-item report and an explicit **pause for owner approval**; no merge, no APK, no EAS, no V2-B. | `docs/SESSION_HANDOFF.md` Session-35 entry. |

## Outcome (2026-12-23)

Implemented and gated as recorded in `docs/SESSION_HANDOFF.md` (Session 32): typecheck 0,
955/955 tests, live smoke 116/116, rendercheck green, 320 px rasters reviewed. Skills that
changed the outcome most: design-system (dual-treatment token discipline + explicit ARIA because
RNW dropped the translation — test-first pins added), visual-review/anti-template (no gradients/
badges/decorative motion; hierarchy by task), product-and-session-workflow (audit + direction
note before code; behavior/safety pins held byte-identical), responsive/accessibility (320 px
fits verified; TalkBack/larger-text honestly deferred to device). Owner approval of treatment
A vs B remains the open gate; shadcn stayed inapplicable (native UI + plain RNW preview).

## Session 33 addendum (2026-12-23) — single-system restyle

The owner rejected the A/B treatment pair, so the playbooks were re-applied to ONE
substantial system instead of two:
`design-system-and-frontend.md` → single token source of truth kept (one palette in
`tokens.ts`, AA computed before use; anti-slop redlines held: no gradients/glow/badges,
status colours only for status); `responsive-and-accessible-ui.md` → verification plan
executed as 320/390 rasters + pixel probes + personal image inspection of 8 screens
(equipment counters programmatic-only, disclosed), touch/contrast/risk pairs pinned in
tests; `visual-review-and-anti-slop.md` → review against actual renders after each fix
round, hierarchy fixes (serif section titles, turmeric next-step rules, green shell)
ranked by owner-audit severity; `security-and-privacy.md` → behaviour/authz/safety copy
untouched, food images are local generated assets (no CDN/telemetry, no stock-model
claims); `interaction-and-motion.md` → no new motion; `product-and-session-workflow.md`
→ records synced at session end, owner-approval pause preserved before any build.
`components-and-shadcn-workflow.md` remains inapplicable (React Native / RNW stack).
Owner-supplied guidance now also includes **required food/event visual emphasis**
(supersedes the earlier imagery note) — implemented as 4 generated dish photos matched by
`src/dish-images.ts`, unknown dishes render no thumbnail rather than a wrong one.

## Session 34 addendum (2026-12-14) — neutral single-hue reset

Owner rejected the Session-33 preview; playbooks re-applied audit-first:
`visual-review-and-anti-slop.md` → the screen-by-screen audit
(`docs/UX_SCREEN_AUDIT.md`) was produced BEFORE any code, ranking reference lessons vs
defects per screen; anti-slop redlines enforced harder (one hue, no decorative
amber/green/beige, no wall-of-cards). `design-system-and-frontend.md` → semantic
tokens defined first and contrast-measured in python before the first edit; single
source of truth kept (`tokens.ts`); specified type roles (not "use a serif") and a
View-drawn icon family with zero new dependencies. `responsive-and-accessible-ui.md` →
320/360/390 width probes, computed-style DOM assertions, contrast pairs (27 + 26),
meaning-never-colour-alone (text + glyph on every status/progress state);
`security-and-privacy.md` → synthetic-boundary kept: vendor emblems are illustrations
labelled by the fixtures' own "(Synthetic Fixture)" copy, no proof/verification claims
added; `product-and-session-workflow.md` → records synced, owner-approval pause kept.
Image-display tooling was wedged (disclosed in `docs/ux-audit/README.md`) — the
verification plan fell back to pixel/region/DOM probes rather than agent eyeballing.
