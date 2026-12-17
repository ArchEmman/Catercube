# Skill applicability ledger — V1 usability findings round 2 (dishes, allergies, selected state, form validation)

**Task:** implement the owner's four new V1 usability findings on a follow-up PR against current
93c (which already carries the merged PR #2 and the versionCode-3 build records). Read before
designing: root `AGENTS.md`, the full skills index (`docs/skills/README.md`), and the
applicable playbooks below. Renders reviewed as actual images (`.rendercheck/out/round2/`),
not source text alone. No build, no merge, no V2-B.

## Playbook-by-playbook applicability

| Playbook | Applied where | Checks run | Gaps / not applicable |
| --- | --- | --- | --- |
| `product-and-session-workflow.md` (mandatory) | Oriented from repository evidence (93c @ `3fdf88e`, merged PR #2, build records); scoped the four findings as vertical slices with tests + render evidence each; no re-asked questions — the task brief carried the product answers. | Full suite, typecheck, smoke, renders after each slice. | None material. |
| `security-and-privacy.md` (mandatory; allergy/booking data) | Mapped the two new trust boundaries: (1) per-dish special request — untrusted host text stored on the booking, never entering pricing or the agreed-customization channel; (2) user-reported allergy/dietary text — stored on the safety brief as explicitly unverified, never canonicalized, never able to satisfy the structured-allergen requirement, never an input to `evaluateDietarySafety` (no new safety behavior). Reviewed `projectBookingForPrincipal` before deciding visibility: special requests project like `selectedCustomizations` (client, owning vendor, admin; assigned field roles after assignment); user-reported entries ride `safetyBrief`, which already goes to every authorized reader; venue redaction for vendors unchanged (pinned by test). Core validation only gained checks — nothing weakened. | New core tests (10) + mobile tests (11) incl. canonical-channel regressions, projection/least-privilege test, deny-by-default field-worker read; `npm audit` 0. | Server route path not re-audited beyond confirming it does not call `createBookingRequest` (mobile is the only caller); admin console display of the new fields not added (out of pilot mobile scope — recorded as follow-up). |
| `design-system-and-frontend.md` | Selected-state redesign uses only existing `tokens.ts` roles (ivory `subtle` fill, `borderStrong`, weight steps); no new colors, radii, or shadows; domain copy ("caterer", "special request", "user-reported") throughout; no decorative badges added. | Render review of `eventbuilder-start/draft/errors/custom` PNGs at 320 + 390; contrast script pass. | Brand-asset direction unchanged (no new imagery decisions). |
| `interaction-and-motion.md` | Feedback matches truth: send reveals validation, never fakes progress; "Sending…" only while in progress; error copy names the problem + next action; no new animation (static states only); labels consistent ("Send request to caterer" everywhere). | Smoke 108/108 incl. reveal/clear-on-fix behavior. | Motion review moot — no motion added. |
| `responsive-and-accessible-ui.md` | All new controls ≥ `tokens.touchTargetMin` (44px); form errors associated inline + a visible `accessibilityRole="alert"` live-region summary; selected state announced via preserved `accessibilityState.checked/selected` (never colour-only: fill + border width/colour + font weight); focus moves to the first invalid text field; tested at 320 and 390 widths. | Rasterized 14 PNGs @320/2 + @390/2; smoke a11y checks (checked state, focus). | **Device-only gaps unchanged:** real TalkBack traversal of the new chips/summary, text-size scaling, hardware Back through the new fields, real-device focus/scroll behavior (jsdom proves focus; native scroll best-effort via `measureLayout`). |
| `visual-review-and-anti-slop.md` | Reviewed actual PNGs at both widths: ranked findings below; anti-slop scan (no gradients, no pill forests added, no template copy; dashed border used deliberately to mark user-reported text). | Fixes verified by re-render. | Raster ≠ native screenshot — stated, not claimed. |
| `components-and-shadcn-workflow.md` | Not applicable (no web component library; Expo RN primitives only). The render-harness shim gained exactly one export (`findNodeHandle` no-op) so static evidence can import the screens; live bundle uses real react-native-web. | Render scripts pass. | — |

## Visual-review findings (ranked, from the actual renders)

1. **Blocking — none found.** No clipped content, no colour-only state, no inaccessible control
   introduced at either width.
2. **Important — none outstanding.** (Found and fixed during review: the summary/button order
   initially hid terms errors below the fold at 320 — the summary sits directly above the
   always-enabled button, and the first invalid field takes focus so the eye is led up to the
   inline error.)
3. **Polish (recorded, not blocking):** the ivory selected-chip fill is subtle against the white
   card at low brightness; the 2px `borderStrong` + 700 weight carry the signal, which was the
   deliberate three-channel choice over the old brand-fill pill. User-reported entry chips use a
   dashed border — visually distinct from caterer chips in both raster passes reviewed.

## Evidence inventory (this round)

- Renders: `.rendercheck/out/round2/*.png` — 14 files, 320 (narrow) and 390 (normal):
  eventbuilder start/draft/errors/custom, workspace, vendor fixture view, vendor-requests,
  host-requests. Static harness caveat: `TextInput` renders no DOM node in evidence pages
  (pre-existing shim behavior); typed values are proven live by smoke instead.
- Smoke: `.rendercheck/smoke-live.mjs` — **108/108** (was 88; +20 for reveal/focus/clear,
  checkmarks, special request, custom entries, caterer view, before-ack visibility).
- Tests: **934/0** (core 102, admin 403, mobile 429). Typecheck 0. Audit 0.
- Not run / not claimed: any EAS or APK build (forbidden this round), device checks (see
  PROGRESS round 18 for the outstanding device-only list).
