# Skill applicability ledger — V1 delivery (version-plan reconciliation, acceptance fixes, planned APK)

**Round:** V1 (D-029, 25%) — reconcile tree → record `docs/VERSION_PLAN.md` + D-029 (owner
directive text; neither existed in the repo) → verify actual state → V1 acceptance inspection with
fixes → planned APK via the authorized path. Playbooks were read **in full this session** (rounds
7 and 8: product-and-session-workflow, security-and-privacy, responsive-and-accessible-ui,
interaction-and-motion, design-system-and-frontend, visual-review-and-anti-slop,
components-and-shadcn-workflow); `docs/skills/README.md` (the full index, all 15 sources) likewise
read in full this session. No new decision class this round falls outside those reads; the ledger
below maps them to this round's actual decisions.

| # | Source | Applicable? | Application this round |
|---|--------|-------------|------------------------|
| 1 | UI UX Pro Max | Indirect | No new visual system; acceptance fixes only. |
| 2 | Addy Osmani agent-skills | Yes | Reconcile-from-evidence first (owner report was stale: actual HEAD `26da312`, 369 mobile tests, 77 smoke — not `bb77444`/362/62); gates before the build. |
| 3 | Impeccable | Yes | Polish/harden pass on existing screens (reduced motion, touch targets) before release; no new features in V1. |
| 4 | Anthropic frontend-design | Indirect | Tokens untouched; copy unchanged. |
| 5 | MengTo beautiful-shadows | No | No elevation changes. |
| 6 | Superfuture design-review | Yes | Acceptance inspection of the running app at multiple widths (320 px raster + live bundle); no telemetry. |
| 7 | shadcn/ui | No | Native RN surfaces only. |
| 8 | Impeccable adapt | Yes | 44 px touch-target compliance, reduced-motion respect, narrow-width check, honest device-gap reporting. |
| 9 | wshobson interaction-design | Yes | Reduced motion honored for the welcome entrance (static resting state preserved); no other motion exists. |
| 10 | plugin87 UX/UI Agent Skills | Indirect | Objective checks: WCAG ratios computed numerically, not eyeballed. |
| 11 | AI Hero skills | Yes | VERSION_PLAN/DECISIONS/PROGRESS/SESSION_HANDOFF synchronized for cross-session handoff. |
| 12 | heydamir/unslop | Indirect | No new ornament; fixes only. |
| 13 | Cloudflare security-audit-skill | Yes | Release gates: gitleaks preflight is part of the pipeline; build authorization recorded as an explicit owner decision (D-029); APK/URL exposure rules honored; no authz changes. |
| 14 | BuildWithOmar (PDF) | Yes | Brain sync (VERSION_PLAN, DECISIONS D-029, PROGRESS, SESSION_HANDOFF); visual verification before build. |
| 15 | AmanBirdi (PDF) | Yes | V1 = validated MVP slice, no bloat: fixes + build only; V2 explicitly deferred until V1 delivered. |

## Round decisions
- `docs/VERSION_PLAN.md` and D-029 did not exist; both were created **from the owner directive
  verbatim** (structure only; V2–V4 scope left "to be detailed when each version starts" — nothing
  invented).
- Owner-reported state (bb77444 / 362 / 62) was one round behind; the actual worktree
  (26da312 / 369 / 77) is the V1 candidate. Local rounds preserved; nothing reverted.
- The directive's "once V1 acceptance passes, prepare the APK" is recorded in D-029 as the owner's
  approval for the single planned V1 build through the authorized pipeline (reviewer gate still
  owned by the owner in the browser; retry still asks first).
- versionName bumped `0.1.0` → `0.25.0` so the V1 build is identifiable on-device (25% framing);
  versionCode stays at the banked 2 (one unused build slot = the planned V1 build).

## Acceptance fixes applied (findings → fix → verify)
1. **Reduced motion not honored** (welcome entrance + idle rocking) — fixed with
   `AccessibilityInfo.isReduceMotionEnabled` + `reduceMotionChanged` (native) and the
   `prefers-reduced-motion` media query (web); reduced motion now leaves the resting screen
   static. Verify: smoke + code guard.
2. **Sub-minimum touch targets** (builder chips 34 px, reconciliation steppers 36 px) — both raised
   to `tokens.touchTargetMin` (44). Verify: styles + rendered layout unchanged otherwise.
3. Contrast re-verified numerically for every token pair the new UI uses (see PROGRESS evidence).
4. Narrow layout verified by 320 px rasterization of the densest screen; hierarchy/safe areas/
   floating controls already test-guarded (status-bar inset, no-absolute-overlay, tab padding).

## Correction (owner directive, round 10)
The round-9 `versionName 0.25.0` choice mixed the milestone percentage into the package version.
Corrected per the owner: package versions stay conventional — **0.2.0** (next after baseline
0.1.0) for both `app.json` (versionName the APK reports) and `apps/mobile/package.json` — while the
milestone lives in the release-notes heading **"V1 — 25%"** (`CHANGELOG.md`). versionCode stays 2.
