# Skill applicability ledger — V1 usability remediation (D-030, owner Android report)

**Round:** V1 usability remediation (2026-12-14) — fix the discoverability/navigation blockers
in the owner's Android screenshots + report (planner entry, persona orientation, equipment
return placement, control wrapping, hardware Back) plus additional first-time-user findings;
preserve the synthetic/local boundary, safety wording and core authorization; no build; V2-B
stays paused. `docs/skills/README.md` re-read this round; the playbooks below were read in full
earlier this session and were the checklist for the UI/behavior decisions made here.

| # | Source | Applicable? | Application this round |
|---|--------|-------------|------------------------|
| 1 | UI UX Pro Max | Indirect | No new visual system; existing tokens/idioms only (plan action card, count clusters). |
| 2 | Addy Osmani agent-skills | Yes | Evidence-first (screenshots treated as evidence, not a bug list); behavior tests written with the code; gates rerun end-to-end before handoff. |
| 3 | Impeccable | Yes | Critique of actual renders (before/after PNGs) ranked blocking → polish; dead control (vendor accept) found and fixed in the same pass. |
| 4 | Anthropic frontend-design | Yes | Real copy for every new surface (task lines, orientation hint, note requirement); action labels match outcomes ("Record equipment return (demo)", not "Submit"). |
| 5 | MengTo beautiful-shadows | No | No elevation/shadow changes. |
| 6 | Superfuture design-review | Yes | Reviewed the actual 320 px renders before/after; hierarchy, label/control association, state copy; no telemetry. |
| 7 | shadcn/ui | No | Native RN surfaces only. |
| 8 | Impeccable adapt | Yes | 320 px narrow-width pass (equipment groups stack, clusters atomic), 44 px touch targets kept, no hover dependence; device/emulator gaps stated, not claimed. |
| 9 | wshobson interaction-design | Yes | Back = orientation/navigation, not a surprise exit; feedback above the fold; no new motion (reduced-motion contract untouched). |
| 10 | plugin87 UX/UI Agent Skills | Indirect | Objective gates: numeric contrast re-run, render-check regexes, test counts — measured, not self-reported. |
| 11 | AI Hero skills | Yes | DECISIONS (D-030), PROGRESS, SESSION_HANDOFF, ROADMAP, CHANGELOG, PILOT_RELEASE_PLAN §5d synchronized this round. |
| 12 | heydamir/unslop | Yes | Removed vague copy ("Log equipment return" ambiguity, overpromising tab descriptions) and one performative control (always-error accept button); quiet chrome kept. |
| 13 | Cloudflare security-audit-skill | Indirect | No authz change (core untouched; authorization tests still green); Back wiring reviewed for injection of state only; no live-system probing. |
| 14 | BuildWithOmar (PDF) | Yes | Brain/docs sync + visual verification before any build (build not requested — kept paused for owner review). |
| 15 | AmanBirdi (PDF) | Yes | Consolidated the journey (one planner entry per host surface, one equipment entry path), empty state invites the first action, no feature bloat. |

## Round decisions (skill-driven)
- **Responsive (8):** the equipment defect was root-caused as a single wrap-everything row;
  the fix makes the cluster atomic and wraps only *between* groups, then verified by re-rasterizing
  at 320 px with a rasterizer corrected to respect `min-width` and `flex-wrap` (the old
  unconditional wrap was inventing a layout React Native would not draw).
- **Honest evidence (6/8):** before/after PNGs are structure/copy/colour raster evidence from the
  real component DOM — explicitly **not** a device screenshot, TalkBack pass, text-zoom pass or
  gesture test; no emulator exists in this sandbox. The "before" set was regenerated from a
  pristine `c3928c3` worktree after a workspace cleanup lost the originals (stated in PROGRESS).
- **Interaction (9):** Back never swallows the event at root (returns `false` — expected Android
  behavior) and never destroys state (draft kept, switcher restores the exact prior session).
- **Product workflow (2/11):** every behavior change is pinned by a test in the same round;
  docs updated in the same commit as the code.

## Gaps (honest)
- **Not tested here:** real Android Back keypress, TalkBack/screen-reader traversal, font-size
  zoom, rotation, gesture navigation, offline behavior — owner/device checks, pending.
- **Left-edge floating widget:** judged OS-level from source evidence only (no absolute
  positioning in app source); a device screenshot would close this out.
- **Rasterizer** is a subset flexbox engine with DejaVu metrics — device text wrap will differ
  slightly; the live bundle (smoke 86/86) exercises the real interaction paths instead.
- **No EAS build** this round (correctly gated on owner review); installed APK predates all of
  this work (see `PILOT_RELEASE_PLAN.md` §5d).
