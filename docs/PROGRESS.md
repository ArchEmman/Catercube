# CaterCube progress log

## Current snapshot - session date 2026-12-04 (Session 30 round 24 - sandbox reset RECOVERED (HEAD restored to origin 8b03fb4, gates green); V2-B paused; redesign review posture ARMED (read-only, 5 focus areas); no redesign deliverable yet; no build)

- **Directive round 24:** V2-B remains paused. Once UX provides the redesigned live preview or a
  separate PR, review it READ-ONLY for preservation of V1 behavior, authorization, synthetic/demo
  disclosure, allergy acknowledgements, and truthful simulated states. No parallel UI
  implementation, no merging of the redesign, no EAS. Report concrete issues with evidence.
- **Sandbox reset RECOVERED (transparent record):** the workspace was re-created as a fresh clone
  (reflog: clone -> checkout at the branch-point commit `9a028f9`) with the session snapshot
  restored on top as 138 dirty files (36 modified vs the base + 102 untracked-vs-base). Diagnosis:
  the restored content was the session's committed state with HEAD/index left at the base, so
  `git diff <tip>` mis-read restored-untracked files as deletions (index-invisibility). Recovery:
  verified origin first (`origin/arena/93c462e8-catercube` = `8b03fb4`, the last pushed CI-green
  tip), then `git reset 8b03fb4` (mixed) -> **working tree CLEAN, HEAD = `8b03fb4`**; nothing was
  lost (the last two turns had ended with clean trees and pushed commits). Environment rebuilt
  (npm ci + jsdom/esbuild/react-native-web harness extras). **Gates certified identical to
  pre-reset: typecheck 0; core 105/105; admin 403/403; mobile 431/431; smoke 112/112.**
- **Redesign review posture (ARMED, not yet needed):** no redesigned live preview or PR exists on
  the remote (PR list: only the standing docs PR #1; no new branches; the UX branch was cleaned up
  after PR #3 merged). When it arrives, this session reviews READ-ONLY against the five owner
  focus areas, concretely: (1) V1 behavior preserved - full suite + smoke + journey parity, no
  renamed/removed guarantees; (2) authorization - core authz untouched, projections/deny-by-default
  intact, admin still out of the switcher; (3) synthetic/demo disclosure - byte-preserved
  disclosure sentence, demo framing on every new control, no real-ops implications; (4) allergy
  acknowledgements - the unverified-report and dish-request acks still required and recorded,
  canonical gate unchanged; (5) truthful simulated states - no agreed/guaranteed language for
  pending items, statuses match the engine, no fixture IDs in copy. Report = concrete issues +
  file/test evidence; no merge, no V2-B start, no EAS.
- **Unchanged:** V2-B PAUSED; D-012 OPEN; `productionAuthReady=false`; the delivered vc-4 APK
  (`40de354f`, source `21eba77`, sha256 `8644ef3f...e2a4`) remains the latest artifact; device
  checks untested until performed; the record push's auto-triggered gated run is cancelled
  unapproved.

## Current snapshot - session date 2026-12-04 (Session 30 round 23 - versionCode-4 build DELIVERED on owner authorization: candidate 21eba77 verified exact, run resumed, gate approved, build FINISHED, no payment prompt; not submitted/released; V2-B paused; D-012 OPEN)

- **Directive round 23:** build the vc-4 candidate at
  `21eba772cef8060e0f252448184b8b5dfe8cba32`; verify the EAS run targets that exact SHA; stop on
  any payment/upgrade prompt; report build ID, APK sha256, version name/code, artifact status; do
  not submit or release.
- **Authorization chain:** pre-verification (HEAD == origin tip == the owner-stated SHA; tree
  clean; versionCode 4 in the tree; the cancelled run `50398118284` headSha == the exact SHA) ->
  the run was RESUMED by rerun (same workflow, same commit - no new commits/pushes) -> preflight +
  Gitleaks success -> the owner approved the `eas-pilot` gate in the browser -> the EAS job ran
  (started 2026-12-18T22:14:46Z platform time; record-date caveat standing, conflict UNRESOLVED) ->
  both jobs success. No payment or upgrade prompt appeared.
- **DELIVERED (from the run's `APK_READY` annotation):** EAS build
  **`40de354f-52b4-45c9-887e-af076a1e0a59` FINISHED**; **versionName 0.2.0, versionCode 4**;
  source `21eba772cef8060e0f252448184b8b5dfe8cba32`; **APK sha256
  `8644ef3fa749a86c8b11ee9c89916dce39e816ab81c51a16b3522f78e028e2a4`**. Full record in
  `docs/PILOT_RELEASE_PLAN.md` section 5 (vc-4 table). **Not submitted, not released** - the
  installable APK stays in Expo's authenticated build area (URL never printed); retrieval =
  Expo dashboard -> Builds -> build ID.
- **Device checks UNTESTED UNTIL PERFORMED** - now on the vc-4 APK: the remediation + round-2
  fixes (planner on Overview, task-oriented switching, grouped equipment controls, Android Back;
  dish special requests; user-reported allergy/dietary entries with the unverified-report
  acknowledgement; dish-request allergen warnings), the versionCode 3 -> 4 upgrade path, TalkBack,
  larger text, gestures, offline behaviour.
- **Record push note:** this record push triggers one gated EAS run - cancelled unapproved per
  the standing direction. **V2-B PAUSED** (checklist gated on the independent UX audit + owner
  on-device verification). D-012 OPEN; `productionAuthReady=false`.

## Current snapshot - session date 2026-12-04 (Session 30 round 22 - versionCode-4 build candidate PREPARED and recorded from the integrated V1 code: bump 3 -> 4 verified against build config; NOT built; candidate SHA reported for owner review; EAS runs cancelled; V2-B paused; D-012 OPEN)

- **Directive round 22:** prepare a versionCode-4-or-higher Android build candidate from the
  integrated V1 code; verify intended source SHA, version bump, and build configuration; report
  the exact candidate SHA, diff, and CI status for review; do NOT produce or submit an APK without
  separate owner authorization; cancel any EAS run the candidate push triggers; D-012 OPEN;
  productionAuthReady=false; V2-B paused.
- **Verification before the bump:** the integrated tip (`ea6b7e4`, containing PR #3 merge
  `4566971`) has versionName `0.2.0` / versionCode `3`; profile `pilot-android` = internal
  distribution + APK + `autoIncrement: false` + `appVersionSource: local` (build number managed
  by the branch's `app.json` bump - the standing gate's mechanism); no test pins a specific
  versionCode value (pilot-release-profile.test.ts asserts existence only).
- **The candidate:** one commit on top of the integrated tip - `android.versionCode` 3 -> 4
  (versionName unchanged, vc-2 -> vc-3 precedent), CHANGELOG section retitled to the recorded
  candidate, PILOT_RELEASE_PLAN section 7 candidate record, this snapshot, handoff note. Code
  diff = NONE outside `app.json` versionCode + docs (the app/core trees are the verified
  integrated V1 code). Candidate SHA reported to the owner in the round-22 report; gates re-run
  at the candidate before push: typecheck 0; core 105/105; admin 403/403; mobile 431/431; smoke
  112/112.
- **Build state:** NOT built, NOT submitted. The candidate push's auto-triggered EAS run is
  cancelled per the owner's standing direction; CI on the candidate must be green and is reported.
  A build runs ONLY after the owner authorizes the exact candidate SHA; if the owner authorizes,
  the push-triggered gated workflow is the path (eas-pilot approval in the browser, stop on
  payment/upgrade, report build ID / source SHA / version name+code / APK sha256). The delivered
  vc-3 APK (`898a6b48`, source `da5df7a`) does NOT contain the round-2 fixes.
- **Unchanged:** V2-B PAUSED (checklist gated on the independent UX audit + owner on-device
  verification); D-012 OPEN; `productionAuthReady=false`; device checks untested until performed.

## Current snapshot - session date 2026-12-04 (Session 30 round 21 - V1 INTEGRATION COMPLETE: PR #3 merged at 4566971 from owner-named head 72faace after head/gates verification; merge-push EAS run cancelled per owner direction - NO APK; V2-B paused; D-012 OPEN)

- **Directive round 21:** V1 integration only - merge PR #3 (arena/4457c257-catercube) at current
  head 72faace572116c71669be7dba59454cf4ee6e0a2 into 93c; report merge SHA, CI status, EAS status;
  cancel any run that would build (NO APK); a new APK requires separate owner authorization with
  versionCode >= 4 from a reviewed candidate SHA; do not start V2-B; D-012 OPEN;
  productionAuthReady=false; do not push held docs records separately unless needed for the
  integration record.
- **Pre-merge verification at the owner-named head:** PR #3 headRefOid == 72faace572116c71669be7
  dba59454cf4ee6e0a2 EXACTLY (owner-stated SHA matched); MERGEABLE/CLEAN; all head check-runs
  success; the delta b9e3176 -> 72faace is DOCS-ONLY (one commit, CHANGELOG + 3 docs files) and
  the code trees (packages/, apps/, .github/, app.json incl. versionCode 3) are byte-identical to
  the b9e3176 head whose full gates this session ran: typecheck 0; core 105/105; admin 403/403
  (clock-pinned fixture fixed upstream); mobile 431/431; smoke 112/112.
- **Merged:** PR #3 -> 93c via merge commit **`45669715e43bfa7943e2f058f7b82581d38e3e89`**
  (mergedAt 2026-12-18T21:55:14Z; record dates caveat standing, conflict UNRESOLVED). The merge
  push created CI run 50396456068 (SUCCESS, 1m2s) and EAS run 50396456118 (CANCELLED per the
  owner's explicit direction - no APK produced, no build submitted).
- **Held record integrated:** the round-19 held commit (CI time-bomb record) was rebased onto the
  merge commit (now 8f6dd3a) and ships WITH this integration record per the owner's carve-out -
  not pushed separately. Its proposed fixture fix was implemented upstream by the UX session
  (nowIso-injected mutation tests), verified green at 72faace.
- **State after integration:** 93c tip carries the full V1 remediation + findings-round-2 work;
  versionCode remains 3 (no bump in PR #3); **no APK was produced for the round-2 fixes** - the
  delivered vc-3 APK (build 898a6b48) does NOT contain them; a new APK requires the owner's
  separate authorization, versionCode >= 4, from a reviewed candidate SHA (standing gate in
  PILOT_RELEASE_PLAN section 7). V2-B PAUSED (V2-B checklist still gated on the independent UX
  audit + owner on-device verification). D-012 OPEN; productionAuthReady=false. The record push
  below triggers one gated EAS run - cancelled per the same owner direction; V1 device checks
  (now including the round-2 fixes, once an authorized vc-4+ APK exists) remain untested until
  performed.

## Current snapshot - session date 2026-12-14 (Session 31 round 20 - two review blockers on PR #3 fixed: custom-only allergy behind a required acknowledgement + allergen mentions in per-dish requests run through safety review; gates green; NO build; PR #3 kept open for review)

- **Scope:** follow-up PR #3 (`arena/4457c257-catercube`), no merge, no V2-B, no EAS, no APK
  (versionCode-3 stays the latest build; any further build needs new explicit owner approval).
  Owner directed: fix the two blockers before requesting review, then record the revised safety
  decision (D-031 revision) and rerun every gate.
- **Blocker 1 - custom-only allergy:** a user can now submit `hasAllergies` with ONLY
  user-reported entries — no forced known-allergen selection. Custom entries remain separate
  from canonical allergens and are not automatically matched against the menu, but they **now
  enter the safety evaluator** (`DietarySafetyInput.customReportedAllergies`), which produces
  the required `USER_REPORTED_ALLERGY_UNVERIFIED:client` acknowledgement (warning, attention,
  ack-required): user-reported, unverified, NOT automatically matched against the menu, no
  allergen-free guarantee. A custom-only allergy can proceed only through that explicit
  acknowledgement path. **Safety-evaluation behavior changed (additive)** — superseding the
  round-19 "not inputs to the safety engine / no safety-engine behavior changed" statement
  (D-031 decision 2 corrected in place; revision records the change). Brief stores
  `allergens: []` (never an invented declaration);
  `ALLERGY_DECLARED_WITHOUT_ALLERGEN` suppressed only when custom entries exist. Notes-only,
  unknown canonical labels, and `hasAllergies=false`+custom remain rejected;
  `NO_ALLERGEN_GUARANTEE` unchanged.
- **Blocker 2 - allergen text in a dish request:** per-dish requests are checked for mentions
  of known allergens (`analyzeFreeTextAllergens` now runs over `specialRequests` texts); those
  mentions produce a required warning/acknowledgement — undeclared mentions raise
  `ALLERGEN_MENTIONED_IN_DISH_REQUEST` (attention, ack-required). The text still remains a
  request — not a canonical allergen, approved menu option, or agreed modification. Pinned
  tests: text stays verbatim, no `selectedCustomizations`, no pricing change; declared
  mentions do not double-warn. Acknowledgement rides the existing
  `safetyConflictAcknowledgement.acknowledgedFlagIds` (`code:discriminator`), so the caterer's
  brief card shows the host-ack-on-file lines BEFORE the Acknowledge button; host sees both
  warnings in the safety review before Send.
- **Also fixed (test harness, not product):** `booking-create.test.ts` mutation tests called
  `handleBookingCreate` without the harness's pinned `nowIso`, so they used the real sandbox
  clock (observed `date -u` = 2026-12-18), which had passed the fixture's 48h floor
  (event date 2026-12-19 10:00). Both now pass `nowIso: NOW_ISO` exactly like `run()` —
  deterministic regardless of wall clock. No product code involved.
- **Evidence:** typecheck 0; tests **939/0** (core booking-request 33, core safety suite,
  admin booking-create 28, mobile event-builder 65, full monorepo 939 pass / 0 fail);
  smoke-live **112/112** (custom-only send succeeds; both warnings visible pre-send; caterer
  sees both host-ack lines before acking; 'no peanuts' request round-trips as a request);
  audit 0; renders regenerated (render-event-builder + render-firstjourney) and reviewed as
  images: eventbuilder-custom shows both safety-review warnings, firstjourney vendor/host
  cards show the host-ack-on-file line above the Acknowledge button; 20 PNGs in
  `.rendercheck/out/round2/`. CI: CaterCube CI **success** on `2879b79` (run 50390188480)
  and on `b9e3176` (runs 50390660226, 50390651145). Honest limits: static images + live DOM
  smoke are not a device or TalkBack pass; offline use remains owner-reported only.
- **Records:** D-031 revision (custom-only + dish-request flags, guardrail check);
  SESSION_HANDOFF updated; PR #3 body updated for review.

## Current snapshot - session date 2026-12-14 (Session 31 round 19 - owner's four V1 usability findings IMPLEMENTED on a follow-up PR against current 93c; gates green; NO build; V2-B untouched)

- **Scope:** findings 1-4 from the owner (dish special requests, user-reported allergy/dietary
  entries, checkmark-free selected state, reveal-on-send form validation), on branch
  `arena/4457c257-catercube` fast-forwarded onto current 93c (`3fdf88e`, which carries the
  merged PR #2 + the versionCode-3 build records), then merged with the base's later read-only
  review commit `47668a0` (PROGRESS conflict resolved keeping BOTH round sections — their
  round 18 review below, this round 19 above). Follow-up PR opened for owner review;
  NOT merged; NO EAS/APK (any further APK needs a new explicit owner authorization); V2-B not
  started; D-012 open; `productionAuthReady=false` untouched.
- **Design (D-031, full rationale in `docs/DECISIONS.md`):** per-dish `specialRequests` ride a
  distinct core field (length-checked only, never a customization, never pricing; confirm-or-
  decline wording on the caterer card, "not agreed until they confirm" on the host card);
  `customReportedAllergies`/`customReportedDietary` ride the safety brief as user-reported text
  (never canonicalized, never satisfy the structured-allergen rule, not inputs to the safety
  engine, visible before acknowledgement with the no-guarantee/no-automatic-check caption);
  selected state = ivory fill + 2px strong border + weight step (✓ removed from chips and
  caterer/dish cards; timeline ✓ preserved); Send stays enabled except while sending and a
  failed attempt reveals a section-prefixed error summary, inline errors, focus on the first
  invalid text field, scroll to its section, and per-field clear-on-correct. Real gap found and
  fixed en route: the mobile submit hardcoded the terms version (the checkbox had been enforced
  only by the disabled button) — it now fails validation visibly when unchecked, regression
  tested. Applicability ledger: `docs/SKILL_LEDGER_V1_FINDINGS_ROUND2.md`.
- **Least-privilege review (before deciding visibility):** `projectBookingForPrincipal` passes
  `selectedSpecialRequests` through like `selectedCustomizations` (all authorized readers;
  assigned field roles only after assignment — deny-by-default pinned by test); user-reported
  entries ride the existing brief (same readers as today); vendor venue redaction unchanged and
  re-pinned. Admin console display of the new fields: not added (mobile pilot scope; noted as
  optional follow-up).
- **Gates (exact):** typecheck **0 errors**; tests **934/0** (core **102** = 92+10 new,
  admin **403**, mobile **429** = 418+11 new); smoke-live **108/108** (was 88; +20 checks:
  reveal-on-send + venue/terms errors + focus-to-venue + clear-on-correct, checkmark absence +
  preserved checked state, special-request typing, custom entry add/user-reported marking,
  caterer view confirm-or-decline wording, user-reported entries visible BEFORE vendor ack);
  `npm audit` **0 vulnerabilities**; all render scripts + contrast + mode-check exit 0.
- **Render evidence (reviewed as images, not text):** `.rendercheck/out/round2/` — 14 PNGs at
  **320 (narrow) and 390 (normal)**: eventbuilder start/draft/errors/custom, workspace,
  vendor fixture view, vendor-requests, host-requests. New render pages build the record
  through the REAL core chain (special request + both custom-entry channels) and render the
  REAL App as vendor and host; new App render seam `initialBookings` (evidence only). Static
  harness caveat: TextInput renders no DOM node in evidence pages (pre-existing) — typed
  values are proven by the live smoke instead. Visual review ranked: no blocking findings;
  one polish note recorded in the ledger.
- **Owner's prior-round outcomes PRESERVED as regression checks (all re-verified green):**
  Plan an event on Overview + close-from-step-1, caterers browsing-only, post-send route hint,
  persona task lines + landing, admin excluded, per-item equipment clusters + note gate +
  'Record equipment return (demo)', Android Back priority order, first-time extras (ack gate,
  banners, My Kitchen, Equipment tab), guidance lines ('record the simulated CaterCube
  dispatch', 'Who acts next', stage a11y labels), entry-preview suppression, all locked copy
  pins (smoke + tests), disclosure wording byte-preserved.
- **Still open:** V1 device-only checks remain UNTESTED (8): Back keypress per context,
  TalkBack (now including the new chips/summary/labels), text scaling, gestures, offline walk
  (owner-reported only), rebuilt APK (versionCode 3 exists = build `898a6b48`; any FURTHER
  APK needs new explicit authorization — none requested), floating-widget confirmation, and an
  unbriefed first-run walkthrough (no participant available — NO user validation claimed).

## Current snapshot - session date 2026-12-04 (Session 30 round 19 - PR #3 reviewed READ-ONLY with run evidence: all owner focus areas PASS; sandbox-only 2-test admin divergence root-caused to clock drift (base == head, CI green on GitHub); V2-B paused; no app edits; no merge; no build)

- **Directive round 19:** review PR #3 read-only after the UX session updated it; verify (a) a
  custom-only allergy proceeds only through the explicit acknowledgement path, (b) arbitrary allergy
  text never becomes a recognized allergen, (c) allergen-related dish requests enter
  warning/acknowledgement handling without changing the option allowlist or pricing; check
  projections, caterer acknowledgement, field-role assignment, and the full V1/V2-A regression
  list; report pass/fail with file/test evidence; no app edits, no merge, no V2-B, no EAS.
- **PR #3 shape:** head `ba30f3e4d81cd5b7e6001b05897cde52a14f374d` (base = `47668a0`, MERGEABLE/
  CLEAN, all head check-runs success incl. the CI npm-test step on GitHub). Diff: additive core
  fields (`customReportedAllergies?`/`customReportedDietary?` on the brief,
  `selectedSpecialRequests?` on the record/view), `specialRequest?` per selection, new
  `normalizeCustomReportedEntries` (trim/dedupe/<=120 chars/<=8, never canonicalized), special
  requests length-only (<=200). **NOT touched:** safety.ts/lexicon, pricing.ts, fixtures.ts,
  booking.ts (vendor ack flow), api-client, secure-session, .github, app.json (versionCode stays 3).
- **Focus verdicts (all PASS, evidence in the review record):** (a) custom-only allergy is
  REJECTED by the engine (stronger than ack-only) and any allergy booking proceeds only through the
  engine-enforced `safetyAcknowledgement` path; (b) custom text is never canonicalized/merged into
  `allergens` and cannot satisfy the structured requirement (tests pin both); (c) special requests
  are length-only, never checked against declared options (same words accepted as request,
  REJECTED as customization), pricing untouched, "await caterer confirmation (not agreed)" audit +
  UI framing. Projections additive + deny-by-default intact; vendor ack covers the brief (custom
  entries ride it); field-role test pins ASSIGNED-only visibility.
- **Gates run in an isolated temp worktree at ba30f3e:** typecheck 0; core 102/102 (+10); mobile
  429/429 (+18); smoke 108/108 (+22). **Admin 401/2 in the sandbox ONLY** - the two mutation-proof
  tests (booking-create.test.ts:474 'MUTATION 1/2', hardcoded `eventDateIso: 2026-12-19T10:00Z` vs
  the sandbox clock `2026-12-18T21:02Z` < the 48h floor -> 422). **Identical failure at the PR's
  base `47668a0` (verified in our own worktree) - NOT a PR #3 regression**; GitHub CI passed the
  same npm-test step on both heads (runs 49976452961, 49976445518) and on our base. Sandbox clock
  drift also corroborates the standing record-dates-vs-run-dates conflict (still UNRESOLVED).
- **Recorded limitation (follow-up candidate):** allergen WORDS inside a dish special request do
  NOT raise the dietary-safety flag machinery (`evaluateDietarySafety` receives only
  `freeTextNotes`); requests carry the not-agreed + caterer-confirm framing instead. Matches the
  round-18 model's warning to scan per-dish notes - owner/UX to decide.
- **POST-REVIEW INCIDENT (recorded, awaiting owner/UX action):** the round-19 docs push (d265e0c)
  turned CI RED - the npm-test step failed on GitHub (run 50388071124, ONLY that step; typecheck +
  audit green; the push touched 2 docs files, zero code). Root cause: the admin mutation-proof
  fixture hardcodes `eventDateIso: 2026-12-19T10:00:00.000Z` and asserts a 201 create against the
  REAL clock; the 48h floor is now violated on every runner (real time 2026-12-18T21:05Z = ~13h
  before the event). The last green CI (PR #3 head, run 49976452961) started 2026-12-17T04:28Z =
  ~54h margin; the real clock crossed the boundary 2026-12-17T10:00Z between the two runs. **This
  is a deterministic time-bomb in the pre-existing fixture, not caused by any code change** (base
  == head == docs-push behavior once the clock passed). Proposed fix (owner/UX to apply - NOT
  patched by this session to avoid concurrent-edit risk with the active UX session): make the
  fixture's event date clock-relative (e.g. NOW + 72h) or inject a fixed nowIso, in
  apps/admin/src/lib/booking-create.test.ts. The record commit for this round is HELD UNPUSHED
  locally so the red branch is not hammered with further failing docs-push runs; push together
  with the fixture fix or on the owner's word.
- **Discipline:** zero app-source edits; PR #3 NOT merged; V2-B paused; no EAS triggered by this
  session; the docs push's auto-triggered gated run was cancelled unapproved (50388070975). D-012
  OPEN; `productionAuthReady=false`. New-APK gate standing: owner approval + versionCode > 3 +
  recorded reviewed candidate SHA.

## Current snapshot - session date 2026-12-04 (Session 30 round 18 - read-only technical review of custom dietary/request data handling delivered (safe additive model + persona matrix); V2-B paused; no app edits; no build)
- **Directive round 18:** keep V2-B paused and make no overlapping mobile UI edits while the UX
  session handles the V1 follow-up; review read-only the proposed data handling (canonical allergen
  validation, dish-option allowlist, booking persistence, role-scoped projections) and report a
  safe additive model for custom per-dish requests and custom user-reported allergy/dietary
  entries with persona visibility; when the follow-up PR is ready, review (not merge) that core
  guarantees/authorization stay intact and V1/V2-A is preserved; no V2-B, no EAS; a new APK needs
  the owner's separate approval with versionCode > 3 and a recorded reviewed candidate SHA.
- **Delivered:** `docs/TECHNICAL_REVIEW_CUSTOM_DIETARY_DATA.md` - the four seams verified by
  reading source (lexicon + canonicalize/normalize rejection paths at `safety.ts:83/:119` and
  `booking-request.ts:97/:265-286`; the free-text-alone-insufficient rule `booking-request.ts:279-282`;
  closed dietary-preference list; option allowlist `resolveSelectedItems:114-157`; in-memory demo
  persistence with tokens-only `secure-session.ts`; projection `authz.ts:124` with
  `booking:read:40-60`, admin blanket `:37-39`, commercials hidden from field roles, vendor venue
  masking, safetyBrief + selectedCustomizations projected to every authorized reader) + the
  additive model (per-selection optional `note` NOT parsed into the allowlist, safety-scanned,
  quote-neutral; unrecognized allergy reports stored OUTSIDE `allergens[]` with an additive
  critical ack-required flag reusing the vendor-brief ack; closed preference list unchanged) + the
  persona visibility matrix (author + assigned vendor/crew/supervisor + admin see; everyone else
  gets null via deny-by-default) + the 7-point review checklist for the follow-up PR.
- **Standing gates recorded:** `docs/PILOT_RELEASE_PLAN.md` section 7 now carries the new-build
  gate (owner separate approval; versionCode > 3; recorded reviewed candidate SHA). V2-B paused;
  zero app-source edits this round (docs-only); no EAS triggered; the docs push's auto-triggered
  gated run is cancelled unapproved. UX follow-up PR: does not exist yet on the remote (checked).
  D-012 OPEN; `productionAuthReady=false`.

## Current snapshot - session date 2026-12-04 (Session 30 round 17 - owner-authorized versionCode-3 remediation build DELIVERED: PR #2 integrated after all four pre-merge gates, single run, build FINISHED; V2-B still paused; device checks untested)

- **Directive round 17:** the owner authorized ONE versionCode-3 V1 usability-remediation build.
  Wait for the UX session's versionCode-3 update on PR #2; verify exact head, versionCode 3, clean
  merge state, passing checks (stop and report on any failure - no merge/build); integrate PR #2
  into 93c only, preserving V2-A and the D-029/V2-B gate; let the push-triggered workflow create
  the single authorized run; verify it targets the merged SHA; no other pushes, no retry, stop on
  payment/upgrade; report build ID, source SHA, version name/code, APK sha256.
- **Pre-merge gates (all four verified before acting):** PR head `9cb5ee00837aaf59c28b840ed3c422717d767a67`
  (exact); `android.versionCode: 3` in the head tree; MERGEABLE/CLEAN with 0 conflict markers; all
  head check-runs success. On that basis PR #2 was merged into 93c with a merge commit -
  integration SHA **`da5df7af69b38e56a5b311c6c8967e18f964255d`** (`da5df7a`); the UX session's
  commits preserved; V2-A present in the merged tree; no app-source edits from this session; the
  D-029/V2-B gate untouched (V2-B still paused).
- **The single authorized run:** the integration push created EAS run `49950854978`; verified
  `headSha = da5df7af69b38e56a5b311c6c8967e18f964255d` (the exact merged SHA); no other push was
  made. Preflight + Gitleaks success; the owner approved the `eas-pilot` gate in the browser; both
  jobs **success** (run total 37m23s). No payment/upgrade prompt; no retry.
- **DELIVERED (facts read from the run's `APK_READY` annotation via the API):** EAS build
  **`898a6b48-a687-4fee-b6d0-7d8901ac89f2` FINISHED**; **versionName 0.2.0, versionCode 3**;
  source `da5df7af69b38e56a5b311c6c8967e18f964255d`; **APK sha256
  `df5fab7fc0249de23e7467fdd12060f146dba14136d28344af48d9a3e0911314`**. Full record in
  `docs/PILOT_RELEASE_PLAN.md` section 5 (remediation table). APK + URL never printed;
  retrieval stays Expo-dashboard-only.
- **Record dates vs. run dates (standing caveat, conflict UNRESOLVED):** record/review date =
  session clock 2026-12-04; the gated job's platform start timestamp reads 2026-12-17T01:57:36Z
  per the API.
- **Still open:** V1 device checks UNTESTED UNTIL PERFORMED - now including the versionCode 2 -> 3
  install-over-V0 upgrade path and the four remediation fixes; V2-B paused (checklist waits on the
  independent UX audit + on-device verification); D-012 OPEN; `productionAuthReady=false`. This
  record push's auto-triggered gated run is cancelled unapproved.

## Current snapshot — session date 2026-12-14 (Session 31 round 17 — independent-audit friction addressed: state-specific what-happens-next / who-acts-next guidance + field-stage accessible names; base reconciled; gates green; NO build)

- **Directive round 17:** address the independent audit's two major-friction findings with
  state-specific guidance (after caterer acceptance the HOST must return and record the simulated
  dispatch before the crew can proceed; the CREW's field/return tasks must be distinguishable from
  the SUPERVISOR's discrepancy review and closeout), add deliberate accessible names/hints to the
  field-stage actions with tests, re-render + rerun smoke, then reconcile PR #2 against the 93c
  base without losing either branch's work. No merge, no build.
- **Guidance model:** new pure `nextStepGuidance(status, role)` in `first-journey.ts` — host
  `VENDOR_ACCEPTED` line states the dispatch is next and the crew cannot start until it is
  recorded; crew lines walk pickup → arrival → brief → serving → equipment return and hand off
  at `EQUIPMENT_RETURNED` ("Your field tasks are done. Who acts next: the supervisor…");
  supervisor lines name "Who acts next: you" for review/sign-off; the vendor line names the host
  as next mover. Terminal states return null; demo/safety boundary pinned by test. Rendered as a
  boxed line on every booking card and via `EventOverviewModel.nextStep` on the Overview card
  (the logged-out entry preview suppresses it — no timeline/controls on that surface).
- **Field-stage a11y:** the four stage actions (pickup, venue arrival, safety-brief confirm,
  serving start) gained deliberate `accessibilityLabel` + `accessibilityHint` pairs, each hint
  naming the next stage; source-guarded by test.
- **Evidence this round:** typecheck 0; tests **912/0** (core 92 + admin 403 + mobile **417**,
  +7 guidance/a11y tests); **smoke 88/88** (+2: host dispatch guidance on Overview, supervisor
  who-acts-next); all render scripts + contrast + mode-check green; after-PNGs regenerated
  (Overview 1741 px tall — now includes the guidance box; switcher 2188 — entry suppression
  verified). **First-run usability check with an unbriefed participant: NOT PERFORMED — no
  participant is available in this sandbox; no user validation is claimed.**
- **Base reconciliation:** merged the 93c base (`3d2f98c` = `567ec5a` + the read-only PR #2
  DIRTY diagnosis) into this branch; conflicts in `DECISIONS.md` (kept BOTH: base's D-029
  planning-gate addendum + our D-030) and `PROGRESS.md` (kept BOTH: base's round 16 + our
  round 15, with this round on top); `SESSION_HANDOFF.md` and `VERSION_PLAN.md` merged clean.
  Neither branch's work lost; PR #2 stays open/review-only; no EAS triggered (the pilot workflow
  only fires on 93c pushes).
- **State:** no build; V2-B paused (now also gated by base's confirmed 50%-gate conditions);
  V1 owner acceptance pending; device-only checks unchanged (Back keypress, TalkBack, text
  scaling, gestures, offline = owner-reported only, rebuilt APK not built).

## Snapshot — session date 2026-12-04 (Session 30 round 16 — PR #2 inspected READ-ONLY (DIRTY diagnosis recorded); V2-B acceptance/regression checklist PREPARED, not implemented; zero app-source edits; no build)

- **Directive round 16:** keep V2-B paused and make no app-source edits; inspect PR #2
  (`arena/4457c257-catercube`, HEAD `0e998d1`, base = this branch) read-only and report why GitHub
  marks it DIRTY, with the conflicting files and behavior needing careful preservation; no rebase/
  resolve/cherry-pick/merge/build; in parallel prepare — but do not implement — the V2-B
  acceptance and regression checklist; wait for the independent UX audit before implementation.
- **DIRTY diagnosis (verified with `git merge-tree` at the actual merge base, read-only):**
  GitHub reports `mergeable: CONFLICTING`, `mergeStateStatus: DIRTY` because **three documentation
  files changed on BOTH sides since the merge base `c3928c3`**: `docs/DECISIONS.md`,
  `docs/PROGRESS.md`, `docs/SESSION_HANDOFF.md` — and only those three (the branch's fourth
  round-15 file, `docs/VERSION_PLAN.md`, was not touched by the PR, so it does not conflict; all
  app-source and harness files merge cleanly because **the PR was cut from `c3928c3`, i.e., WITH
  the V2-A work included** — confirmed: the PR's tree contains the V2-A customization suite,
  `OrderedMenuCard`, `toggleCustomization`/`toggleMenuItem`). Each conflict is the same shape:
  our round-15 additions (the 50%-gate confirmation + V2-B gating records) at the head of the
  same region where the PR adds its remediation records (D-030 in DECISIONS; the remediation
  snapshot in PROGRESS; the Session-31 update in SESSION_HANDOFF) — **add/add-adjacent, both
  additive, no deletions of the other side's content**. Resolution at integration time is
  record-merging (keep both), not code merging. The PR itself carries a real feature change to
  shared surfaces (see the behavior list in the round-16 report to the owner): planner moved to
  Overview/My-Events with Close-from-step-1, Caterers browsing-only, task-oriented persona
  switching + `getAppDestinationsForRole`, grouped equipment-return controls via the pure model
  (`stepEquipmentCount`/`equipmentCountGroups`/`equipmentReturnFormState`), Android-Back decision
  core (`android-back.ts`), renamed "Record equipment return (demo)", banners above the scroll
  area, vendor accept gated behind the allergy ack, a11y-prop shim fix. **Behavior needing careful
  preservation on integration:** the V2-A customization pass-through and engine-rejection tests +
  UI chips; `OrderedMenuCard`; the ops-dispatch simulation (fixture ops-lead actor, simulation
  note); the equipment-reconciliation engine invariants (demo note gate); reduced-motion tracker
  semantics; the disclosure sentence (byte-preserved per D-030); synthetic/local framing copy;
  core authorization (no core file in the PR — verified).
- **V2-B checklist PREPARED (not implemented):** `docs/V2B_ACCEPTANCE_CHECKLIST.md` — scope and
  core seams (decline = `booking:vendor_decide`, cancel = `booking:cancel`, existing
  `ALLOWED_TRANSITIONS`, timeline terminal collapse reuse), 10 explicit acceptance criteria
  (authorized + negative authz paths, allergy invariant, state-machine guards, audit/timeline,
  simulated framing, copy, a11y), and the full V1-journey regression list (model + core suites,
  the smoke walk at its post-remediation labels, evidence refresh). **Implementation starts only
  after the independent UX audit AND the owner's on-device verification.**
- **Discipline:** zero app-source edits this round (docs-only commit); PR #2 untouched (no
  rebase/resolve/cherry-pick/merge); no V2 or remediation build; the docs push's auto-triggered
  gated run is cancelled unapproved. V1 device checks remain **untested until performed**; D-012
  OPEN; `productionAuthReady=false`.

## Snapshot — session date 2026-12-04 (Session 30 round 15 — 50% planning gate CONFIRMED by the owner (V1 = cumulative base); V2-B paused on UX-handoff + on-device checks; app files untouched this round; no build)

- **Directive round 15:** the owner confirmed the qualitative V2 50% planning gate and that V1
  counts as its cumulative base. Keep V2-B paused until the UX remediation PR is reviewed and
  integrated AND the V1 usability fixes are checked on-device; do not edit the same app files
  concurrently with the UX branch; do not trigger a V2 or remediation APK build; preserve the V2-A
  work; report the exact SHA after the UX handoff is integrated.
- **Recorded:** the confirmation is in `docs/VERSION_PLAN.md` (V2 row + V2-B start conditions) and
  as a D-029 addendum in `docs/DECISIONS.md`. No numeric weights introduced (labels stay
  owner-defined).
- **UX handoff status (verified this round):** the remote has **no UX remediation branch or PR
  yet** (`git branch -r` → only `main` and this branch; PR list → only the standing docs PR #1
  from `arena/e4382f25-catercube`, untouched per its standing rule). Nothing to integrate yet, so
  the pre-integration SHA stands: **`c3928c3`**. When the UX branch/PR lands: review it, integrate
  it on this branch, and report the post-integration SHA (V2-B still stays paused until the
  on-device V1 usability checks are also done).
- **Concurrent-edit discipline honored:** **zero app-file edits this round** — docs-only commit —
  so no conflict is possible with the incoming UX branch regardless of which files it touches.
  V2-A work preserved untouched (`c6743bf`, carried through `9299e5d` and `c3928c3`).
- **Build state:** no V2 EAS build and no remediation build requested; the docs push's
  auto-triggered gated run is cancelled unapproved. V1 device checks (install-over-V0, real-device
  journey, usability-fix verification) remain **untested until performed**. D-012 OPEN;
  `productionAuthReady=false`.

## Snapshot — session date 2026-12-14 (Session 31 round 15 — V1 usability remediation from the owner's Android report: Plan an event on Overview, task-oriented role switching, grouped equipment-return controls, Android Back as in-app navigation; gates green; NO build; V1 owner acceptance still PENDING)

- **Directive round 15:** fix the V1 discoverability/navigation blockers the owner reported with
  their Android screenshots (11 files treated as evidence, not a complete bug list): no obvious
  way to start an event, unclear which persona to use, no findable equipment-return/damage entry,
  a damaged-count control wrapping away from its label, and hardware Back exiting the app.
  Preserve the synthetic/local-only boundary, safety wording and core authorization; keep V2-B
  paused; no EAS/APK build until the fixes are reviewed and explicitly authorized; verify narrow
  width/larger text as far as the sandbox allows and state evidence kinds honestly.
- **Owner device findings (recorded as OBSERVED ON THE INSTALLED V1 APK — EAS build
  `c240dde7…`, source `d13be84`, sha256 `41b6e267…850a9`):** (1) event creation was hard to
  discover; (2) the role/task flow was unclear — which demo persona to use and where it lands;
  (3) the equipment return/damage controls were confusing and wrapped (labels split from their
  +/- controls); (4) Android hardware Back exited the app unexpectedly from in-app screens.
  **Offline use of the demo journey is OWNER-REPORTED and not independently verified** (this
  sandbox has no device or emulator). **The remediation in `47ea69c` is NOT in that installed
  APK and is NOT yet verified on-device** — it exists as code plus static-render and
  logic-test evidence only; physical-device Back, TalkBack, text scaling, gestures, offline
  behavior and any rebuilt APK remain unverified until the owner installs and walks them.
- **Planner placement:** the host Overview always carries the prominent **Plan an event** action
  (`PlanEventActionCard`), and My Events' empty state carries the same action; the planner
  (`PlanEventCard`) renders on Overview and on My Events while open, with a **Close planner**
  control in its header (visible from step 1 — the old placement only appeared after a caterer
  was chosen). Caterers stays browsing-only with an orientation hint pointing at Overview. After
  a send the app lands on My Events (tab history records the origin surface so Back returns),
  and the banner — disclosure wording byte-preserved — points at the first card and its request
  timeline.
- **Task-oriented switching:** every persona group states its task (`identities.ts` `task` /
  `personaTask`, rendered under the group label in the switcher); post-switch landing routes
  through the new `getAppDestinationsForRole(role)` — the same `tabs[0]` the tab bar renders
  (host → Overview, caterer → Orders, crew/supervisor → Assigned Jobs) — via
  `selectPrincipal` and the destinations memo; the shared bookings are never cleared by a
  switch (pinned by test), so the same synthetic event stays available across roles; admin
  remains excluded from the mobile switcher.
- **Equipment return redesign:** per-item groups (`Sent N` header) with Returned/Damaged as
  atomic control clusters — label directly above, `minWidth: 148`, no `flexWrap` inside the
  cluster, wrapping only between groups; pure model `stepEquipmentCount` / `equipmentCountGroups`
  / `equipmentReturnFormState` supply bounds, disabled-state reasons (announced as
  accessibilityHints only while disabled), value text ("99 of 100 sent"), totals and the
  discrepancy-note gate; visible warn copy ("What happened? (required…)", "Damaged is counted
  out of the returned total…", "Describe the missing or damaged items to enable recording the
  return"); action renamed to **Record equipment return (demo)** (old "Log equipment return"
  copy removed, asserted).
- **Android hardware Back:** new pure module `src/android-back.ts` — `backActionFor(ctx)` walks
  welcome (decline) → dialog → switcher → planner → tab history → root (decline, so the platform
  default applies; never swallowed, `BackHandler.exitApp` absent), plus `pushTabHistory` (no-op
  on the active tab / empty origin). `App.tsx` registers the handler Android-only (react-native-web
  warns on web; browsers have history), disposes the subscription, and maps every action to
  state: Close keeps the draft; "Switch role" saves `{principal, tabId}` so Back from the
  switcher restores the exact prior persona and tab; a direct persona pick still resets via
  `selectPrincipal`. Root-screen behavior is pinned by tests as an expected platform default.
- **First-time-user review extras (beyond the named issues):** the vendor accept control only
  appears once the allergy brief is acknowledged (it previously always errored — a dead
  control); action banners moved above the scroll area (visible without scrolling back); My
  Kitchen shows the declared vendor catalog instead of only the privacy box; the Equipment tab
  shows per-event sent/return state with a jump to Assigned Jobs where recording actually
  happens; secondary tabs no longer promise content they do not show (descriptions corrected).
- **Harness fixes found along the way:** `rn-inline-shim.mjs` now maps RN accessibility props to
  real ARIA (React 19 drops camelCase props on DOM elements — the static a11y checks were
  silently failing); `rasterize.mjs` respects `min-width` and only wraps rows with
  `flex-wrap: wrap` (the old unconditional wrap invented a cluster split React Native would not
  draw); shim gained `AccessibilityInfo`/`BackHandler` exports (the render crash from round 4's
  V1 import); a new render page captures the planner open on Overview via the
  `initialBuilderOpen` seam.
- **Gates re-run (exact):** `npm audit --audit-level=high` **0 vulnerabilities**; `npm run
  typecheck` **0 errors**; `npm test` **906/0** (core 92 + admin 403 + mobile **411** — 24 new
  behavior/wiring tests: android-back decision matrix + App wiring, equipment model + screen
  structure, app-destinations landing, persona tasks, disclosure preservation); `npm run build`
  ok; render suite all green (firstjourney 9 pages, event-builder 6, bookings 6, signin 14,
  contrast all pass, mode-check ok); **smoke-live 86/86** (baseline 81 + 5 new checks).
  Before/after evidence at `.rendercheck/out/before|after/*.png` (320 px @2x; before regenerated
  from a pristine `c3928c3` worktree with the same fixed pipeline — the original capture was lost
  in a workspace cleanup, stated plainly). Render evidence = structure/copy/colour at phone
  width only: **no emulator or device exists in this sandbox**, so Android Back keypresses,
  TalkBack, larger-text zoom and gestures remain owner/device checks — never claimed as passed.
- **APK reconciliation (resolved, recorded in `PILOT_RELEASE_PLAN.md` §5d):** the APK on the
  owner's device is the V1 build `c240dde7…` (source `d13be84`, sha256 `41b6e267…850a9`); the
  screenshots match sources ≤ `d13be84`; this checkout (`c3928c3` + remediation) is a strict
  superset — the installed APK lacks V2-A and this remediation. Rebuild = versionCode 3, only
  after explicit owner authorization. **No build requested; V2-B still paused; V1 owner
  acceptance still pending** (these discoverability fixes are exactly what the acceptance waits
  on). Left-edge floating widget: no `position:'absolute'`/`zIndex`/`elevation` anywhere in app
  source (guard-tested) → judged OS-level overlay, pending a device screenshot to confirm.

## Snapshot — session date 2026-12-04 (Session 30 round 14 — toggleCustomization comment matches implementation; record/review dates distinguished from GitHub run timestamps with the chronology conflict UNRESOLVED; V2-B paused awaiting owner 50%-gate confirmation; no build)

- **Directive round 14:** keep V2-B paused; correct the `toggleCustomization` comment so it matches
  the implementation and preserves the core as the authoritative validator; distinguish the
  record/review date from the actual GitHub run dates in the release records, leaving the
  chronology conflict unresolved until timestamps are reconciled; keep the V2 build unrequested and
  V1 device checks marked untested; rerun tests/CI and report the SHA, then wait for owner
  confirmation of the qualitative 50% gate before V2-B. Worktree was clean at `9299e5d`.
- **Comment fix (`apps/mobile/src/event-builder.ts`):** the old comment claimed the guard also
  covered "not carrying this option in its declared `customizationOptions`" — the implementation
  guards ONLY dish selection. The comment now states exactly that, and why: the model deliberately
  does not duplicate the validation because **the core engine is the authoritative validator**
  (`createBookingRequest` rejects off-menu options with `fieldErrors.customizations.{itemId}`,
  pinned by the engine-rejection test); the UI offers only declared options. Behavior unchanged —
  comment-only.
- **Record dates vs. run dates:** the round-13 "normalization" wording was misleading — it implied
  the prose dates were settled. Corrected in `docs/VERSION_PLAN.md` (full note),
  `docs/PILOT_RELEASE_PLAN.md` (V1 record), and below: the **record/review date** (session clock,
  2026-12-04) is bookkeeping only; the **GitHub/EAS platform timestamps** read differently
  (run `49121895044` gated job started `2026-12-13T14:44:54Z` per the API). The conflict is
  **UNRESOLVED**; prose dates are not proof of when anything ran — the run ID, build ID, source
  SHA, and APK digest are the verifiable facts. Reconciliation is owner-side and must precede any
  chronology claim.
- **Gates re-run:** `npm run typecheck` **0 errors**; full monorepo **905/0** (core 92 + admin 403
  + mobile 387); smoke **81/81** (bundle unchanged — comment-only code diff, bundle not rebuilt).
- **State:** **no V2 EAS build requested** (docs push auto-runs cancelled unapproved); **V2-B
  paused** — awaiting the owner's confirmation of the qualitative 50% gate before it starts; V1
  device checks (install-over-V0, real-device journey) remain **untested until performed**; D-012
  OPEN; `productionAuthReady=false`.

## Snapshot — session date 2026-12-04 (Session 30 round 13 — records reconciled: future-dated V1/V2 stamps normalized, invented scope weights removed, optionless-dish test + helper docs fixed; V2-B PAUSED; no build)

- **Directive round 13:** pause V2-B; resolve the future-dated V1/V2 evidence record; correct the
  25%/50% scope mapping **without inventing weights**; fix the optionless-dish test and the helper
  documentation; keep the V2 EAS build unrequested; report the corrected SHA + evidence before
  proceeding. Worktree was clean at `c6743bf` (= the V2-A record); all work preserved.
- **Record dates vs. run dates (corrected in round 14):** the session's V1/V2 records are stamped
  with the **record/review date** (the session's own clock, 2026-12-04); the **GitHub/EAS platform
  timestamps** for the referenced runs read differently (e.g., run `49121895044`'s gated job
  started `2026-12-13T14:44:54Z` per the API; other stamps read 2026-12-12/13). That chronology
  conflict is **left unresolved** — prose dates are NOT presented as proof of when anything ran.
  The verifiable facts are the **run ID, EAS build ID, source SHA, and APK SHA-256** (run
  `49121895044`, build `c240dde7-751e-44e5-8db7-7a1450db2578`, source `d13be84`, digest
  `41b6e267…850a9`), each checkable independent of any prose date; timestamp reconciliation is an
  owner-side task (see the full note in `docs/VERSION_PLAN.md`).
- **Scope mapping corrected without invented weights:** the 100-point capability ledger
  ("V1 ≈ 46/100", "+N per deliverable") was this plan's own construction and is removed from
  `docs/VERSION_PLAN.md`, this log, `docs/SESSION_HANDOFF.md`, and the V2-A ledger. The **25%/50%
  figures are the owner's milestone labels (D-029)**; the V2 gate is now the qualitative
  deliverable→MVP-line mapping plus the V2-A…E acceptance criteria, completed by **owner
  confirmation** that the cumulative 50% framing is satisfied. Also fixed: the V2 table said
  "Four deliverables" while five (V2-A…E) are defined.
- **Test/helper fixes (`apps/mobile/src/event-builder.test.ts`):** the optionless-dish test no
  longer silently no-ops — every fixture dish declares options, so the test now submits through
  the real engine with a **clearly synthetic vendor variant** (the first fixture catalog cloned
  with one optionless dish added) and pins that the record carries no customization entry for it;
  the `validDraftOf` helper now documents exactly what it does (venue fallback + deliberate terms
  acceptance to exercise the ENGINE's rules, bypassing the UI-level readiness gate).
- **Gates re-run after the changes:** `npm run typecheck` **0 errors**; full monorepo suite
  **905/0** (core 92 + admin 403 + mobile **387** — same count, one test rewritten); smoke
  **81/81** stands unchanged (no app code changed this round — test + docs only).
- **Build state:** **no V2 EAS build requested**; the docs push's auto-triggered gated run is
  cancelled unapproved. **V2-B stays paused** until the owner reviews the corrected records and
  gate. V1 device checks: untested until performed. D-012 OPEN; `productionAuthReady=false`.

## Snapshot — session date 2026-12-04 (Session 30 round 12 — **V2 started: gate defined (cumulative 50% framing), first slice V2-A menu-customization implemented + evidenced; NO V2 build requested**)

- **Directive round 12:** start V2 planning + first vertical slice only. Reconciled first: tree
  clean at **`123b057`** = origin = the exact V1 record; no branch switch; all work preserved.
- **V2 gate defined BEFORE implementation** (in `docs/VERSION_PLAN.md`): denominator = the six
  verbatim MVP lines (product brief §9, re-extracted from the owner PDF); deliverable→line mapping
  (V2-A…E) with explicit acceptance criteria written into the plan. **Corrected in round 13:** an
  earlier draft attached invented numeric weights (a 100-point ledger, "V1 ≈ 46/100", "+N"
  arithmetic) — removed; the 25%/50% figures are the owner's milestone labels (D-029), not derived
  numbers. Brief's product-v2/v3 categories excluded; payments sandbox-simulation only (D-019);
  masked calling off (D-008); no invoice (D-006). Skills ledger:
  `docs/SKILL_LEDGER_V2A_MENU_CUSTOMIZATION.md` (its scope note corrected likewise).
- **V2-A implemented (menu customization selection):** `event-builder.ts` — draft carries
  `selectedCustomizations` (itemId → chosen declared options; empty entries never stored);
  `toggleMenuItem` (deselect drops the dish's choices), `toggleCustomization` (guarded: no choice
  on unselected dishes), vendor switch resets choices; `submitEventRequest` rides the REAL core
  seam (`menuSelections[].customizations`) so `createBookingRequest` — not the UI — validates
  every option against the dish's declared `customizationOptions`
  (`fieldErrors.customizations.{itemId}`). Screens — per-dish option chips under each selected
  dish (shared 44 px Chip, selected state, per-dish engine error surfacing); new
  `OrderedMenuCard` renders the caterer's customized order from the least-privilege projection
  (`selectedMenuItemIds` + `selectedCustomizations`) against the declared vendor catalog; wired on
  vendor order cards. `App.tsx` dish toggle now uses `toggleMenuItem` (stale-choice cleanup).
- **Gates (exact):** typecheck **0 errors**; full monorepo **905/0** (core 92 + admin 403 + mobile
  **387** — 8 new V2-A tests: empty start, on/off + cleanup, unselected-dish refusal, deselect
  drops choices, vendor-switch reset, pass-through to `booking.selectedCustomizations` through the
  real seam, engine rejection of an off-menu option, option-less dishes clean); smoke rebuilt →
  **81/81** (added: options render, chip tap, "Ordered dishes" card, "Host choices: Jain (no
  onion/garlic)" on the caterer card); rendered evidence `eventbuilder-customization.html`
  (builder mid-choice + caterer customized order; record carries 1 customized dish) +
  `eventbuilder-customization-320.png` (320 px, no overflow; selected-chip text is the known
  rasterizer limitation — interactivity is smoke-proven); accessibility: chips carry checkbox role/
  labels/selected state, errors name the dish, no new color pairs (existing tokens; 9/9 contrast
  pairs unchanged).
- **Build state:** **NO V2 EAS build requested** — waiting on scope + implementation gates and
  owner authorization (D-029 process gates). The docs push for this round auto-triggered a gated
  run; **cancel it unapproved** (as with the V1 docs push). V1 device checks stay **untested until
  performed**; D-012 OPEN; `productionAuthReady=false`.

## Snapshot — session date 2026-12-04 (Session 30 round 11 — **V1 DELIVERED**: build `c240dde7…` FINISHED, checksum + install notes recorded; V2 not started)

- **Owner approved the reviewer-gated `eas-pilot` environment** on run **`49121895044`** (source
  `d13be84`); both jobs `success`. EAS build **`c240dde7-751e-44e5-8db7-7a1450db2578` FINISHED**:
  versionName **0.2.0**, versionCode **2**, profile `pilot-android`, APK SHA-256
  **`41b6e267282d1ac570c9184921821a0c87347139a95e871bdd8d05ab120850a9`** (computed in the runner;
  the APK and its URL never touched artifacts or logs). Full record + install notes:
  `docs/PILOT_RELEASE_PLAN.md` §5 "V1 APK record"; `CHANGELOG.md` "0.2.0 — V1 — 25%" carries the
  build facts; `docs/VERSION_PLAN.md` V1 row → **Delivered** (owner device verification pending).
- **Install notes (short form):** same package, higher versionCode → install over the existing
  pilot APK (or fresh install; "install unknown apps" prompt; no account/network needed; demo runs
  fully offline; Android 8.0+, ~50 MB). Verify the download with `sha256sum` against the digest
  above.
- **Untested until performed (device):** real status bar/safe areas, TalkBack, gestures, offline
  behaviour, install-over-V0 — owner device verification is the remaining V1 gate; request device
  screenshots after install.
- **V1 gates before the build (already recorded in round 10):** typecheck 0; monorepo 874/0
  (core 92 + admin 403 + mobile 379); smoke 77/77; lint no-op; gitleaks 1 documented / 0
  undocumented.
- **Next (per D-029 sequencing):** begin **V2 (50%)** — first step is recording the V2 scope in
  `docs/VERSION_PLAN.md` from the approved Android+iOS MVP roadmap (product brief §9), then the
  first vertical slice. The next push will open a new gated run — it stays unapproved until the
  single planned V2 build, owner-gated as before (ask before any retry).

## Snapshot — 2026-12-04 (Session 30 round 10 — reduced-motion race fixed + behavioral tests; package version corrected to 0.2.0 "V1 — 25%"; gated run moved to the corrected SHA)

- **Owner directive (round 10):** keep the V1 candidate; do NOT approve the gate against
  `cb6b2b9` yet; fix the reduced-motion race so animation cannot start before the OS/browser
  preference is known; add behavioral tests (enabled / disabled / changed while mounted); correct
  the stale "devices always play the full animation" comment; keep package versioning distinct
  from the milestone (recommended 0.2.0 after baseline 0.1.0) with release notes labelled
  "V1 — 25%"; rerun everything; move the gated run to the corrected SHA via the single planned V1
  delivery path; no V2 until the APK exists and checksum + install notes are recorded; native
  device checks stay marked untested until performed.
- **Race fix:** new `apps/mobile/src/motion-preference.ts` — a platform-free reduced-motion
  tracker whose state machine starts at `'unknown'` (motion BLOCKED), moves to `'full'`/`'reduced'`
  only when the platform answers, treats a rejected query as permanently unknown, unsubscribes on
  dispose, and never mutates after disposal. Platform adapter wraps React Native's
  `AccessibilityInfo` (react-native-web implements `isReduceMotionEnabled`/`reduceMotionChanged`
  from the `prefers-reduced-motion` media query — verified in the installed RNW). `WelcomeScreen`
  now renders statically until the preference is known and only animates in the `'full'` state.
  Stale comment corrected: motion plays on devices only when the OS allows it — never "always".
- **Behavioral tests (9 new, `motion-preference.test.ts`, registered in the test script):** motion
  blocked while the query is pending; unknown → full on a "motion allowed" answer; unknown →
  reduced on a reduced answer; full → reduced → full while mounted; late initial answer cannot
  clobber a newer change; rejected query stays unknown (motion stays off); dispose freezes state,
  unsubscribes from the platform, and stops notifications; per-listener unsubscribe; adapter
  subscription removal. Plus the updated source guard (initial `'unknown'`, `motionState ===
  'full'` gate, no hand-rolled promise chain, final-state Animated values).
- **Versioning corrected:** `apps/mobile/app.json` versionName **0.2.0** (replacing the round-9
  0.25.0 — milestone percentages stay out of package versions); `apps/mobile/package.json` →
  **0.2.0**; **`CHANGELOG.md` created with the "0.2.0 — V1 — 25%" release notes** (journey
  summary, hard rules, accessibility fixes). `versionCode` stays **2**. Correction noted in
  `docs/SKILL_LEDGER_V1_DELIVERY.md`; `docs/VERSION_PLAN.md` updated.
- **Gates (exact):** `npm run typecheck` **0 errors**; full monorepo suite **874/0** (core 92 +
  admin 403 + mobile **379**); `npm run lint` → not configured in workspaces (no-op); live bundle
  rebuilt; `node .rendercheck/smoke-live.mjs` → **77/77**. Stale gated run **`49120240618`
  (cb6b2b9) cancelled unapproved** so the old SHA can never be built by mistake; the fresh push
  creates the new gated run at the corrected SHA — the single planned V1 delivery path (D-029).
- **Untested (unchanged):** native device checks (real status bar/safe areas, TalkBack, gestures,
  install) — no emulator; owner device verification happens after the V1 APK exists. No V2 work.

## Snapshot — 2026-12-04 (Session 30 round 9 — V1 delivery: version plan recorded, acceptance fixes applied, planned APK authorized by D-029)

- **Owner directive:** delivery reset into four cumulative versions (D-029). Existing APK = V0
  (excluded). **V1 = 25% = the next private synthetic-showcase APK** — the complete local demo
  journey (host event/menu/safety/quote/request → vendor ack/accept → simulated ops dispatch →
  field stages/equipment return → supervisor closeout). V2 only after V1 is delivered. Created
  `docs/VERSION_PLAN.md` (directive text; V2–V4 scope recorded when each starts) and **D-029** in
  `docs/DECISIONS.md`.
- **Reconciliation (verified, not assumed):** owner reported `bb77444` / 362 mobile / 62 smoke;
  actual worktree was **`26da312` / 369 / 77** (rounds 6–8 local, preserved; origin was behind at
  `14155e7`). Nothing reverted; the local head is the V1 candidate.
- **Skills gate:** `docs/SKILL_LEDGER_V1_DELIVERY.md` written before edits (all 15 sources;
  playbooks read in full rounds 7–8).
- **Acceptance inspection findings → fixes:**
  1. Reduced motion not honored by the welcome entrance/idle — fixed:
     `AccessibilityInfo.isReduceMotionEnabled()` + `reduceMotionChanged` subscription (native), web
     resolves `prefers-reduced-motion`; entrance + rocking skipped under reduced motion; resting
     state unchanged. Guard test added (`first-journey.test.ts`).
  2. Touch targets below 44 px: builder chips (34 px) and reconciliation steppers (36×40 px) →
     `tokens.touchTargetMin` (44) both axes for steppers, height for chips.
  3. Contrast re-verified numerically: **9/9 token pairs ≥ 4.5:1** (textPrimary 16.3–18.4:1,
     textSecondary 7.9–8.9:1, textOnBrand 17.3:1, danger 8.3:1, safe 9.1:1).
  4. Narrow layout: 320 px rasterization of the densest screen (`eventbuilder-draft-320.png`) —
     no overflow/clipping; rasterizer does not paint text-input placeholders (limitation noted;
     live-bundle smoke proves the input works).
  5. Hierarchy/safe areas/floating controls already test-guarded (status-bar inset header,
     no-absolute-overlay, tab padding); accessible labels/hints present on every control.
- **Gates (exact):** `npm run typecheck` 0 errors; full monorepo suite **865/0** (core 92 + admin
  403 + mobile **370** — reduced-motion guard added); `npm run lint` → not configured in
  workspaces (`--if-present` no-op, exit 0); `node .rendercheck/smoke-live.mjs` → **77/77**;
  live bundle rebuilt. `versionName` → **0.25.0**; `versionCode` **2** (banked for the planned V1
  build; V0 was versionCode 1).
- **Build path (authorized by D-029):** push → `eas-pilot-android.yml` runs (gitleaks preflight →
  reviewer-gated `eas-pilot` environment → EAS `pilot-android`, non-interactive, stops on charge
  prompts) → build ID + APK SHA-256 in the run summary; APK/URL never in artifacts or logs.
  Device checks (real status bar, TalkBack, gestures) remain unperformed in this sandbox — owner
  device screenshots after install remain the verification step.

## Snapshot — 2026-12-04 (Session 30 round 8 — equipment discrepancy reconciliation implemented; owner review BEFORE any push or EAS build)

- **Directive round 8:** a local, clearly simulated discrepancy-reconciliation flow for the same
  synthetic event — compare expected equipment with returned counts, show missing/damaged items,
  supervisor reviews using existing role/state rules. No charges, real inventory updates,
  fulfillment claims, or weaker authorization. Existence check FIRST: `discrepancyNote` existed as
  an unwritten/unread optional field; core validated only that returned counts were DEFINED (no
  range/integer/damaged checks — invalid counts would have been accepted); the mobile button
  always logged a full return; no reconciliation flow existed anywhere. Feature confirmed missing.
- **Skills-first:** all playbooks re-read in full (product/session, security/privacy, responsive/
  a11y, interaction, plus design-system/visual/components re-affirmed); ledger
  `docs/SKILL_LEDGER_S30_EQUIPMENT_RECONCILIATION.md` written BEFORE edits (all 15 sources).
- **Core hardening (additive, non-weakening — the security playbook's own "invariants enforced
  server-side" control):** `EquipmentChecklist` gains optional `chafingDishesDamaged`/
  `platesDamaged`/`servingUtensilsDamaged` (damaged ⊆ returned); the EQUIPMENT_RETURNED invariant
  now rejects missing, negative, non-integer, over-sent returned counts and damaged counts outside
  [0, returned]. Authz untouched (`booking:update_field_stage` logs the return; supervisor-only
  closeout unchanged). 2 new core tests (impossible counts rejected; possible short+damaged return
  accepted with note round-trip). Core suite 92/92.
- **Mobile:** `event-builder.ts` — `equipmentReconciliationModel` (per-item sent/returned/damaged/
  missing + totals), `equipmentReconciliationLines` (human lines), `demoReturnDefaults`,
  `logEquipmentReturn` (demo-level validation first, then the REAL core transition; discrepancy
  note required when anything is missing/damaged; checkpoint summary states demo logging).
  `event-builder-screens.tsx` — `EquipmentReturnCard` (per-item returned/damaged steppers seeded
  from sent counts, clamped; live discrepancy preview; note field; log button disabled with
  explanation until the note exists; labeled steppers ≥ touch targets) and
  `EquipmentDiscrepancyReviewCard` (sent/returned/missing/damaged lines + crew note + demo-only
  statement + "Acknowledge discrepancy & sign off closeout (demo)" through the existing supervisor
  sign-off, review note recorded in the SUPERVISOR_SIGNOFF checkpoint). `App.tsx`: the auto
  full-return button is replaced by the form for assigned crew; supervisor sees the review card
  when counts do not balance, the plain closeout otherwise.
- **Verification (exact):** mobile suite **369 passing (362 + 7 new)** covering all directed
  cases — no discrepancy, missing items, damaged items, invalid counts (over-sent/negative/
  damaged-over-returned refused demo-side AND by the shared core invariant), missing-note refusal,
  repeat log refused by the status guard, and the supervisor closeout with the review in the audit
  trail. Full monorepo suite **864 pass / 0 fail** (core 92 + admin 403 + mobile 369); typecheck
  0 errors. Smoke extended to the discrepancy journey: **77/77** in the real bundle (steppers →
  live preview → disabled-without-note → note → log → supervisor review lines + crew note →
  sign-off → host timeline "Event completed (done)"). Evidence page
  `eventbuilder-reconciliation.html` + index/LIVE card updated on :8080.
- **Debugging note (kept for future rounds):** the smoke's stepper click used the aria-label
  prefix "One more chafing dishes", which matched the RETURNED + button in DOM order (a clamped
  no-op) — full labels ("…damaged") are required; fixed.
- **NOT done on purpose:** nothing pushed (auto-EAS gate stands), no EAS build, versionCode 2
  banked. Next-priority candidates: wizard-step builder rhythm (owner-optional), pilot tester
  feedback-form wiring, vendor payout/settlement view fed by the builder's quote snapshot.

## Snapshot — 2026-12-04 (Session 30 round 7 — demo journey COMPLETED end-to-end; owner review BEFORE any push or EAS build)

- **Directive round 7:** complete the coherent local demo journey (host plans synthetic event →
  menu + allergy visibility/acknowledgement → recalculated non-binding estimate → explicitly
  simulated request/timeline → role switching carries the SAME event through vendor, field-team,
  and supervisor actions). Skills-first: `docs/skills/README.md` + all seven playbooks read in
  full; per-skill ledger in `docs/SKILL_LEDGER_S30_JOURNEY_COMPLETION.md` (written BEFORE edits).
  Note: repo-wide grep found **no `D-028`** in any record — the directive's ID was treated as the
  journey description itself.
- **Journey audit (source-verified, not assumed):** rounds 1–6 of the journey WORKED
  (builder → REQUESTED → vendor ack/accept at `5bbf5dc`, smoke-proven). The BROKEN link: core
  `authz.ts` grants `booking:assign_operations` only to admin (deliberate separation of duties),
  no UI performed the transition, the seeded fixtures ship pre-assigned crews, and the demo
  switcher deliberately never offers internal-ops identities (pinned by `identities.test.ts`:
  "admin identities must stay out of the mobile app"). A builder-created booking was therefore a
  silent dead end after vendor acceptance — supervisor/field personas could never see it.
- **Decision (recorded in the ledger, three options rejected):** admin persona in the mobile
  switcher (contradicts a pinned repo decision) — rejected; supervisor self-dispatch via core authz
  change (would weaken SERVER authorization semantics — a safety-relevant owner decision) —
  rejected; silent auto-assign (fictional audit trail) — rejected. **Chosen:** the HOST — the demo
  narrator — triggers an honestly-labelled **simulated ops dispatch** that runs the REAL core
  `assignOperationsTeam` with the fixture ops-lead actor and an audit note stating it is a demo
  simulation on this device only. No core change, no new persona/tab/screen, no network.
- **Implemented:** `event-builder.ts`: `demoDispatchPlan` (supervisor/crew/vehicle/equipment shown
  BEFORE the tap; equipment derived from guest count — 1 plate/guest, 1 chafing dish per ~12
  guests, 2 utensil sets per dish — stated as a derivation, not a business rule), `simulateOpsDispatch`
  (refuses non-`VENDOR_ACCEPTED`; double-dispatch blocked by the status guard). `event-builder-screens.tsx`:
  `OpsDispatchCard` presentational component. `App.tsx`: host card section "Field team dispatch"
  with the plan + "Simulate ops dispatch (demo)" control (secondary styling, accessibility label +
  hint).
- **Verification ledger (exact):** typecheck 0 errors; mobile suite **362 passing (358 + 4 new)**:
  dispatch plan facts + null outside VENDOR_ACCEPTED, refusal before accept / after dispatch, real
  core transition with fixture ops-lead actor + "Demo simulation" audit note, and a **full-chain
  model test** carrying the SAME builder-created booking REQUESTED → ack → accept → dispatch →
  pickup → arrival → crew brief read → serving → equipment return → supervisor closeout → CLOSED.
  Live bundle rebuilt; smoke **62/62** — the complete journey clickable in the real bundle ending
  with the host's FIRST timeline aria-label reading "Event completed (done)". Evidence: new
  `eventbuilder-dispatch.html` (real `OpsDispatchCard` for a record built through the real chain)
  + updated index/LIVE card on :8080. No new color pairs (existing tokens reused; contrast harness
  unaffected).
- **NOT done on purpose:** nothing pushed (auto-EAS gate stands), no EAS build, versionCode 2
  banked. Next-priority candidates: wizard-step rhythm for the builder (owner-optional), pilot
  tester feedback form wiring (`docs/PILOT_FEEDBACK_FORM.md`), equipment checklist reconciliation
  UI for discrepancies.

## Snapshot — 2026-12-04 (Session 30 round 6 — event-builder slice implemented; owner review BEFORE any push or EAS build)

- **Owner directive drove this round:** meaningful features before the pilot deadline — the
  smallest coherent missing slice: a local synthetic event builder (pick verified caterer → dishes
  with dietary/allergen information → recalculated non-binding quote → clearly simulated
  request/timeline), wired to the existing vendor/field/supervisor lifecycle. Skills-first: every
  skill assessed in `docs/SKILL_LEDGER_S29_EVENT_BUILDER.md` (ledger written before any edit);
  owner-supplied product brief (`docs/product/originals/event-services-product-brief.pdf`) is the
  domain source (§3 flow, §8.2 allergy trust, §8.4 non-binding quote spirit); brief's v2/v3
  features are explicitly out of this slice.
- **Implemented (S30, all local — no network, no new screens disconnected from real flows):**
  - `apps/mobile/src/event-builder.ts` — pure model: `createEmptyDraft`/`selectVendor` (vendor
    switch resets dishes + acknowledgements, clamps guests into the vendor's declared range),
    `builderQuote` (core `calculateQuoteSnapshot` + `PILOT_SANDBOX_QUOTE_CONFIG`; `null` until a
    caterer is chosen so no misleading fee-only total), `builderSafetyReview` (core
    `evaluateDietarySafety`), `submitEventRequest` (the REAL core rule engine
    `createBookingRequest` — 48-hour floor, verified vendor, on-menu dishes, allergen lexicon,
    hasAllergies↔allergens consistency, dietary allowlist, safety-conflict acknowledgement,
    terms version `pilot-2026-12-draft-3`, recomputed quote; local ids `DEMO-BK-100+` from
    `nextDemoBookingId`, requestKey idempotency preserved), `eventDateIsoFromDraft` (daysAhead →
    13:00Z anchor = 6:30 pm IST), `eventTimelineModel` (all 8 core transitions in
    `ALLOWED_TRANSITIONS` order; CLOSED reads every stage done — fixed a real off-by-one where the
    final stage read "current"; VENDOR_REJECTED/CANCELLED collapse to one honest terminal line).
  - `apps/mobile/src/event-builder-screens.tsx` — `PlanEventCard` (8 numbered steps: caterer
    radio → dishes with per-plate price + declared allergens + options → guest/day steppers
    clamped to vendor ranges → venue input → allergy lexicon chips + dietary chips + free-text
    notes → live safety review with per-flag acknowledgement chips → quote breakdown marked
    "estimate, not a bill" with the configured-rate notice → pilot terms + accept) and
    `EventTimeline` (client-facing stage list). Every control works or explains why it is
    unavailable; send disabled until the plan is complete; simulated framing stated in copy
    ("stored on this device", "nobody was contacted", "the caterer decides next").
  - `apps/mobile/App.tsx` — builder state + local submit handler (engine-only validation;
    created booking prepended so Overview/My Events show it; success banner
    "Request saved on this device as REQUESTED — simulated only…"; core field errors render
    inline per field); entry card "Plan a new event" with "Start planning" on the client's
    Caterers tab above "Verified Pilot Caterers"; `EventTimeline` rendered on client booking
    cards; persona switch resets the builder. No fixture IDs in any copy (banner id dropped).
  - `apps/mobile/src/first-journey.ts` — `formatEventDate` exported (single source of date
    formatting for builder preview + overview).
- **Verification ledger (exact):** typecheck 0 errors; mobile suite **358 passing (338 prior +
  20 new `event-builder.test.ts`)** pinning: engine-parity quote math, REQUESTED record facts,
  idempotent resubmit vs next-id-after-keep, field-error passthrough (guestCount/venueSummary/
  eventDateIso/menuSelections/hasAllergies/safetyAcknowledgement), free-text allergy brief
  blocked until review acknowledged (engine behavior, asserted), allowlist preferences, timeline
  ladder + terminal collapse, and source guards: no fetch/XHR/WebSocket/backend references,
  simulated framing present, App wiring contract (discover entry + client-only timeline +
  prepend-on-send). Live bundle rebuilt (`build-live.mjs` → `out/live.html`+`live.js`, ~2.86 MB);
  smoke `.rendercheck/smoke-live.mjs` extended to the full chain — **40/40 pass** including:
  discover → Start planning → choose caterer → select dish → venue typed via React pipeline →
  terms chip → send disabled-then-enabled → send → "simulated only; nobody was contacted" banner
  → switch to caterer → "Acknowledge Allergy Brief" → "Accept Catering Order" → "Accepted by the
  caterer". The long-standing 19/20 failure is fixed: RNW nav tabs render `role="tab"`, which the
  old checker never queried. New evidence pages (real components, react-dom/server):
  `eventbuilder-start.html`, `eventbuilder-draft.html` (engine estimate ₹73,514 for the sample
  draft), `eventbuilder-timeline.html`; evidence index updated on :8080.
- **NOT done on purpose (approval gate):** nothing pushed (a push triggers the auto-EAS workflow;
  owner must review this candidate first), no EAS build, versionCode stays 2 (banked). After
  owner review: push + cancel auto-EAS as before, then at most ONE planned EAS build at
  versionCode 2 via the reviewer-gated flow — ask before any retry or upgrade.

## Snapshot — 2026-12-12 (Session 29 round 4 — event-first first screen implemented; owner visual approval pending before the ONE allowed rebuild)

- **Owner verdict drove this round:** build `26b6ecf7…` (versionCode 1) felt like "a sandbox
  identity chooser", not a product. Named defects: status bar/header collision, a clipped floating
  control at the screen edge, and a first screen dominated by synthetic identities/IDs + a large
  sandbox notice. The uploaded "screenshot" turned out to be a stale Actions-page capture — no app
  image exists; fixes were located from code (the floating-control note in the handoff stands: the
  app owns no overlays; app-side edge contributors were fixed anyway).
- **Implemented (S29 round 4, owner-feedback revision):** the demo flow now opens native branded
  splash → full-screen `WelcomeScreen` (the honest stand-in for sign-in: logo, what is simulated,
  "Explore the preview", small print "No sign-in in this pilot build — you continue as the demo
  event host"; demo branch only, provider modes never gated) → the event workspace as the event
  host — new `src/first-journey.ts` (fixture-faithful overview model: IST date, human status,
  booked menu + declared allergens, quote total + configured-rate notice, allergy/dietary brief,
  equipment counts; no IDs) and `src/first-journey-screens.tsx` (PreviewChip quiet persistent
  "Preview · Demo data" marker; WelcomeScreen; EventOverviewCard). `App.tsx`: Overview is
  the client's first tab; the identity chooser is now a compact secondary "Explore the pilot as"
  switcher after "Switch role"; fixture IDs no longer print as product content (`{p.id}` row IDs
  and `DEMO-BK-101 ·` card titles removed; booking cards lead "80 Guests · Hall B" + human status);
  header pads by `RNStatusBar.currentHeight` (Android collision fix); tab bar gains edge padding
  (clip fix). Disclosure stays unmistakable: header "Sandbox Pilot (India)" + persistent chip +
  first-run card + "(Synthetic Venue)"/"(Synthetic Fixture)" fixture markers + configured-rate
  notice. Brand tokens untouched; no gradients/glow/eyebrows/decorative numbers.
- **Verification ledger (exact):** typecheck 0 errors; `npm test` → **831 passing (90 core +
  403 admin + 338 mobile)** — 19 new `first-journey.test.ts` (fixture-faithful model, zero fixture
  IDs in rendered model/JSX text, exhaustive status language, welcome-gate wiring guards,
  status-bar inset + tab-bar padding + no-overlap guards); render evidence
  `.rendercheck/render-firstjourney.mjs` → inline-styled DOM → `.rendercheck/rasterize.mjs` →
  **six PNGs** (`firstjourney-{launch,workspace,persona-switcher,vendor-view,supervisor-view,
  overview-tab}.png`, index at `out/index.html`) after the owner reported the HTML pages rendered
  unstyled/blank in their viewer — rasterized from the real component DOM (fontkit metrics + sharp);
  contrast harness 25 pairs — **25/25 pass**; `android.versionCode` bumped to **2** before any new
  build. Owner's two 2026-12-12 device screenshots inspected: they show the OLD build's chooser
  (round-4 not yet built) and the degraded HTML evidence, respectively.
- **Live interactive preview added (owner request):** the real App now RUNS in the Arena preview
  on :8080 (react-native-web bundle from `.rendercheck/build-live.mjs`, served via
  `out/live.html`) — the owner taps through welcome → workspace → tabs → roles → actions; headless
  smoke (`.rendercheck/smoke-live.mjs`) proves boot + navigation (19/20, non-pass is checker-quirk
  with end-state passing). Entrance animation stays device-only via a live-bundle define.
- **Quota gate honoured:** NO cloud build was run. Next step is owner visual approval of the
  renders; only then ONE EAS build via the existing reviewer-gated Actions flow (versionCode 2),
  with report+diagnose (no retry) on failure.

## Session 28 snapshot — 2026-12-06 (private Android pilot APK: profile built and verified; APK pending owner EAS build)

- **Classification: private mobile release/build task** (owner decisions: Android-only, private APK,
  ~10 invited testers, target by the 25th, no store launch, demo/usability only; the full Android+iOS
  MVP roadmap is unchanged; MSG91/DLT stays superseded). Recorded as `D-025`.
- **Reconciled & inspected:** branch reset to `8af04ea` (the sandbox-restore quirk again); read the
  handoff and all skills. **`docs/PILOT_RELEASE_PLAN.md` did not exist** and **the five new skill
  PDFs are absent** from `docs/product/originals/` — the task's stated fallback controls were applied
  verbatim (Gitleaks redacted scan, ZAP only on authorised local targets, k6 one-VU first, no Sentry
  telemetry, no Grafana service).
- **Build system verified:** current Expo docs (Dec 2026) — EAS internal distribution with
  `android.buildType: "apk"` produces a signed installable APK; EAS generates the keystore (owner
  approves in CLI). **`eas.json` created** with a dedicated **`pilot-android`** profile (internal +
  APK + `autoIncrement: false` (eas-cli 28.2.0 schema requires a boolean; the `"versionCode"` string failed validation in run `48688288641` — versionCode is bumped manually per build) + pilot flags: demo identities on, Supabase auth explicitly `false`,
  deployment `preview`, **no Supabase URL/key, no secrets**) and an explicit `production` profile
  (store bundle, production label, demo refused). `app.json` gained `android.versionCode: 1`.
- **Scope enforcement (new `pilot-release-profile.test.ts`, 16 tests, registered):** profile
  isolation (APK-only, secret-free env with positive controls), fail-closed production behaviour
  (production label/binary refuses demo identities even with the flag leaked), **no provider/demo
  fallback** (pilot env → `demo_only` with provider `null` and shell `null` — the API entry points do
  not exist; the SDK client factory is a recording stub with invocation count asserted zero, even
  with leaked URL/key), and **demo-mode local-only proof** (source guards: demo bookings come from
  fixtures; `selectPrincipal`/`applyMutation` contain no `fetch`/shell/API call, with positive
  controls). Demo labels verified unchanged ("Sandbox only · no live sign-in", synthetic identities,
  "Total Estimate" + configured-rate notice).
- **Verification ledger (exact results):** audit `0 vulnerabilities`; typecheck 0; **`npm test` →
  811 passing (90 core + 403 admin + 318 mobile)**; `npm run build` OK; render checks: 14 sign-in
  states + 6 bookings states; contrast passes on actual tokens (8.92/18.43/6.8); mode-check pins
  "production build + stale demo flag → `not_configured`".
- **Gitleaks: NOT run — unavailable (stated plainly):** the binary download redirects to a host
  outside the allowed network set; no Go toolchain; the npm namesake is not the real tool (not
  installed). **Compensating redacted manual scan** over 148 tracked/untracked source+config files:
  5 candidates, all inspected and **disproven** as documented test/dev constants (CI ephemeral
  secret labelled do-not-use-in-prod; the public local dev secret that deployments refuse; two test
  placeholders; the scanner's planted control). Reported as file:line:pattern only. The owner should
  run real `gitleaks detect --redact` before distribution.
- **ZAP/k6: not applicable** — the APK's demo flow makes zero network calls (no server included;
  proof in the tests). **Sentry/Grafana: not added.**
- **Honest status:** the **APK is pending the owner's EAS build** (this sandbox has no JDK/Android
  SDK; `dl.google.com`/`services.gradle.org` are unreachable; EAS needs the owner's Expo account —
  exact runbook in `docs/PILOT_RELEASE_PLAN.md` §5, credentials never via chat). **Physical-device
  verification pending** (no device here; never claimed). `docs/PILOT_RELEASE_PLAN.md` created, plus
  `docs/PILOT_TESTER_GUIDE.md` and `docs/PILOT_FEEDBACK_FORM.md` consistent with the actual build.

- **Follow-up (same day, owner instruction):** checked EAS auth in the workspace: `eas whoami` (eas-cli 28.2.0) → **Not logged in** (no stored Expo credentials; `~/.expo` absent, no `EXPO_TOKEN` env) and `api.expo.dev`/`expo.dev`/`eas-build.expo.dev` are all unreachable from the sandbox — the build cannot execute from its own network even after authorization. Prepared a **dispatch-only GitHub Actions workflow** (`.github/workflows/eas-pilot-android.yml`, eas-cli pinned 28.2.0, `build`/`status` modes, `EXPO_TOKEN` guard, 180-min job) that automates the §5 runbook end-to-end: `eas init` link (committed back to the branch) → non-interactive `pilot-android` build (waits) → build record (appVersion/versionCode/gitCommitHash/buildUrl) → APK download + SHA-256 → run artifacts. **Owner single action:** create an Expo access token at expo.dev settings and save it as the repository secret `EXPO_TOKEN` in GitHub settings — both in their own web interfaces, never in chat. The agent then triggers and monitors via `gh` and fills the plan §5 record; keystore pause if non-interactive generation is refused (owner generates once in the Expo dashboard, agent re-runs). No Vercel deployment involved.
- **Follow-up 2 (owner audit instruction — `EXPO_TOKEN` request WITHDRAWN):** the EAS workflow
  was audited and **replaced** before any use: automatic branch commits/pushes removed (project
  ID now a repo **variable**, not a commit), token scoping narrowed to exactly the EAS CLI steps
  (with the honest note that Expo tokens are account-wide), execution restricted to the approved
  branch by a guard + concurrency group, permissions `contents: read`, and artifacts fetched by
  an **explicit EAS build ID** (exact-ID equality filter over `eas build:list`; eas-cli 28.2.0
  has no `build:get`; status mode requires the `build_id` input). **Dispatchability verified
  empirically: NOT dispatchable without changing main** — `gh workflow run` and the raw dispatch
  API both return HTTP 404 for a workflow file that exists only on the feature branch; the
  default-branch inventory is `ci.yml` only. The workflow stays parked; **no authorization is
  requested**. Verified instead that the **Expo dashboard builds the connected feature branch
  directly** ("Build from GitHub": Git ref/platform/profile/per-build base directory; the button
  uses **no token**) — owner steps recorded as plan §5b (one bootstrap CLI build from the owner's
  machine — the documented prerequisite, also creating the keystore — then GitHub-app
  authorization + repo connect with base dir `apps/mobile`). `eas.json` pilot-android profile
  gained `android.image: "latest"` (GitHub-build prerequisite; production untouched; suite
  re-run green, 811). **Distribution gate recorded (plan §7): APK unshared until build +
  redacted Gitleaks scan + checksum + physical-device smoke test complete.** Vercel re-verified
  via the connection after the pushes: the project is **no longer paused** (unpaused on the
  owner's account, not by the agent) and Vercel's GitHub integration **auto-created preview
  deployments** for the follow-up commits — all `READY`/`STAGED`, `target: null` (preview
  environment per the deployment's OIDC claims), aliased only to the branch alias, **SSO
  protection enabled** (`all_except_custom_domains`), Production Branch `main` untouched — the
  agent never called the Vercel deployment API; this is the recorded every-push behaviour (D-016).
- **Follow-up 3 (owner AUTHORIZED the Actions path — no terminal available):** push-triggered,
  branch-restricted pipeline implemented in `.github/workflows/eas-pilot-android.yml`:
  - **Preflight job:** branch guard; integrity check asserting **exact approved key sets** on
    both EAS profiles (pilot: preview label + demo identities on + Supabase auth off, nothing
    else; production: production label only — fail-closed); **real Gitleaks** v8.21.2 with a
    **checksum-verified** pinned download and `--redact`.
  - **Build job (owner-gated):** waits on repository VARIABLE `EAS_PILOT_ENABLED=true` AND the
    reviewer-gated GitHub Actions **environment `eas-pilot`** (owner browser: create env +
    required reviewer + add `EXPO_TOKEN` as an ENVIRONMENT secret; token created at expo.dev).
    Token is injected only into the EAS CLI steps, never job-wide, never printed. `eas init`
    runs on the runner (never committed); `eas build --platform android --profile pilot-android
    --non-interactive --wait --json` **stops on any charge/upgrade prompt**; record fetched by
    the **EXPLICIT build ID** (exact-ID filter, never latest); **the APK and its download URL
    are never uploaded to artifacts or printed** (public repository) — the APK stays in Expo's
    authenticated build area for the owner's browser; only build ID/status/version/versionCode/
    source SHA/SHA-256 digest are surfaced.
  - **Gitleaks: PASSED via CI (run `48675577736`)** — exactly one finding, the documented
    planted fake-JWT positive control at `pilot-release-profile.test.ts:153`, emitted as a
    redacted warning annotation; no undocumented findings. Native `[[allowlists]]` with
    `[extend] useDefault` proven not to apply in gitleaks 8.21.2 (runs `48674817169`,
    `48675110588`, `48675319995`); classification moved into the workflow and the evidence is
    documented in `.gitleaks.toml`.
  - **Vercel:** previews auto-create per push — verified again for `6fe2b12`
    (`dpl_2h1EuwgtLn5WS9F7BMkKYGQMZT7C`, `READY/STAGED`, `target: null`, OIDC
    `environment: preview`, branch-alias only, SSO-protected, `main` untouched).
  - **Distribution gate state:** Gitleaks DONE;
- **PILOT APK PRODUCED (2026-12-12, the same session):** after the owner authorized the CI path
  and approved each reviewer-gated run, the push-triggered pipeline submitted real EAS builds.
  Three cloud builds errored in the **EAGER_BUNDLE** phase; the readable decompressed EAS log
  (fetched via the CLI's own GraphQL `BuildsByIdQuery`, `--compressed` NDJSON rendering) showed
  the exact cause: `node_modules/@catercube/core` resolved but `main` (`dist/index.js`) was
  absent on the builder — the TS workspace was compiled only by the local gate and `npm install`
  does not build workspaces. **Fixed by `prepare: "tsc"` in `packages/core`** (`042cbf9`,
  verified locally: `rm -rf dist && npm install` → rebuilt; 811 green). The next build
  **FINISHED**: EAS build `26b6ecf7-b944-4de6-83bb-4f1baa28cc45`, version `0.1.0`, versionCode
  `1`, source SHA `24003f9a6e1a155c1b6565ee08b383831679e475`, **APK sha256
  `a28de650af563782deee79291fedd6b0babed4120e5b270079db4d897a57840e`**. The APK and its
  download URL are never uploaded to artifacts or logs (the repository is public) — the GraphQL
  record is stripped of `artifacts.buildUrl` before upload, and the digest is recorded as the
  integrity value. **Distribution gate: build ✅ · redacted Gitleaks ✅ · checksum ✅ ·
  physical-device smoke test ⏳ PENDING (owner/testers) — the only item left before sharing
  with the ~10 testers.** Free-plan resource ceiling ruled out (builder JVM `Xmx4g`, no OOM).
  Roadmap unchanged. **build, checksum, physical-device smoke test
    pending** the owner's three browser actions (environment, `EXPO_TOKEN` environment secret,
    deployment-gate approval). Roadmap unchanged.

## Current snapshot — 2026-12-06 (Session 27 — mobile sign-in migrated to Supabase email OTP; MSG91 direction superseded)

- **Owner decision executed (`D-024`):** Preview sign-in now uses **Supabase email OTP**; the
  MSG91/SMS direction (`D-022`) is **superseded** and no MSG91/DLT work continues. Supabase Auth
  remains the **sole OTP generator and verifier** (`signInWithOtp({ email })`,
  `verifyOtp({ email, token, type: 'email' })`) — the adapter still only translates; no custom OTP
  logic was written.
- **Playbooks applied before editing:** security + product/session + design-system +
  responsive/accessible + interaction/motion + components (native screen — shadcn inapplicable) +
  visual-review. Acceptance checks drawn from each (state coverage, accessible names/labels/roles,
  44px targets, honest busy/error copy, color-independent errors, evidence-kind honesty).
- **Mobile migration (no server change):** `signin-flow.ts` — email normalisation (trim + lowercase;
  pragmatic validation; `EMAIL_MAX_LENGTH` 254; the **same normalised address goes to send and
  verify**, the documented Supabase failure mode), state/event/effect renames (`emailInput`,
  `pendingEmail`, `email_changed`, `edit_email`, `invalid_email`), copy moved to email wording;
  `supabase-session-provider.ts` — `SupabaseAuthLike` reshaped to the email SDK calls, error text
  never surfaced; `signin-screens.tsx` — `EmailEntry` (email keyboard, `textContentType=emailAddress`,
  `autoComplete=email`, `autoCapitalize=none`, no country prefix), code entry unchanged except
  channel copy; `session-shell.ts` + `App.tsx` wiring; `.rendercheck/render-signin.mjs` re-rendered.
- **Preserved invariants (all re-pinned by tests):** SecureStore remains the only session store;
  refresh/rotation entirely Supabase's; server-side subject→Principal mapping untouched (the app
  never self-assigns); fail-closed unmapped users (`unassigned` → pending-role); demo identities stay
  a separate sandbox-only surface (precedence pinned).
- **Mock-only tests (mandated set):** new `email-signin-flow.test.ts` (16, registered) walks request,
  verification, resend (incl. rate-limited), errors (invalid/expired/network/storage — no session
  ever stored), session restore (resume + revoked-clears + neutral signed-out), and unmapped users
  (pending-role path, bearer-only credential, unavailable-retryable, unauthorized). Existing suites
  updated to email semantics: signin-flow (34), supabase-session-provider (47), session-shell (17),
  wiring guards (20 — including a new email-input attribute guard that fails if any phone keyboard
  or `+91` prefix survives).
- **Supabase email delivery for Preview (verified Dec 2026 docs, reported to owner):** built-in
  sender = **team addresses only, 2 emails/hour, no SLA** (smoke tests only); **custom SMTP**
  (Authentication → Emails → SMTP; credentials in Supabase only) removes the recipient restriction
  and starts at **30/hour**, raisable via Rate Limits; the **Magic Link template must contain
  `{{ .Token }}`** for a 6-digit code; codes 6 digits, 1 h default expiry, 60 s per-user resend,
  30 req/5 min per IP on /otp + /verify. Exact owner steps recorded in the setup sheet addendum.
- **Render evidence:** 14 sign-in states re-rendered via react-native-web SSR (structure, accessible
  names, state differences; **not** native layout/gestures/dynamic type — no emulator here, stated).
  Contrast unchanged (tokens untouched; `signin-contrast.test.ts` computes on actual tokens).
- **Verification:** audit 0; typecheck 0; `npm test` → **795 passing (90 core + 403 admin + 302
  mobile)**; build OK. No real email sent; nothing deployed; `D-012` OPEN; `productionAuthReady`
  false; no MSG91/DLT work done.

## Current snapshot — 2026-12-06 (Session 26 — MSG91 verified as working Preview SMS choice; staff/admin policy default recorded)

- **Owner delegation executed as a verification-and-recording session (no code change):** MSG91
  adopted as the working initial Preview SMS provider, Gupshup deferred (`D-022`); Supabase Auth keeps
  OTP generation/verification; MSG91 is delivery only via the Send SMS Hook; no custom OTP/token
  logic; no provider secrets in mobile/Git/chat; no real OTP send; no Production change.
- **Verification BEFORE any credentials exist** (sources re-read: Supabase Auth Hooks Nov 20 2026 +
  self-hosting hook config Nov 26 2026; MSG91 DLT help pages current June 2026): hook path, Standard
  Webhooks secret format, 5 s budget incl. 3 retries (2 s backoff), 20 KB payload, autoconfirm-OFF
  requirement; DLT PE (₹5,000 + GST per operator portal), 6-alphabet header, template rules
  (`{#var#}`, 1–2 vars, not last token, brand name mandatory, 2–4 business days), `PE_ID`+`DLT_TE_ID`
  on every call. **Two deltas:** OTP category answered (Service Implicit; Transactional is
  banks-only) and **PE–TM chain binding mandatory** (MSG91 TM = Walkover, `1302157225275643280`).
- **Secret store identified from the actual integration:** MSG91 authkey + `SEND_SMS_HOOK_SECRET` live
  only in the Supabase hook environment (owner-configured Edge Function secrets); the admin server
  reads no MSG91 credential (grep-verified; `Msg91SmsSender` deliberately refuses); mobile receives
  only the publishable key. Nothing provider-secret in Git/chat/app bundle.
- **Staff/admin policy working default recorded (`D-023`):** least privilege; no admin bearer
  identities mapped now; admin roles individually owner-designated and server-assigned; ordinary
  staff roles never gain cross-tenant admin access. Already the implemented behaviour (tests pin the
  no-admin-mapping property; `authorizeAction()` scopes staff by assignment) — no code change.
- **Verification gates re-run:** audit 0; typecheck 0; `npm test` → **778 passing**; build OK.
  `D-012` OPEN; `productionAuthReady` false.

## Current snapshot — 2026-12-06 (Session 25 — mock-only end-to-end auth-contract audit: zero confirmed defects)

- **Classification: security/readiness audit.** Playbooks read first and turned into acceptance
  checks (security-and-privacy: recon → coverage ledger → deterministic local tests → attempt to
  disprove → classified findings; TESTING_AND_RELEASE: allowed+denied actor authorization tests,
  sandbox-only; product-and-session-workflow: honest evidence kinds, handoff sync).
- **Scope:** the mobile sign-in/session flow (`api-client.ts` bearer-only, `secure-session.ts`
  SecureStore lifecycle) and **every API route** (9 route files, 11 endpoints). Deliverables: a
  machine-readable route inventory test and a live local HTTP matrix. **No implementation change
  beyond the new test; no policy change; no staff/admin mapping added.**
- **New test:** `apps/admin/src/lib/auth-contract-audit.test.ts` (23, registered in
  `apps/admin/package.json`) — fs-enumerates every route file and requires the set to equal the
  classified inventory (no route can appear, disappear, or change credential mode silently);
  per-route credential-wiring guards with positive controls (seam routes resolve only through
  `resolveRequestPrincipal`, session stays cookie-only, `/auth/me` stays bearer-only, OTP stays
  provider-boundary and never mints codes); the consolidated bearer-authority matrix (expired,
  bad-signature, revoked, wrong-scheme, malformed → refused with no principal attached even when a
  valid admin cookie is present; unmapped/suspended → `unassigned`; forged `role: admin` claims
  ignored; no directory subject maps to admin); the production-refusal matrix calling the real
  gates (`resolveDirectoryForDeployment` refuses declared production even with the allow flag; the
  session secret refuses deployed environments; payments are sandbox-only at the type level with
  the synthetic in-process double; no payment-provider configuration read anywhere in the store);
  repo hygiene (no tracked `.env`/key material, placeholder-only env template).
- **Live HTTP evidence** (two isolated local servers, fixtures only — no deployed state touched):
  sandbox server on :3112 ran the full matrix (valid bearer 200s with `mechanism=bearer_token` on
  every bearer-accepted route; expired/bad-signature bearer **plus a valid admin cookie** → 401
  `INVALID_TOKEN`, wrong scheme → 401 `BEARER_REQUIRED` — cookie never consulted; suspended → 403
  `UNASSIGNED`; client2 vs client1 booking → indistinguishable 404 / exact `authorizeAction` 403;
  vendor bearer + admin cookie on all three admin routes → 403 exact store texts with vendor state
  unchanged after the verify denial; OTP → 503; admin-cookie flows intact incl. the reset restoring
  pristine). A **production-declared** server (`VERCEL_ENV=production`, declared locally only)
  refused sandbox sign-in 403 `SANDBOX_AUTH_DISABLED`, closed the fixture directory (503
  `DIRECTORY_NOT_CONFIGURED` on bearer routes), and kept OTP 503 — production refusal proven live.
- **Findings:** **zero confirmed authorization defects.** Observation (hygiene, not fixed — not a
  demonstrated behavioral defect): dead unused imports (`cookies`, `SESSION_COOKIE_NAME`,
  `verifySignedSessionToken`) in `apps/admin/src/app/api/v1/bookings/route.ts` with no call sites;
  cleanup deferred to the next slice touching that file. One rejected finding (`git ls-files` run
  from a subdirectory had suggested `.env.example` untracked — it is tracked). Three first-run
  audit-harness defects (token helper, revocation store pass-through, DER parsing) honestly
  recorded — each initially mimicked a contract violation and was disproved against existing suites.
- **Verification:** audit 0; typecheck 0; `npm test` → **778 passing (90 core + 403 admin +
  285 mobile)**; build OK. No Vercel/connector/deployment action taken; `productionAuthReady`
  false; `D-012` OPEN.

## Current snapshot — 2026-12-06 (Session 24 — sandbox reset investigated: fail-closed, no bearer access)

- **State:** `D-012` **OPEN**. Production auth **unchanged**. No provider credential, no real OTP,
  no Production deploy, no live charge. `productionAuthReady` still **`false`**. HEAD at session
  start `d398ecc` (Session 23), worktree clean, matches remote.

- **Investigation outcome: `POST /api/v1/sandbox/reset` stays fail-closed — no bearer access
  granted** (the Session-20/23 pattern, third application).
  - **Classification: destructive privileged operation.** It swaps the process-memory fixture store
    for a freshly built one.
  - **Sandbox-only verified BEFORE any change (the STOP-gate):** `resetSandboxState()` is
    `globalThis.__catercubeSandboxState = createFreshState()` — fixture-built, in-process; the store
    file contains **no network primitive, no filesystem access, and no environment read** anywhere;
    no shared or Production backing store exists (the per-process fixture store is the system's only
    state, a recorded limitation). A reset can never reach non-sandbox or shared state. The reset
    was exercised **only against isolated local fixtures** — never against any deployed Preview or
    Production state.
  - **Authorization note (recorded, not changed):** unlike the other admin routes, this route's
    admin gate lived in the route file (`role !== 'admin'` → 403); the store helper has always been
    an unguarded fixture operation. The gate moved **verbatim** into the core and still runs before
    the destructive effect — semantics byte-preserved.
  - **Decision:** fail-closed — no fixture admin, no token-claim admin, no elevated role. The
    fixture directory maps no admin subject.
  - **What changed (fail-closed recognition, not access):** the route POST resolves through the
    shared resolver as a thin wrapper; the decision lives in **`sandbox-reset.ts` (NEW)**. Any
    `Authorization` header is authoritative — invalid/expired/revoked/wrong-scheme → 401 with the
    cookie never read; unmapped/suspended → 403 `UNASSIGNED`; authenticated bearer callers hit the
    verbatim admin gate (403 exact route text). No header → the byte-identical cookie flow,
    including the `no-store` header on every response. **Every denial leaves the entire resettable
    state byte-unchanged** — proven against deliberately drifted state (a seeded deposit), the
    strongest no-reset form: a refusal demonstrably did not run the destructive effect.

- **Tests (20 new):** cookie compatibility (byte-identical 401, exact `{ ok, bookings, vendors }`
  200 key set with fixtures restored to pristine, exact route 403 text for a non-admin cookie with
  **no reset**); the destructive effect itself pinned (admin reset restores pristine after drift, so
  every denial test is meaningful); fail-closed bearer — expired/revoked/bad-sig/wrong-scheme bearer
  **plus a valid admin cookie** → 401 with drifted state byte-unchanged; no widening — all six
  mapped subjects → 403 exact text and no reset, unmapped/suspended → 403 `UNASSIGNED`, forged
  `role: admin` claim → 403, the directory-maps-no-admin property; mutation proofs — cookie fallback
  destroys the drifted state on an expired token and trusted-claims resolution does the same (both
  caught); **sandbox-only reach guards** — no network/fs primitive anywhere in `store.ts`, no env
  read in the reset function, the core has exactly one reset call, the route wires the resolver and
  preserves `no-store`; positive controls.

- **Live HTTP evidence** (isolated local server only): bearer client2 seeds a deposit (drift);
  bearer client/vendorA → 403 exact text, expired/bad-sig → 401, suspended → 403 `UNASSIGNED`,
  wrong scheme → 401 `BEARER_REQUIRED` — and **the drift survived every denial**; then the admin
  cookie reset → 200 `ok=true bookings=2 vendors=2` and the seeded intent is gone (fixtures
  restored).

- **Verification:** audit 0; typecheck clean; `npm test` → **755 passing (90 core + 380 admin +
  285 mobile)**; build OK.

- **Remaining gaps (honest list):**
  - **Intentionally cookie-only:** `/api/v1/session`, `/api/v1/auth/otp` (out of scope by
    instruction, unchanged).
  - **Bearer-recognized, access-denied (fail-closed):** `GET /api/v1/escalations`, `POST
    /api/v1/vendors/[id]/verify`, `POST /api/v1/sandbox/reset` — all gated by the same D-012
    prerequisite (a production-gated staff/admin directory with owner-approved role assignment).
  - Revocation is process-local memory; re-acknowledgement still has no duplicate guard (pinned);
    the `apply_event` effective-scope owner decision remains open.

## Current snapshot — 2026-12-06 (Session 23 — vendor verify investigated: fail-closed, no bearer access)

- **State:** `D-012` **OPEN**. Production auth **unchanged**. No provider credential, no real OTP,
  no Production deploy, no live charge. `productionAuthReady` still **`false`**. HEAD at session
  start `3418ff7` (Session 22), worktree clean, matches remote.

- **Investigation outcome: `POST /api/v1/vendors/[id]/verify` stays fail-closed — no bearer access
  granted** (the Session-20 escalations pattern, applied to the second admin-only route).
  - **Classification: privileged vendor-verification write.** The verification status gates which
    caterers may receive bookings — client discovery filters on `VERIFIED_PILOT_PARTNER`, so the
    write moves the trust boundary itself. Store gate (`updateVendorVerificationByAdmin`, role !==
    'admin' → 403 with its exact text) is defence in depth. **Audit semantics preserved exactly:**
    the store records no audit event for vendor verification — the evidence note IS the evidence
    record; nothing was added or changed.
  - **Decision:** admin-only with no legitimate bearer admin mapping (the directory deliberately
    maps no admin subject; supervisor/field-worker mappings are not admin). No fixture admin, no
    token-claim admin, no elevated vendor/supervisor/field-worker role, nothing widened.
  - **What changed (fail-closed recognition, not access):** the route POST resolves through the
    shared resolver as a thin wrapper; the decision lives in **`vendor-verify.ts` (NEW)** with the
    verbatim status allowlist. Any `Authorization` header is authoritative — invalid/expired/
    revoked/wrong-scheme → 401 via the shared table with the cookie never read; unmapped/suspended
    → 403 `UNASSIGNED` before body parsing; authenticated bearer callers hit the **unchanged store
    admin gate** (403 exact text) because no mapping can produce an admin today. No header → the
    byte-identical cookie flow, **including the route's no-cache-header posture** (deliberately
    not "improved" — byte-preservation beats a nice-to-have header). Validation order unchanged
    (auth → parse → schema → gate → note → vendor) and every denial happens before mutation.
  - **Prerequisite for safe bearer access (reported, not built):** a server-side, production-gated
    directory that legitimately maps staff/admin subjects — owner-approved role assignment, not
    token claims (D-012). The route already admits such a mapping with no further change.

- **Tests (21 new):** cookie compatibility (byte-identical 401, exact `{ vendor }` 200 key set with
  the updated status + evidence note, exact store 403 text for a non-admin cookie, unchanged
  400/422/404 texts in the same order, verbatim status allowlist); fail-closed bearer — expired/
  revoked/bad-sig/wrong-scheme bearer **plus a valid admin cookie** → 401 with the vendor catalog
  byte-unchanged; no widening — all six mapped subjects → 403 exact store text, unmapped/suspended
  → 403 `UNASSIGNED` pre-parse (even a malformed body), forged `role: admin` claim → 403, the
  directory-maps-no-admin property; **no state changes on ANY denial** — the vendor catalog
  (statuses + evidence notes) byte-compared on every denial path; mutation proofs — cookie fallback
  performs the privileged write on an expired token and trusted-claims resolution performs it
  cross-credential (both caught); source guards (no other mutation reachable, no route-level authz,
  no logging/fixture ids, positive controls).

- **Live HTTP evidence** (real route, ES256): admin cookie verify → 200 (`demo_vendor_coastal` →
  `VERIFIED_PILOT_PARTNER`, the write working as always); no credential → 401; bearer
  client/vendorA/fieldWorker **+ valid admin cookie** → 403 store text (no fallback); suspended +
  admin cookie → 403 `UNASSIGNED`; expired/bad-sig → 401; wrong scheme → 401 `BEARER_REQUIRED`;
  then after a sandbox reset: expired bearer + admin cookie (401) and vendor bearer (403) left
  `demo_vendor_coastal` **invisible to client discovery** — no verification state change from any
  denial.

- **Verification:** audit 0; typecheck clean; `npm test` → **735 passing (90 core + 360 admin +
  285 mobile)**; build OK.

- **Remaining gaps (honest list):**
  - **Cookie-only:** `/api/v1/sandbox/reset` (admin), `/api/v1/session`, `/api/v1/auth/otp`.
  - **Bearer-recognized, access-denied (fail-closed):** `GET /api/v1/escalations` and now `POST
    /api/v1/vendors/[id]/verify` (both need the D-012 staff/admin directory prerequisite).
  - Revocation is process-local memory; re-acknowledgement still has no duplicate guard (pinned);
    the `apply_event` effective-scope owner decision remains open.

## Current snapshot — 2026-12-06 (Session 22 — bearer authentication for the payment POST; simulation-only confirmed)

- **State:** `D-012` **OPEN**. Production auth **unchanged**. No provider credential, no real OTP,
  no Production deploy, no live charge. `productionAuthReady` still **`false`**. HEAD at session
  start `ee4ea13` (Session 21), worktree clean, matches remote.

- **Classification: access to a sensitive payment write.** The STOP-gate was applied first:
  **simulation-only is confirmed unambiguously** — (1) the only provider implementation is
  `createSyntheticSandboxProvider()` (in-process double, deterministic `sbx_…` reference, "no
  randomness, no network, no secret"); (2) the core **refuses any provider not branded
  `isSandboxOnly: true`** (createDepositIntent + createRefundIntent invariants); (3) grep across the
  full reachable chain (route → store → core payments) finds **zero** network primitives; (4) every
  outcome carries `PAYMENT_SIMULATION_NOTICE`. Had any of that been ambiguous, the route would have
  stayed cookie-only.

- **Delivered: `POST /api/v1/bookings/[id]/payments` authenticates through the shared resolver.**
  - **`payments-commands.ts` (NEW)** — `EVENT_TYPES`, `parsePaymentEvent`, `parseCommandPayload`
    moved **verbatim** from the route; strict-parse rules byte-identical; client fields beyond the
    read set are dropped (actor/role/tenant/assignment are inexpressible).
  - **`payments-write.ts` (NEW)** — the pure write core: `unauthenticated` → the route's own 401
    body; refusals via the shared table (401 `INVALID_TOKEN`/`BEARER_REQUIRED`, 403 `UNASSIGNED`
    before body parsing, 503); 400 texts unchanged; `executePaymentCommand()` untouched
    (`authorizePaymentAction()`, server-computed amounts, purpose-scoped idempotency, the
    `isSandboxOnly` invariant, simulation branding). Route POST is a thin wrapper; GET untouched.
  - **Pre-existing defect found during investigation and fixed (denial ordering):** a cross-principal
    `apply_event` was applied to state BEFORE the projection check — a 403 arrived **after a real
    mutation** (confirmed by experiment: intent flipped to `SUCCEEDED` behind the 403, with a
    guessable intent id `pi_<booking>_DEPOSIT`). The store now projects before mutating: identical
    results for authorized callers, denials leave state byte-unchanged. Pinned by a regression test
    and proven live. The deposit/refund branches were already pre-authorized (owning client/admin
    always pass `booking:read`), so only the apply_event branch was reachable — it is the only line
    order that moved; no transition, pricing, refund or idempotency rule changed.
  - **Existing `apply_event` scope recorded honestly (unchanged, flagged):** its effective
    authorization is the booking-read projection (owning client/vendor, assigned field roles, admin
    can apply bound sandbox events). Binding checks (booking/intent/amount/currency) are strict,
    duplicates are ignored, terminal states are protected. A separate owner decision on whether
    event application should require a payment-action role is noted in the threat model — not
    changed here, to avoid altering payment semantics.

- **Tests (32 new + 1 updated positive control):** cookie compatibility (byte-identical 401, exact
  raw success key set incl. the undefined-valued `outcome` key, exact denial shapes with the
  simulation notice, 400 texts, 404 masking + branding); bearer write (server-computed amount,
  idempotent replay returns the original intent with exactly one deposit intent existing; forged
  amount → 422 tamper rejection with nothing written; forged identity/price fields dropped;
  cookie-vs-bearer byte-parity); denials (vendor/field worker exact texts, cross-principal 403,
  cross-principal `apply_event` 403 **with state byte-unchanged** — the regression test, unassigned
  403 pre-parse, 404); invalid/revoked/bad-sig/wrong-scheme bearer **+ valid owner cookie → 401 with
  payment state byte-unchanged**; vendor bearer + owner cookie → 403 bearer wins; mutations (cookie
  fallback → deposit proceeds on an expired token; elevation → cross-principal write proceeds —
  both caught); source guards (no network primitive in the write surface; the core refuses non-
  sandbox providers and injects only the synthetic double; simulation notice on every outcome path;
  no authz/pricing of its own; no logging/fixture ids; positive controls).

- **Live HTTP evidence** (real route, ES256): cookie vs bearer deposit → identical 200 (server
  amount 1,283,250, `sbx_` reference); replay → same intent (idempotent); forged amount after the
  deposit exists → rides the idempotent replay (no second intent; the fresh-state 422 tamper case is
  unit-proven); vendorA → 403 exact text; client1 deposit → 403; **client1 apply_event → 403 and the
  intent stays `PENDING` with no applied events (the fix, live)**; suspended + cookie → 403
  `UNASSIGNED`; expired/bad-sig + cookie → 401; wrong scheme → 401 `BEARER_REQUIRED`; no credential
  → 401; admin cookie apply_event → `applied`/`SUCCEEDED`, duplicate → `duplicate_ignored` (no
  bearer admin exists by design).

- **Verification:** audit 0; typecheck clean; `npm test` → **714 passing (90 core + 339 admin +
  285 mobile)**; build OK.

- **Remaining gaps (honest list):**
  - **Cookie-only:** `/api/v1/sandbox/reset` (admin), `/api/v1/vendors/[id]/verify` (admin),
    `/api/v1/session`, `/api/v1/auth/otp`. **Bearer-recognized, fail-closed:** `GET
    /api/v1/escalations`. **Every other route accepts bearer.**
  - The `apply_event` effective scope (= booking-read) is pre-existing and now needs an owner
    decision (recorded in the threat model); revocation is process-local memory; re-acknowledgement
    still has no duplicate guard (pinned).

## Current snapshot — 2026-12-06 (Session 21 — the mobile write interaction: guided action on the bearer actions route)

- **State:** `D-012` **OPEN**. Production auth **unchanged**. No provider credential, no real OTP,
  no Production deploy, no live charge. `productionAuthReady` still **`false`**. HEAD at session
  start `7766fc4` (Session 20), worktree clean, matches remote.

- **Classification: authenticated mobile write interaction** — the first mobile write. The full UI
  playbook set applied (design-system-and-frontend, responsive-and-accessible-ui,
  interaction-and-motion, components-and-shadcn-workflow, visual-review-and-anti-slop) plus
  security-and-privacy and product-and-session-workflow; acceptance checks written into the module
  headers before implementation. **Not applicable, briefly:** the web/shadcn component workflow
  (React Native primitives and the existing token module are reused; no shadcn component is
  introduced), and there is no motion step beyond the existing ActivityIndicator pattern.

- **Delivered: one guided write affordance on the mobile bookings screen, wired to the existing
  Session-17 bearer route.**
  - **API client (`submitBookingAction`)** — sends **only** the access token plus
    `accept`/`content-type`; the refresh token is unreachable from the write path (type + test
    enforced). The payload union is closed to three existing server commands
    (`acknowledge_vendor_allergy`, `transition_status` → `VENDOR_ACCEPTED`,
    `confirm_field_safety_brief`) — no `assign_operations`, no payment command, no cancellation, no
    identity/tenant/actor/assignment fields. Outcomes are a closed set with **`ambiguous`** distinct
    from a read failure: a transport drop on a write means the result is unknown.
  - **Flow logic (`booking-action-flow.ts`)** — guidance derives one candidate action per booking
    from the **server-resolved role** (`/me`) and the **server-projected** list: vendor
    un-acked `REQUESTED` → ack; vendor acked `REQUESTED` → record accept; field worker in an active
    stage → confirm; everything else → no affordance. `writeFlowOutcome()` phrases every banner
    around the **refetched** server status (success with a failed refresh says the status could not
    be loaded; denials show the server text verbatim; ambiguous says "may or may not have gone
    through" and points at the refreshed status); no copy implies confirmation, capacity or
    delivery.
  - **Screen (`AssignedBookings`)** — one button per candidate booking with
    `accessibilityRole="button"`, a booking-naming `accessibilityLabel`, `accessibilityState`
    (disabled/busy), the 44 px `touchTargetMin`, purpose caption, tone-styled outcome banner with
    `accessibilityLiveRegion="polite"` (`alert` role for denials), and an in-flight busy row.
    **Single-flight:** `actionInFlight` disables every write affordance until the outcome AND the
    post-outcome refetch complete — the acknowledgement has no server-side duplicate guard, so an
    accidental repeat is impossible from this surface. No auto-retry anywhere.
  - **App wiring** — write → refetch → banner; `unauthorized` switches to the existing session-ended
    surface (no cookie/demo fallback); write state resets on sign-out/sign-in; the demo surface and
    the unassigned screen are untouched (source-guarded).
  - **Additive client field:** `BookingListItem.vendorAllergyAckedAtIso` carried from the projection's
    `safetyBrief.vendorAcknowledgedAt` (present → value, absent → null) — used only for guidance;
    the existing strict-shape tests were updated for it and still prove nothing else is added,
    defaulted or reordered.

- **Tests (28 new, mocks only):** request hygiene (one POST, closed header set, exact payload,
  booking id URL-encoded, refresh token nowhere, no retry loop); every outcome kind mapped
  (200-with/without-usable-booking, 403 Denied/UNASSIGNED, 422, 400, 404, 401, 503/5xx, transport →
  ambiguous); **invalid bearer → unauthorized after exactly one request** with no cookie/demo
  fallback; guidance matrix (incl. every non-candidate role/status → no affordance; the payload
  union cannot express forbidden commands — source guard); flow copy table (refresh-first, no
  optimistic claims, denials verbatim, ambiguous honesty, retry only where it can change the
  answer); shell reads the session fresh (spied `load`); single-flight button state; demo/provider
  separation guards.

- **Render evidence (RN-web DOM, 18 assertions):** exactly one write affordance for the guided
  vendor state (+ Sign out); none for client/other roles; booking-naming labels; enabled when idle,
  `aria-disabled` + busy text when in flight; denial as `role="alert"` with the server text
  verbatim; success copy names the refreshed status; polite live regions; fixture labelling intact.
  **Requires native-device verification (honest limits):** real TalkBack/VoiceOver behavior, actual
  touch-target ergonomics on hardware, keyboard focus order, and visual layout on device sizes —
  the DOM evidence proves structure, roles, labels and states, not pixels or screen readers.

- **Live HTTP evidence (real route, ES256):** the exact mobile loop — GET shows unacked `REQUESTED`
  → POST ack (200, `vendorAcknowledgedAt` set) → GET refetch shows the ack → guidance would offer
  accept → POST accept (200, `VENDOR_ACCEPTED`) → GET refetch confirms; a transition on an
  unrelated booking surfaced the 422 invalid-transition text live. (S17's live matrix already covers
  401/403/404/no-fallback on this route.)

- **Verification:** audit 0; typecheck clean; `npm test` → **682 passing (90 core + 307 admin +
  257→285 mobile)**; build OK; RN-web rendercheck 18/18.

- **Remaining gaps (honest list):**
  - **Cookie-only (no bearer recognition):** `POST /api/v1/bookings/[id]/payments` (charges — the
    next candidate for a client bearer, with owner sign-off), `/api/v1/sandbox/reset` (admin),
    `/api/v1/vendors/[id]/verify` (admin), `/api/v1/session`, `/api/v1/auth/otp`.
  - **Bearer-recognized, access-denied (fail-closed):** `GET /api/v1/escalations` (needs the D-012
    staff/admin directory prerequisite).
  - Re-acknowledgement still has no server-side duplicate guard (pinned) — the UI's single-flight
    and guidance mitigate, but the server-side decision is still open. Native-device verification
    of the new affordance is outstanding (see render-evidence limits).

## Current snapshot — 2026-12-06 (Session 20 — escalations investigated: fail-closed, no bearer access)

- **State:** `D-012` **OPEN**. Production auth **unchanged**. No provider credential, no real OTP,
  no Production deploy, no live charge. `productionAuthReady` still **`false`**. HEAD at session
  start `67b59cd` (Session 19), worktree clean, matches remote.

- **Investigation outcome: `GET /api/v1/escalations` stays fail-closed — no bearer access granted.**
  - **Classification (from the route's actual methods and effects):** admin-only, cross-tenant
    operational aggregation — GET-only, no body, no mutation, no audit records; the payload exposes
    the existence and timing of every client's and vendor's bookings. Store gate is defence in
    depth (`role !== 'admin'` → 403 with its exact text).
  - **Decision branch:** the route is admin-only and **no legitimate server-side bearer admin
    mapping exists** — the fixture directory deliberately maps no admin subject ("the app cannot
    ask to be an admin"); supervisor/field-worker staff mappings exist but are not admin, and
    elevating them would widen authorization. No fixture admin was added, no token role claim is
    trusted, no authorization widened.
  - **What changed (fail-closed recognition, not access):** the route GET resolves through the
    shared resolver as a thin wrapper; the decision lives in **`escalations-read.ts` (NEW)**. Any
    `Authorization` header is authoritative — invalid/expired/revoked/wrong-scheme → 401 via the
    shared table with the cookie never read; unmapped/suspended → 403 `UNASSIGNED`; authenticated
    bearer callers hit the **unchanged store admin gate** and are 403-denied today. No header →
    the byte-identical cookie flow (`Authentication required.` 401, store 403, unchanged
    `{ escalations, policy, isApprovedPolicy: false, checkedAt }` 200 shape with `no-store`).
    Optional `nowIso`/`checkedAtIso` injectable clocks keep tests deterministic (production keeps
    both real clocks).
  - **Prerequisite for safe bearer access (reported, not built):** a server-side, production-gated
    directory that legitimately maps staff/admin subjects to the admin principal — owner-approved
    role assignment, not token claims (D-012) — plus an explicit owner decision on which staff
    roles may read the cross-tenant queue. The route code already admits such a mapping with no
    further change.

- **Tests (20 new):** cookie compatibility (exact 200 key set, `isApprovedPolicy: false`, seeded
  `DEMO-BK-102/BREACHED` at the fixed clock, byte-identical 401, exact store 403 text for a
  non-admin cookie); fail-closed bearer — expired/revoked/bad-sig/wrong-scheme bearer **plus a
  valid admin cookie** → 401 with booking state byte-unchanged; no widening — every mapped subject
  (client/client2/vendorA/vendorB/supervisor/fieldWorker) → 403 exact store text, unmapped/
  suspended → 403 `UNASSIGNED`, forged `role: admin` claim → still 403, and the pinned property
  that the directory maps **no admin subject**; mutation proofs — cookie fallback leaks the queue
  on an expired token and trusted-claims resolution reads it cross-tenant (both caught); source
  guards — no mutation reachable, no route-level authz, no logging/fixture ids, positive controls.

- **Live HTTP evidence** (real route, ES256 tokens): admin cookie → 200 (`queue=1:
  DEMO-BK-102/BREACHED`, `approved=false`); no credential → 401; bearer client/vendorA/fieldWorker
  **+ valid admin cookie** → 403 store text (no fallback); suspended + admin cookie → 403
  `UNASSIGNED`; expired/bad-sig + admin cookie → 401; wrong scheme + admin cookie → 401
  `BEARER_REQUIRED`; `cache-control: no-store` present.

- **Verification:** audit 0; typecheck clean; `npm test` → **654 passing (90 core + 307 admin +
  257 mobile)**; build OK.

- **Remaining gaps (honest list):**
  - **Bearer-recognized but access-denied (fail-closed):** `GET /api/v1/escalations` (this slice;
    needs the D-012 staff/admin directory prerequisite).
  - **Cookie-only (no bearer recognition yet):** `POST /api/v1/bookings/[id]/payments` (charge
    execution — deliberately last), `/api/v1/sandbox/reset` (admin), `/api/v1/vendors/[id]/verify`
    (admin), `/api/v1/session`, `/api/v1/auth/otp`. The two admin routes are candidates for the
    same fail-closed recognition pattern; the payment POST is the one route a *client* bearer
    could legitimately use once migrated.
  - Revocation is process-local memory; durable revocation and the production directory remain
    D-012 work. Re-acknowledgement still has no duplicate guard (pinned, needs a decision).

## Current snapshot — 2026-12-06 (Session 19 — bearer authentication for the payments READ route)

- **State:** `D-012` **OPEN**. Production auth **unchanged**. No provider credential, no real OTP,
  no Production deploy, no live charge. Real-provider flag still `false`. `productionAuthReady`
  still **`false`**. HEAD at session start `90e6d0e` (Session 18), worktree clean, matches remote.

- **Classification: authenticated access to sensitive payment data** — the strictest acceptance bar
  in the project: denials must expose no payment state. Security-and-privacy applied in full
  (threat model entry added; negative cross-user/tenant tests; sandbox-only; no live charge), plus
  the product/session workflow. **Not applicable, briefly:** the design/frontend/interaction/
  accessibility/visual skills — API-boundary slice only; no screens touched; the response shape is
  byte-unchanged.

- **Delivered: `GET /api/v1/bookings/[id]/payments` authenticates through the shared resolver.**
  - **`payments-read.ts` (NEW)** — the pure read decision: `unauthenticated` → the route's
    long-standing `{ error: 'Authentication required.' }`; every other refusal through the shared
    tested table (401 `INVALID_TOKEN` / 401 `BEARER_REQUIRED` / 403 `UNASSIGNED` / 503); the read
    itself is the **unchanged** `listPaymentIntentsForPrincipal()` — object scope stays in
    `projectBookingForPrincipal()` / `booking:read`, out-of-scope and missing bookings stay
    indistinguishable 404s, and the 200 payload `{ simulation, simulationNotice, intents }` is the
    store's, with no fields added or removed. The core performs no authorization of its own and
    cannot reach a payment command (source-guarded read-only).
  - **Route GET** — thin wrapper: `resolveRequestPrincipal(request)` → core → `NextResponse`
    no-store. Any `Authorization` header is authoritative: invalid/expired/revoked → 401 with the
    cookie never read; unknown/suspended → 403 `UNASSIGNED` before any booking lookup.
  - **`POST /api/v1/bookings/[id]/payments` is untouched** — cookie-only, still the only place a
    sandbox charge can be initiated (live-proven: bearer POST → 401, cookie POST → 200).
  - Nothing else changed: no amounts, no pricing rules, no response fields, no payment semantics.

- **Tests (28 new, mocks only):** cookie compatibility (byte-identical 401/404/200 payloads and
  the exact key set of the 200 body); permitted roles — owning client, owning vendor, assigned
  field worker (existing `booking:read` semantics pinned unchanged), with a seeded sandbox deposit
  showing server-computed amount/currency/status; denials with **real intent data behind them** —
  cross-principal 404 both directions, cross-tenant vendor 404 both bookings, unassigned field
  worker 404, unmapped/suspended 403 `UNASSIGNED` before lookup, and every denial body carrying
  only `{ error [, code] }` with no `intents` key; bearer-authoritative — expired/revoked-session/
  bad-sig/wrong-scheme bearer **with a valid cookie present** → 401 and the payment state
  byte-unchanged; no-credential 401; a pinned property that **no directory subject can elevate to
  admin** through a token; mutation checks — cookie fallback *leaks the seeded intent* (caught by
  the 401 tests) and trusting token identity claims *enables the cross-principal read* (caught by
  the 404 tests); source guards — no payment command reachable, no re-implemented scope checks, no
  logging/fixture ids, positive controls.

- **Live HTTP evidence** (real route, ES256 tokens; deposit seeded through the untouched cookie
  POST): cookie vs bearer GET → identical 200 payloads; client1 on client2's seeded booking → 404
  no data; vendorA → 200 seeded intent (`amountPaise` server-computed); vendorB cross-tenant → 404
  both bookings; fw1 assigned → 200 / unassigned → 404; unmapped/suspended + valid cookie → 403
  `UNASSIGNED`; expired/bad-sig + valid cookie → 401; no credential → 401 byte-identical; missing
  booking → 404; bearer POST deposit → 401 (`POST` stays cookie-only); `cache-control: no-store`
  present on 200s (same as the S15/S17 wrappers).

- **Verification:** audit 0; typecheck clean; `npm test` → **634 passing (90 core + 287 admin +
  257 mobile)**; build OK.

- **Remaining gaps (honest list):**
  - **Routes still cookie-only:** `POST /api/v1/bookings/[id]/payments` (deliberately — it executes
    charges), `/api/v1/escalations`, `/api/v1/sandbox/reset`, `/api/v1/vendors/[id]/verify`,
    `/api/v1/session`, `/api/v1/auth/otp`.
  - Revocation is process-local memory; durable revocation and the production directory remain
    D-012 work. Re-acknowledgement still has no duplicate guard (pinned, needs a decision).

## Current snapshot — 2026-12-06 (Session 18 — bearer authentication for POST /api/v1/bookings)

- **State:** `D-012` **OPEN**. Production auth **unchanged**. No provider credential, no real OTP, no
  Production deploy. Real-provider flag still `false`. `productionAuthReady` still **`false`**.
  HEAD at session start `ab6bb3b` (Session 17), worktree clean, matches remote.

- **Classification: authenticated booking-write change** (auth boundary + creation rules + safety
  validation + rate limiting). Playbooks applied and turned into acceptance checks before editing:
  security-and-privacy (deny-by-default authz; server-side schemas; idempotency; no token logging;
  negative cross-user/tenant tests; sandbox-only) and product-and-session-workflow (classify, gates,
  records). **Not applicable, briefly:** the design/frontend/interaction/accessibility/visual skills
  — this slice is API-boundary only with no screens touched (the task explicitly forbids a mobile
  create UI), so there is nothing for them to review.

- **Delivered: `POST /api/v1/bookings` (both `create` and `preview_safety`) authenticates through
  the shared resolver.**
  - **`booking-create-commands.ts` (NEW)** — `parseCreateBody`, its bounds (`MAX_BODY_BYTES`,
    `MAX_MENU_SELECTIONS`, `MAX_ALLERGENS`, `MAX_PREFERENCES`, `MAX_CUSTOMIZATIONS`) and
    `asStringArray` moved **verbatim** out of the route. Schema rules, array caps and length limits
    are unchanged; any client field beyond those read (role, tenant, actor, assignment, price,
    `clientId`) is dropped.
  - **`booking-create.ts` (NEW)** — the pure decision core: non-authenticated outcomes map through
    the shared `accessErrorResponse` table plus the POST path's long-standing
    `{ error: 'Authentication required.' }`; the unchanged 413 size guard (header + raw length),
    400 JSON parse, and 400 action dispatch; `preview_safety` client-only with the unchanged
    `previewBookingSafety()` scoped to the resolved principal's id; `create` client-only with
    `clientId` taken from the **resolved principal** (a `clientId` in the body is never read).
    Pricing, terms version, the 48-hour floor, vendor verification, safety acknowledgement,
    idempotency and audit are the store's, untouched. An optional `nowIso` forwards to the store for
    deterministic tests (production keeps the real-clock default).
  - **Route (slimmed to 112 lines)** — `resolveRequestPrincipal(request)` → core → `NextResponse`
    with `no-store`. Any `Authorization` header is authoritative: invalid/expired/revoked → 401 with
    the cookie never read; verification-incapable deployment → 503; unmapped/suspended → 403
    `UNASSIGNED` **before the body is parsed**.
  - **Contract defect caught during testing (and fixed):** the core initially spread store
    `fieldErrors` at the top level of the body; the pre-existing `jsonError` contract nests them
    under a `fieldErrors` key (`{ error, fieldErrors: { … } }`). The core now matches the contract
    exactly — pinned by the live fieldErrors assertion.
  - **Everything security-relevant is untouched:** pricing (server-computed; client price fields
    dropped), terms acceptance, the ≥48-hour floor, vendor verification, safety acknowledgement,
    request-key idempotency, the per-client submission throttle, and audit behavior.

- **Tests (28 new, mocks only — API boundary only, no mobile changes):** cookie compatibility
  (201 `{ created, booking }` contract, byte-identical 401 body, preview fields preserved); bearer
  create with the audit actor = resolved principal; client-supplied `clientId`/`role`/`actorId`/
  `tenantId`/price fields dropped (parser emits none of them); idempotent replay over bearer → 200
  `created: false`, no duplicate; preview persists nothing (byte-identical store snapshot);
  pre-existing booking rules bind bearer callers (unverified vendor → 422; 48h floor → 422 with the
  unchanged `fieldErrors.eventDateIso` text); vendor denied on both paths with the exact pre-existing
  texts naming the role; unmapped/suspended → 403 `UNASSIGNED` pre-parse; expired/revoked/bad-sig
  bearer **with a valid client cookie present** → 401 and the store byte-unchanged; wrong scheme →
  401 `BEARER_REQUIRED`; bearer-for-one-identity + cookie-for-another → the bearer identity is
  denied, the cookie does not rescue it; malformed/absent body → 400; oversized (raw length and
  header) → 413; unknown action → 400 with the exact text; distinct create/preview schema 400s;
  preview unknown vendor → 404; parser bounds unchanged; source guards (no `console.*`, no demo
  refs, no `authorizeAction` in the core, no payment functions reachable).
- **Regression proofs (mutation checks):** a resolver that falls back to the cookie on refusal →
  the expired-token create *succeeds* (caught by the 401/store-untouched tests); a resolver that
  returns an elevated principal → a non-client create *succeeds* (caught by the role-denial tests).

- **Live HTTP evidence** (real route, ES256 tokens, mock data; terms `pilot-2026-12-draft-3`):
  cookie create → 201 `created=true … client=demo_client_1`; bearer create → 201 same contract;
  body claiming `clientId=client2` + `role=admin` + price → 201 still scoped to `demo_client_1`;
  idempotent replay → 200 `created=false` same id; vendor → 403 exact text; unmapped/suspended →
  403 `UNASSIGNED`; expired/bad-sig + valid cookie → 401 `INVALID_TOKEN`; oversize raw body → 413;
  preview → 200 with `normalizedAllergens` + terms; vendor preview → 403; unknown vendor preview →
  404; unverified vendor → 422; 48h floor → 422 `fieldErrors.eventDateIso`; malformed JSON / unknown
  action / bad schema → the exact 400s; no credential → 401; wrong scheme → 401 `BEARER_REQUIRED`.

- **Verification:** audit 0; typecheck clean; `npm test` → **606 passing (90 core + 259 admin +
  257 mobile)**; build OK.

- **Remaining gaps (honest list):**
  - **Routes still cookie-only:** `/api/v1/bookings/[id]/payments` (GET+POST), `/api/v1/escalations`,
    `/api/v1/sandbox/reset`, `/api/v1/vendors/[id]/verify`, `/api/v1/session`, `/api/v1/auth/otp`.
  - **Every booking route a phone needs now accepts bearer** — but there is still no mobile create
    UI (deliberate), and payments remain cookie-only.
  - Revocation is process-local memory; durable revocation and the production directory remain
    D-012 work. Re-acknowledgement still has no duplicate guard (pinned, needs a decision).

## Current snapshot — 2026-12-04 (Session 17 — bearer authentication for the booking-write route)

- **State:** `D-012` **OPEN**. Production auth **unchanged**. No provider credential, no real OTP, no
  Production deploy. Real-provider flag still `false`. `productionAuthReady` still **`false`**.
  HEAD at session start `3a45e9c` (Session 16), worktree clean, matches remote.

- **Classification: authenticated booking-write change** (auth boundary + lifecycle + audit), so the
  security-and-privacy and product-and-session playbooks were applied and turned into explicit
  acceptance checks before any edit: deny-by-default authz per role/tenant/assignment/lifecycle;
  server-side schemas + allowlisted transitions; idempotency safeguards unchanged; audit integrity
  (actor = resolved principal, client-supplied identity fields ignored); bearer-authoritative with
  no cookie fallback; cookie compatibility byte-identical; no token in logs; mocks only; API
  boundary only (no mobile UI).

- **Delivered: `POST /api/v1/bookings/[id]/actions` now authenticates through the shared resolver.**
  - **`booking-commands.ts` (NEW)** — `VALID_STATUSES` + `parseCommandPayload` moved **verbatim**
    from the route into a lib so the boundary is unit-testable (`node --test` cannot import a file
    that imports `next/server`/`cookies()`). The schema rules are unchanged; any client field beyond
    the ones read (including `role`, `actorId`, `principalId`, `vendorId`) is dropped.
  - **`booking-actions.ts` (NEW)** — the pure decision core: non-authenticated outcomes map through
    the shared `accessErrorResponse` table (plus the route's long-standing
    `{ error: 'Authentication required.' }` for no-header/no-cookie, byte-identical); authenticated
    callers run the **unchanged** `executeBookingCommand()` — `authorizeAction()` per command,
    allowlisted transitions and invariants, the audit event, the post-write projection. The core
    performs no authorization of its own and never reads identity from the body. The 200 shape keeps
    `{ booking }` and gains an informational `access: { mechanism, directory? }` block (the console
    reads `booking`/`error` only).
  - **Route (rewritten thin)** — `resolveRequestPrincipal(request)` → `context.params` →
    `request.text()` → core → `NextResponse` with `Cache-Control: no-store` (the route previously
    sent no cache header on any response; the write responses carry booking data, so this matches
    the payments/GET convention). Any `Authorization` header is authoritative: invalid/expired/
    revoked → 401 with the cookie never read; a deployment that cannot verify → 503; verified but
    unmapped/suspended → 403 `UNASSIGNED` **before the body is parsed**.
  - **Everything security-relevant is untouched:** `authorizeAction()`, the transition table,
    invariants (vendor must ack before accepting; ops assignment; field assignment), audit records,
    and the lack of a duplicate-guard on re-acknowledgement (pre-existing semantics — now documented
    by a test, recorded as a known gap, deliberately not changed).

- **Tests (30 new, mocks only — API boundary only, no mobile changes):** cookie compatibility
  (identical 200 shape, identical 401 body, cookie≡bearer outcome for the same human); allowed
  actions by role (vendor ack via bearer with audit actor = resolved principal + fixture label;
  assigned field worker confirm on the `OPERATIONS_ASSIGNED` fixture; a full
  vendor→admin→field lifecycle across both mechanisms with each audit actor matching its resolved
  principal); forbidden by role (client denied vendor-only/admin-only), cross-tenant (vendor B → 403
  `Denied:`), unassigned (unmapped/suspended → 403 `UNASSIGNED`, denied before parsing, no booking
  field); invalid/expired/revoked bearer **with a valid vendor cookie present** → 401 and the store
  byte-unchanged; bearer/cookie mixing (client bearer + vendor cookie → the bearer identity is
  denied, not the cookie's); client-supplied `role`/`actorId` in the body → no elevation, audit
  actor unchanged; malformed payloads (invalid JSON / absent body / unknown command / missing
  assignment / bogus status string → the exact 400s; valid-status-invalid-transition → 422; note
  truncation still 400 chars); duplicate transition → 422 with **no duplicate audit event**; source
  guards (no `console.*`, no demo references, no `authorizeAction` in the core).
- **Regression proof (mutation checks):** a resolver that falls back to the cookie on refusal → the
  expired-token write *succeeds* (proving the 401/store-untouched tests catch it); a resolver that
  returns an elevated principal → vendor B's cross-tenant write *succeeds* with a forged audit actor
  (caught); a parser that drops the status allowlist → a bogus status reaches the lifecycle as 422
  instead of the boundary 400 (caught). ESM exports are frozen, so the mutations are applied at
  their real sites — the resolver's output and the parser's output — and fed through the real core.

- **Live HTTP evidence** (real route, ES256 tokens, mock data): cookie vendor ack → 200
  `mechanism=sandbox_cookie`; bearer vendor ack → 200 with the same actor; vendor B → 403 `Denied:`;
  client → 403; unmapped/suspended → 403 `UNASSIGNED`; expired/bad-sig bearer + valid cookie → 401
  `INVALID_TOKEN`; accept → 200 `VENDOR_ACCEPTED`; duplicate accept → 422; admin assign (cookie) →
  200; body claiming `role: admin` → 403; malformed JSON → 400; unknown command → 400; no
  credential → 401 `Authentication required.`; wrong scheme → 401 `BEARER_REQUIRED`.

- **Verification:** audit 0; typecheck clean; `npm test` → **578 passing (90 core + 231 admin +
  257 mobile)**; build OK.

- **Remaining gaps (honest list):**
  - **Routes still cookie-only:** `POST /api/v1/bookings` (`create`/`preview_safety`),
    `/api/v1/bookings/[id]/payments` (GET+POST), `/api/v1/escalations`, `/api/v1/sandbox/reset`,
    `/api/v1/vendors/[id]/verify`, `/api/v1/session`, `/api/v1/auth/otp`.
  - Re-acknowledgement has no duplicate guard (pre-existing; now pinned by a test and recorded) —
    deduplicating it would be a semantics change needing a decision.
  - Revocation is process-local memory (shared store, per-process); durable revocation remains
    D-012 production work. The directory remains fixture-only.
  - No mobile write UI (deliberate); booking actions from a phone wait on the mobile client gaining
    a write path once the remaining routes accept bearer.

## Current snapshot — 2026-12-04 (Session 16 — the phone fetches its bookings)

- **State:** `D-012` **OPEN**. Production auth **unchanged**. No provider credential, no real OTP, no
  Production deploy. Real-provider flag still `false`. `productionAuthReady` still **`false`**.
  HEAD at session start `4165384` (Session 15), worktree clean, matches remote.

- **Delivered: the authenticated mobile flow now renders the server's answer.** When `/me` assigns a
  principal, `App.tsx` fetches `GET /api/v1/bookings` through the shell (`fetchBookings()`, which
  reads the stored session itself) and renders a small read-only booking list. Demo mode is untouched
  — a separate branch, no shared state (`apiBookings` vs the demo `bookings`).

  - **`api-client.ts`** — `fetchBookings()`/`interpretBookings()`/`bookingsCopy()` follow the exact
    `fetchWhoAmI` discipline: **only** `Authorization: Bearer <accessToken>` + `Accept`, no body, no
    token in a URL, no logging, and the refresh token remains unreachable from the request path.
    Outcomes: `loaded` (server's list, server's order, `fixtureDirectory` label), `unassigned` (403 —
    carries **no** `bookings` field), `unauthorized`, `unavailable`. Strict interpretation: a body
    with no array is `unavailable` (never disguised as an honest empty list), a malformed item is
    **dropped, never defaulted into existence**, and fields not in the closed render shape are not
    copied. An empty array is a real `loaded` answer (the empty state).
  - **`AssignedBookings` (signin-screens.tsx)** — one component, six honest states: loading
    (spinner + announced text), populated (booking cards with id · guests, status pill, venue, date),
    empty ("No assigned events" + least-privilege explanation), unassigned ("Not yet enrolled", no
    data), session ended, and error with retry when retryable. Fixture-served data is labelled
    **"Synthetic data … not real events"** on both the populated and empty states. Reuses the
    existing card/token styles and the sign-out button; **no write controls** — writes stay
    cookie-only web features.
  - **`App.tsx`** — the bookings request is gated on the `/me` answer: an unassigned caller never
    triggers it, a retry re-runs through the shell (no token passes through the UI layer), and
    sign-out/new sign-in resets the state. The provider-mode ternary grows one branch
    (`assigned → AssignedBookings`); there is still no path from the provider surface to the demo
    chooser.
  - **Accessibility (render evidence)** — `.rendercheck/render-bookings.mjs` renders all six states
    with react-native-web and asserts on the real DOM: `role="heading"` title, per-booking
    `aria-label` ("Booking DEMO-BK-101, 120 guests, status REQUESTED"), `aria-label="Sign out"`,
    `aria-label="Try again"` in the error state, polite live region on loading, **no booking rows in
    the unassigned state**, and the synthetic label present wherever fixture data is shown. Contrast
    pairs for the new card/pill styles are pinned in `signin-contrast.test.ts`. Single-column layout
    at 420px with a 360px media query, as the sign-in evidence; native layout/gestures/safe areas
    remain untested (no emulator).

- **Tests (26 new, mocks only):** token hygiene on the bookings request (whole-request
  refresh-token assertion + header set + no body + no query string); role-scoped pass-through
  (client → `[DEMO-BK-101]`, vendor A → `[DEMO-BK-101, DEMO-BK-102]` in server order, vendor B →
  `[]` — the cross-tenant absence is the server's decision, not a client filter); field-for-field
  shape (no extra server fields copied); malformed items dropped; non-array body → `unavailable`;
  403 → `unassigned` with no data; 401-with-bookings-body → `unauthorized`; 503/transport →
  retryable; unparseable 200 → `unavailable`; copy assertions per state; source guards (no fixture
  ids or demo references in the client, no `.refreshToken`, no `console.*`, closed outcome set);
  shell `fetchBookings()` (no API → null, vanished session → unauthorized, stored token only).

- **Live evidence (real client → real route):** client → `loaded ["DEMO-BK-101"] fixture=true`;
  vendor A → both; vendor B → `[]`; unmapped/suspended → `unassigned` (no data); bad signature /
  expired → `unauthorized`; `/me` → `assigned demo_client_1 client`. The client sent
  `SHOULD-NEVER-BE-SENT` as the refresh token in the session object and the whole-request assertion
  proves it never appears in any request.

- **Verification:** `npm audit --audit-level=high` → 0; typecheck clean; `npm test` → **548 passing
  (90 core + 201 admin + 231 mobile)**; `npm run build` compiles; render evidence 6/6 states pass
  their DOM assertions.

- **Remaining gaps (honest list):**
  - **Routes still cookie-only:** `POST /api/v1/bookings`, `/api/v1/bookings/[id]/actions`,
    `/api/v1/bookings/[id]/payments`, `/api/v1/escalations`, `/api/v1/sandbox/reset`,
    `/api/v1/vendors/[id]/verify`, `/api/v1/session`, `/api/v1/auth/otp`.
  - The bookings list is read-only by construction; booking detail screens, lifecycle actions and
    payments on mobile all wait on bearer support for those routes.
  - `/me`/bookings run on session entry; no mid-session re-check or background refresh.
  - The directory remains fixture-only; native rendering/gestures/screen readers remain untested
    (react-native-web DOM evidence only).

## Current snapshot — 2026-12-04 (Session 15 — bearer access to the smallest read-only booking route)

- **State:** `D-012` **OPEN**. Production auth **unchanged**. No provider credential, no real OTP, no
  Production deploy. Real-provider flag still `false`. `productionAuthReady` still **`false`**.
  HEAD at session start `09424a5` (Session 14), worktree clean, matches remote.

- **Delivered: a verified phone can read its bookings.** `GET /api/v1/bookings` — the smallest
  existing read-only route — now accepts `Authorization: Bearer <access token>` through the **shared
  resolver** `resolveRequestPrincipal()`, alongside the unchanged cookie flow. Both mechanisms reach
  the same `Principal`, and everything after resolution (scoped projections, `authorizeAction()` on
  writes) is untouched.

  - **`apps/admin/src/lib/request-access.ts` (NEW)** — the pure, unit-tested decision core (no
    `next/*` imports): **any `Authorization` header makes the request bearer-authoritative — the
    cookie is never consulted**, on failure or otherwise. Outcomes: `authenticated` (principal +
    mechanism + directory label), `unauthenticated` (no header, no cookie), `refused` (401
    `INVALID_TOKEN` / `BEARER_REQUIRED`), `unassigned` (403 `UNASSIGNED` — token verified but
    unknown/unmapped/suspended), `unavailable` (503, same three codes as `/me`). The outcome→HTTP
    table (`accessErrorResponse`) is tested, not re-derived in the route.
  - **`apps/admin/src/lib/request-principal.ts` (rewritten)** — the Next wrapper: extracts the
    header and, only when there is none, the cookie; delegates to the pure core. Previously it
    returned `null` on *every* failure — which forced any caller into exactly the forbidden cookie
    fallthrough. Zero callers existed, so the signature was reshaped freely into the outcome union.
  - **`apps/admin/src/app/api/v1/bookings/route.ts`** — `GET(request)` resolves via the wrapper and
    maps outcomes; the cookie-path 401 body is byte-identical to before; the 200 payload gains an
    informational `access: { mechanism, directory? }` block (the fixture label travels with bearer
    answers, as it does on `/me`). **POST is untouched** (still cookie-only).
  - **Latent defect fixed:** `/api/v1/auth/me` created a fresh `SessionRevocationStore()` per
    request, making revocations unobservable across requests. The store is now one shared
    process-local instance (`revocationStore` in `identity-provider.ts`) used by `/me`, the resolver
    and the booking route.
  - **Resolver semantics matched to `/me`:** an injected verification config participates in the
    provider configured-check (so tests can inject keys), while env-only deployments must stand on
    `CATERCUBE_SUPABASE_JWKS` exactly as `/me` requires.

- **Evidence (unit, mocks only — 31 new tests):** mapped client/vendor/field-worker each see only
  their permitted bookings via `listScopedBookingsForPrincipal`; cookie≡bearer equivalence for the
  same identity; expired/bad-signature/disallowed-algorithm/revoked-session all refused **with a
  valid cookie injected** (the fallthrough proof); wrong scheme and empty bearer → `BEARER_REQUIRED`,
  cookie ignored; unmapped/suspended → `unassigned` with no principal field; vendor B's list contains
  none of vendor A's bookings (positive control: vendor A's list is non-empty); the ES256 full
  env-derived chain (no injected config) authenticates; source guards ban demo references, role
  literals and `console.*` in the new modules.

- **Mutation checks:** invalid-bearer→cookie fallback (4 fail), cookie read despite a header
  (3 fail), unassigned silently enrolled (3 fail), cookie outranking bearer (10 fail), unassigned
  downgraded to a 200 data-shaped response (2 fail) — all caught; tree restored to 31/31.

- **Live HTTP evidence** (local `next start`, ES256 keypair + fixture JWKS, mock data only): client
  bearer → 200 `[DEMO-BK-101]`; vendor A → 200 `[DEMO-BK-101, DEMO-BK-102]`; vendor B → 200 `[]`;
  role-claim elevation → 200 `role=client` `[DEMO-BK-101]`; cookie-only → 200 same client data,
  `mechanism=sandbox_cookie`; vendor-B bearer + client cookie → 200 vendor B's empty list (cookie
  identity ignored); invalid/expired bearer + valid cookie → 401 `INVALID_TOKEN`; unmapped/suspended
  → 403 `UNASSIGNED`; no credential → the pre-existing 401 body; **POST `/api/v1/bookings` with a
  valid bearer → 401** (writes not migrated); on a server without `CATERCUBE_ALLOW_FIXTURE_DIRECTORY`
  the bearer → 503 `DIRECTORY_NOT_CONFIGURED` while the cookie still → 200.

- **Verification:** `npm audit --audit-level=high` → 0; typecheck clean; `npm test` → **522 passing
  (90 core + 201 admin + 231 mobile)**; `npm run build` compiles.

- **Remaining gaps (honest list):**
  - **Routes still cookie-only (bearer refuses nothing there — it is simply not read):**
    `POST /api/v1/bookings` (`create`/`preview_safety`), `POST /api/v1/bookings/[id]/actions`,
    `/api/v1/bookings/[id]/payments` (GET+POST), `/api/v1/escalations`, `/api/v1/sandbox/reset`,
    `/api/v1/vendors/[id]/verify`, `/api/v1/session`, `/api/v1/auth/otp`. Migration order should be
    next-slice work, one route at a time, each with the same fallthrough guards.
  - The mobile client does not call `/api/v1/bookings` yet — `fetchWhoAmI`/`resolvePrincipal` exist,
    and a `fetchBookings` wrapper over the same access-token-only rules is the natural next step.
  - The `/me`/bookings check runs on request/launch only; no mid-session re-check.
  - The directory remains fixture-only (no persistence, no admin enrol path, no production mappings).
  - Native rendering/gestures/screen readers remain untested (react-native-web DOM evidence only).

## Current snapshot — 2026-12-04 (Session 14 — mobile session → authenticated API → server-resolved Principal, fixtures only)

- **State:** `D-012` **OPEN**. Production auth **unchanged**. No provider credential, no real OTP, no
  Production deploy. Real-provider flag still `false`. `productionAuthReady` still **`false`**.
  HEAD at session start `87e19dc`, worktree clean, matches remote.

- **Delivered: the phone can now ask the server who it is — and only the server answers.** A verified
  Supabase session presented to `GET /api/v1/auth/me` resolves to a `Principal` from a server-side
  directory, or stays explicitly unassigned. The app never derives a role locally, never reads one
  from the token, and never falls back to a demo identity.

  - **`apps/admin/src/lib/principal-directory.ts` (NEW)** — a labelled non-production fixture
    directory: seven Supabase-style subjects (`sb-user-client-1` … `sb-user-suspended-1`) map to the
    existing `DEMO_PRINCIPALS` fixtures. A suspended subject maps to a dedicated disabled record, so
    suspension is a state of the mapping, not an unknown user. `validateFixtureDirectory` asserts
    every resolvable id is a real shared identity, vendors point at real vendors, and no two subjects
    alias one principal. `resolveDirectoryForDeployment` serves the directory **only** behind
    `CATERCUBE_ALLOW_FIXTURE_DIRECTORY=true`, refuses a declared production deployment
    (`VERCEL_ENV`/`EXPO_PUBLIC_DEPLOYMENT`) even with the flag, and otherwise matches the console's
    `sandboxAuthRefusalReason()` precedence exactly.
  - **`apps/admin/src/app/api/v1/auth/me/route.ts` (NEW)** — bearer-only `GET`. 503 with
    `IDENTITY_PROVIDER_NOT_CONFIGURED` / `IDENTITY_PROVIDER_INCOMPLETE` / `DIRECTORY_NOT_CONFIGURED`
    when the deployment cannot authenticate; 401 `BEARER_REQUIRED` (no/wrong-scheme header, **a
    session cookie does not count**) or an all-looks-alike `INVALID_TOKEN` (expired, bad signature,
    revoked — the body never says which); 200 `unassigned` (`principal: null`,
    `reason: 'unknown_or_suspended'`) for a verified but unmapped or suspended subject; 200 with the
    server-resolved principal, `mechanism: 'bearer_token'` and the directory label otherwise.
    `Cache-Control: no-store`.
  - **`apps/mobile/src/api-client.ts` (NEW)** — `fetchWhoAmI()` sends **only**
    `Authorization: Bearer <accessToken>` plus `Accept`. The refresh token is not reachable from the
    request path: the header builder reads `session.accessToken` and nothing else, the request has no
    body, and a source guard fails the build if `.refreshToken` is ever referenced or a token lands
    in a URL. Responses are mapped onto a closed outcome set (`assigned` / `unassigned` /
    `unauthorized` / `unavailable`); an unexpected 200 body is `unavailable`, **never** an assignment.
  - **`apps/mobile/src/session-shell.ts` + `App.tsx`** — `resolvePrincipal()` reads the stored session
    itself (a caller cannot substitute a token) and returns `null` when no API is configured — the
    screen then stays on pending-role rather than guessing. `App.tsx` resolves on every entry into
    `signed_in`, including a restored session, so a suspension or role change takes effect on the
    next launch. The pending-role screen now shows the real server outcome (checking / not enrolled /
    session ended / could not check, with retry for retryable failures).
  - **Role-claim rejection is tested at both ends.** A token carrying `role: 'admin'` +
    `user_metadata.role: 'admin'` for a client subject resolves to `role: 'client'` — the directory
    is the only source of roles. Same assertion passes over live HTTP.

- **Pre-existing defect found and fixed: `describeProvider()` could never report "configured".**
  Every production call site (`/api/v1/auth/otp` ×2, `request-principal.ts`, the new `/me`) passes
  only `env`, but the function consulted only its *injected* `config` argument, which defaults to
  `{}`. With a fully valid environment, `buildJwtConfig(env)` succeeded while
  `describeProvider(env)` returned "issuer or signing keys are not supplied" — bearer authentication
  was permanently impossible, for any deployment, ever. Proven against a running `next start` server
  before fixing (every token → 503 `IDENTITY_PROVIDER_NOT_CONFIGURED`). The fix derives the config
  from `env` when none is injected; an injected config still takes precedence. Pinned by a regression
  test that fails on the old behaviour, including the incomplete-env refusal.

- **Gate precedence corrected to match the console.** The directory gate originally refused any
  `NODE_ENV=production` — which `next start` always sets — making the bearer path unverifiable
  outside unit tests. It now follows `sandboxAuthRefusalReason()`: the explicit allow wins, a Vercel
  preview is a sandbox by definition, and **declared** production (`VERCEL_ENV` /
  `EXPO_PUBLIC_DEPLOYMENT`) refuses unconditionally. Four tests pin the precedence.

- **Live HTTP evidence** (local `next start`, ES256 keypair + fixture JWKS, mock data only): mapped
  client → 200 `principal=demo_client_1 role=client`; unmapped subject → 200 `unassigned`; suspended
  → 200 `unassigned`; role-claim elevation attempt → 200 `role=client` (claim ignored); expired → 401
  `INVALID_TOKEN`; bad signature → 401 `INVALID_TOKEN`; no header / cookie-only / `Basic` scheme → 401
  `BEARER_REQUIRED`. `cache-control: no-store` observed on every response.

- **Mutation checks on the new security logic:** disabling the suspended record (4 tests fail), enrolling
  unknown subjects as a default client (1 fails), removing the production gate (1 fails), leaking the
  401 failure reason (1 fails) — all caught; tree restored to 54/54 before continuing.

- **Verification:** `npm audit --audit-level=high` → 0 vulnerabilities; typecheck clean (admin +
  mobile); `npm test` → **491 passing (90 core + 170 admin + 231 mobile)**; `npm run build` compiles
  with `/api/v1/auth/me` present as a dynamic route.

- **Remaining gaps (honest list):**
  - The directory is fixture-only and gated. There is no production directory, no admin UI to manage
    mappings, and no persistence — deploying real mappings is D-012 work.
  - **Booking routes still authenticate by cookie only.** `resolveRequestPrincipal()` (bearer+cookie)
    exists but has **zero callers**; a mobile client cannot yet read bookings with its access token.
    This is the next natural slice.
  - The mobile `/me` call happens on session entry only; there is no background re-check while the
    app stays open (suspension mid-session is enforced on next launch, not live).
  - If the access token expires while the app is open, the resolve fails `unauthorized`; automatic
    refresh-then-retry exists for the provider surface but is not wired to the `/me` path.
  - Native rendering/gestures/screen readers remain untested (react-native-web DOM evidence only);
    `SecureSessionManager.load()` is exercised against an in-memory store in tests.

## Current snapshot — 2026-12-04 (Session 13 — sign-in flow wired into the mobile app, mocks only)

- **State:** `D-012` **OPEN**. Production auth **unchanged**. No provider credential, no real OTP, no
  Production deploy. Real-provider flag still `false`. `productionAuthReady` still **`false`**.
  HEAD at session start `abe5e45`, worktree clean, matches remote.

- **Delivered: the Supabase adapter and SecureStore manager are now wired into `App.tsx`** with the
  two authentication surfaces kept strictly apart.

  - **`signin-flow.ts`** — the whole state machine, pure and renderer-free: phone normalisation
    (mirrors the server's strict Indian-mobile rule), OTP field sanitising, `reduceSignIn()`,
    derived button state, error copy, and the restore→screen mapping. Because there is no RN test
    renderer here, putting the logic in a pure module is what makes it testable at all.
  - **`sandbox-gate.ts`** — the native equivalent of the console's `sandboxAuthRefusalReason()`.
    Deny by default; a `production` build refuses demo identities **even with a stale flag**.
  - **`session-shell.ts`** — binds the reducer to the real `SecureSessionManager` and provider:
    send, verify, persist, restore, refresh, sign-out. Returns the verified subject so the UI never
    invents one.
  - **`signin-runtime.ts`** — the single place the app reads its auth environment, and the only place
    the mode is decided.
  - **`signin-screens.tsx`** — phone entry, code entry with resend, loading/busy, inline errors,
    restore, session-ended notices, unavailable, and signed-in-pending-role. Presentational only.
  - **`App.tsx`** — renders one surface: provider mode (`enabled`), demo chooser (`demo_only`), or
    `AuthUnavailable`. These are **separate branches of one ternary, not a fallback chain**, so a
    provider failure cannot decay into a synthetic identity.

- **The separation, as implemented:**
  - **Provider mode wins.** A configured provider outranks the demo flag; a leftover preview flag
    cannot demote a real deployment back to fixtures. Tested.
  - **Demo identities need the sandbox gate** (`EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED === 'true'` or a
    development build), and are refused outright for `EXPO_PUBLIC_DEPLOYMENT=production`.
  - **Neither available → `AuthUnavailable`**, a dead end that says so. It does not offer an account.
  - **A signed-in provider session shows `SignedInPendingRole`, not the chooser.** This is the honest
    state: the session is real, but `Principal` (role, tenant, scope) is resolved server-side from a
    directory the mobile app is not yet connected to. Inventing a role from the token would break the
    rule that roles never come from the client.

- **Bug found and fixed in existing code:** `SecureSessionManager`'s doc comment promised an injected
  clock for determinism, but no such option existed — it called `Date.now()` directly, so tests could
  not steer expiry. Added `now?: () => number` (defaulting to `Date.now`) and wired the runtime and
  the shell to share one clock.

- **Accessibility defect found and fixed:** the disabled primary button drew ivory text on the light
  grey fill at **1.25:1** — effectively invisible. The label now switches to dark text when disabled
  (**12.9:1**). A permanent contrast test (15 assertions) pins every sign-in text pair and *proves the
  old pair fails*, so the regression cannot return quietly.

- **Responsive review:** no numeric widths or `maxWidth` anywhere in the sign-in surfaces (guarded by
  a test), the phone field's input is the only flexible child so the row cannot overflow, and the
  country prefix is text rather than a control that cannot do anything.

- **Render evidence (real, though not native):** 14 states rendered from the actual components with
  `react-native-web` + `react-dom/server` — `.rendercheck/render-signin.mjs`, output
  `.rendercheck/out/` (gitignored). Verified in the emitted DOM: `role="alert"` on errors,
  `aria-label` on every control, `role="progressbar"` while busy, and `aria-disabled="true" +
  disabled + tabindex="-1"` on the disabled send button versus `tabindex="0"` when valid.
  **This proves structure, semantics and state differences only** — no browser, emulator or device
  exists here, so native layout, gestures, safe areas and dynamic type remain **untested**.

- **Tests: 108 new (mock-only), total 299 → 407** (core 90, admin 115, mobile 175 → 202). Six injected
  regressions each proven caught, then reverted: provider failure falling through to the chooser;
  a hardcoded subject; sign-out that forgets to revoke; an unlabelled input; the demo flag
  outranking the provider; and removing the production refusal from the gate.

- **Unchanged and verified by empty diff:** `packages/core/src/authz.ts`,
  `apps/admin/src/lib/session-cookie.ts`, `apps/admin/src/lib/auth-strategy.ts`.

- **Still not real:** no Supabase project contacted, no OTP sent, demo mode remains the default in
  development, and the app is still not connected to the server API — so no `Principal` is ever
  resolved from a real token. `D-012` stays **OPEN**.

## Current snapshot — 2026-12-04 (Session 12 — real Supabase Auth adapter for mobile, flag off)

- **State:** `D-012` **OPEN**. Production auth **unchanged**. No provider credential, no real OTP, no
  Production change. The real-provider flag is **off**. Payments sandbox-only. HEAD at session start
  `23c9a3e`, worktree clean, matches remote.

- **Delivered: a real Supabase Auth adapter for the mobile app**, with **no custom auth logic of any kind**.

  - **`apps/mobile/src/supabase-session-provider.ts`** — `SupabaseSessionProvider` implements both the
    `SessionProvider` port from Session 11 and an `OtpSignInProvider` port. It is a translation layer and
    nothing else:
    - `requestOtp(phone)` → `auth.signInWithOtp({ phone })`. **No code is generated, stored, hashed or
      compared** — Supabase issues and delivers it.
    - `verifyOtp(phone, token)` → `auth.verifyOtp({ phone, token, type: 'sms' })`. The provider decides.
    - `refresh()` → `auth.refreshSession()`. **Rotation, single-use refresh tokens and the 10-second reuse
      interval are entirely Supabase's.** The method deliberately *ignores* the token we hold, so the app
      cannot substitute an app-owned token into a refresh path (guarded by a test).
    - `signOut()` → `auth.signOut()`, `getSubject()` → `auth.getUser()`.
    - **Dependencies are injected as a narrow structural interface** (`SupabaseAuthLike`), so the adapter
      and every test run without network access, without an SDK instance and without a credential.
    - **Partial sessions are refused** (`toSession()` requires both tokens *and* a subject), so a
      half-formed response can never become an unrefreshable persisted credential.
  - **`apps/mobile/src/supabase-client-factory.ts`** — the only module that imports
    `@supabase/supabase-js` (pinned `^2.120.0`, verified against the published tarball surface:
    `signInWithOtp`, `verifyOtp`, `refreshSession`, `setSession`, `signOut`, `getUser`). It sets
    **`persistSession: false`**, `autoRefreshToken: false` and `detectSessionInUrl: false`: the SDK's
    default React Native storage is **unencrypted**, so its own copy of the session would live outside the
    keychain. `SecureSessionManager` remains the single owner of credentials.
  - **Fail-closed factory:** `createSupabaseSessionProvider()` returns `null` unless **all** of
    `EXPO_PUBLIC_SUPABASE_AUTH_ENABLED === 'true'`, a valid `resolveProviderConfig()` result (https URL +
    key) and a client factory are present; any throw inside the factory also returns `null`. With no
    provider the app shows sign-in — never a demo identity.
  - **Error mapping never leaks provider text:** 429 → `rate_limited`, absent status / fetch failure →
    `network_error`, other 4xx → `invalid_phone` (send) or `invalid_code` (verify), "expired" →
    `expired_code`, 5xx → `provider_rejected`, rejected refresh → `revoked`. The provider's message (which
    contains the phone number) is never surfaced to the UI.

- **Tests: 47 new (mocked provider responses only), mobile suite 47 → 94, total 252 → 299.** Six areas as
  required: OTP request, OTP verification, restore + refresh through `SecureSessionManager`, logout
  (revoke-then-clear, and clear-but-unrevoked on provider failure), provider errors, and missing
  configuration / SecureStore failures. Plus source guards asserting the adapter contains no code
  generation, no token minting, no custom rotation and no logging, and that the SDK is imported only in the
  factory.

- **Cold-start defect found and fixed while testing (the important find of the session).** With
  `persistSession: false` the SDK is empty on every launch, so `refreshSession()` was being called with no
  session installed and `signOut()` could not revoke the token actually held. In production that would
  have **silently signed users out on every cold start** and reported it as `revoked` — a lie about a
  possibly-good credential. The adapter now seeds the SDK from SecureStore (`setSession`) before refreshing
  or revoking, and reports `provider_rejected` (not `revoked`) when seeding fails. This required widening
  the `SessionProvider` port to pass the stored pair rather than a bare token; `secure-session.ts` and its
  fake provider were updated, and the 28 Session 11 tests still pass unchanged in behaviour.

- **Five injected regressions, each proven caught, then reverted** (suite back to 47/47): a `pendingCodes`
  map in the adapter; `persistSession: true`; a `console.log` of the client; passing our stored token into
  an SDK call instead of letting the SDK own it; and removing the seed-before-refresh call (the cold-start
  bug above).

- **Unchanged and verified by empty diff:** `packages/core/src/authz.ts`,
  `apps/admin/src/lib/session-cookie.ts` — bearer verification, server-side `Principal` mapping,
  `authorizeAction()` and the hardened web `HttpOnly`-cookie flow are untouched.

- **Still not real:** no Supabase project is contacted, no client is constructed outside the gated factory,
  no OTP has ever been sent from this app, and the flag stays `false` in this repository. `D-012` remains
  **OPEN** (it closes only on the owner's explicit confirmation after a real, tested flow and sandbox auth
  disabled for Production). Oversized SecureStore sessions are still refused — **no new encryption scheme**
  was added, per the standing constraint.

## Current snapshot — 2026-12-04 (Session 11 — mobile secure-session foundation)

- **State:** `D-012` **OPEN**. Production auth **unchanged**. No provider credential, no real OTP, no
  Production change. Payments sandbox-only. HEAD at session start `aad5865`, worktree clean, matches remote.

- **Delivered: `apps/mobile/src/secure-session.ts`** — the mobile secure-session foundation for the
  Supabase path. It persists provider-issued sessions and manages restore/refresh/logout. It does **not**
  issue OTPs or mint/rotate tokens: that is the provider's job, and the previous OTP-duplication mistake
  is not repeated here.

  - **Storage:** `SecureKeyValueStore` port + `createSecureStoreAdapter()` wrapping `expo-secure-store`
    (`WHEN_UNLOCKED`, namespaced `keychainService`). `expo-secure-store@~58.0.3` installed from the
    SDK 58 bundled manifest.
  - **The 2,048-byte trap handled by failing closed:** a session larger than the keychain budget is
    **refused** (`SessionStorageError: too_large`), never truncated and never moved to a plain store.
  - **Lifecycle:** `restore()` (active / refresh within skew / expired), `refresh()` (provider rotates,
    we persist its pair), `signOut()` (**revoke then clear**), `switchAccount()` (subject must match).
  - **Every failure clears credentials:** rejected, revoked, network error, empty provider response,
    unstorable rotated session, corrupt entry, missing refresh token.
  - **`resolveProviderConfig()` fails closed:** missing values or a non-https URL ⇒ `null` ⇒ no session.
    No path reaches the demo identities.

- **Tests: 28 new mobile tests, mocks only** (in-memory keychain + deterministic fake provider). No
  native module is imported by the tests and no network call is made.

- **Guards proven by injection, then reverted:**
  | Injected regression | Result |
  | --- | --- |
  | Import AsyncStorage (downgrade storage) | guard failed |
  | `console.log` the session | guard failed |
  | Fall back to `DEMO_PRINCIPALS` when config is missing | 2 tests failed |

- **Two guard bugs found in my own tests, worth recording:**
  1. A `//`-based comment stripper mangled the `https://` inside a URL regex literal and produced
     phantom matches — replaced with line-based filtering plus a **positive control** assertion so a
     guard that reads nothing cannot pass.
  2. `/sessionStorage/i` matched my own `SessionStorageError` class name. Patterns are now
     word-bounded and case-sensitive.
  Both were cases of a guard passing/failing for the wrong reason; neither was a product defect.

- **`docs/PROVIDER_SETUP_SHEET.md`** — no-secrets setup sheet derived from the code: the exact variable
  names each component reads (verified by grepping), where each belongs, the Send SMS Hook requirements,
  DLT steps, and the ordering that avoids a half-live state. Names and instructions only.

- **Preserved:** `authorizeAction()` and the web `HttpOnly` cookie policy untouched (no diff).

- **Checks:** `npm audit` **0**; `npm run typecheck` **0**; `npm test` **252/252** (core 90, admin 115,
  mobile **47**); `npm run build` **OK**.

- **Still not built (deliberate):** a real Supabase client in the app; an overflow ciphertext store;
  any run of refresh rotation against the real provider.

## Current snapshot — 2026-12-04 (Session 10 — reconciled to the preferred D-012 path)

- **State:** `D-012` **OPEN**. Production auth **unchanged**. No provider credential, no real OTP, no
  Production change. Payments sandbox-only.

- **The correction.** Session 9 built a **parallel OTP implementation**: it minted codes with
  `randomInt`, stored them in a `Map`, compared them itself, and used a **5-minute TTL / 5 attempts** —
  while Supabase issues codes with a **60 s resend window and 1 h expiry** and verifies them itself. Two
  sources of truth, and ours was the weaker one. All of that is now **removed**.

- **Audit outcome (`docs/AUTH_PROVIDER_ASSESSMENT.md` §6c):**

  | Kept — provider-neutral plumbing | Removed — duplicated the provider |
  | --- | --- |
  | `verifyJwt` (ES256/HS256, `alg` allowlist, `iss`/`aud`/`exp`/`nbf`) | custom OTP **generation** |
  | `buildJwtConfig` (JWKS, EC P-256 only) | `pendingCodes` store + code **comparison** |
  | `resolvePrincipal` + directory | `OTP_TTL_MS` / `MAX_VERIFY_ATTEMPTS` policy |
  | `SessionRevocationStore` | the **mock provider** as a selectable mode |
  | `normalizeIndianPhone` | the custom verify endpoint's own code check |
  | `OtpSendLimiter` (spend guard, not OTP logic) | |
  | `SmsSender` port + mock/refusing MSG91 | |

- **`mock` is no longer a product mode.** `CATERCUBE_IDENTITY_PROVIDER=mock` is refused in every
  environment, including with `CATERCUBE_ALLOW_MOCK_AUTH=true`. Test doubles live only in tests.

- **New seam: `ProviderOtpClient`.** The route now **delegates**: send → provider issues, hook delivers
  via MSG91; verify → provider returns a session. We never see, mint or store a code. The live Supabase
  body is **deliberately not written** and `createProviderOtpClient()` returns `null` even when the URL
  and publishable key are present — so the endpoints answer **503** rather than pretending to work.

- **Preserved:** `authorizeAction()` untouched, and the `HttpOnly` cookie policy untouched. Live proof:
  cookie still returns `Secure; HttpOnly; SameSite=lax; Max-Age=28800`, and both OTP paths answer
  **503** with no provider configured.

- **New regression guard:** a test reads the route source (comments stripped) and fails if
  `randomInt`/`pendingCodes`/`OTP_TTL_MS`/code-comparison reappear. Proven by re-injecting the Session 9
  pattern — 1 test failed, then reverted green.

- **Checks:** `npm audit` **0**; `npm run typecheck` **0**; `npm test` **215/215** (core 90, admin **106**,
  mobile 19); `npm run build` **OK** with `/api/v1/auth/otp` compiled.

## Current snapshot — 2026-12-04 (Session 9 — D-012 integration built behind config, mocks only)

- **Owner direction:** board rejection superseded; resume Supabase + MSG91/Gupshup. Proceed **development
  /Preview only**. Do not reopen provider selection unless a **verified** blocker appears.
- **State:** `D-012` **remains OPEN**. Production auth **unchanged**. No provider account, no credential,
  no real OTP sent, no secrets in chat or Git. Payments still sandbox-only.
- **Branch repair:** the checkout again arrived at stale base `9a028f9` with 26 files missing vs remote.
  Verified the local delta was pre-Session-6 content already superseded upstream, discarded it, and
  synced to `892b015`. Baseline re-confirmed at 168/168 before any change.

- **What was built (all behind configuration, deny-by-default):**
  - **`apps/admin/src/lib/identity-provider.ts`** — the provider port. Real, tested, no account needed:
    JWT verification (**ES256/HS256**: signature, `alg` allowlist rejecting `alg:none`, `iss`, `aud`,
    `exp`, `nbf`), **token→`Principal` mapping from a server-controlled directory**, a bounded
    **session revocation store**, **OTP send throttling** with a **fail-closed daily spend ceiling**,
    strict Indian-number normalisation, a deterministic **mock** SMS sender, and a **`Msg91SmsSender`
    that refuses by design** until real prerequisites exist.
  - **`apps/admin/src/lib/request-principal.ts`** — resolves a request to the **same `Principal`** from
    either the `HttpOnly` cookie **or** a bearer token. A failing bearer token does **not** fall through
    to the cookie.
  - **`apps/admin/src/app/api/v1/auth/otp/route.ts`** — OTP request/verify endpoints. Refuses when no
    provider is configured; never echoes a code; same generic response regardless of account existence
    (no enumeration); 429 with `Retry-After`; burns a code after 5 wrong attempts.
  - `.env.example` documents **names only** (issuer, audience, public JWKS, DLT template id). No key
    material anywhere.

- **Preserved deliberately:**
  - **`authorizeAction` was not touched.** A test proves a provider-derived principal and a sandbox
    principal produce **identical** `allowed` *and* `reason` for every action across all fixture
    bookings, plus cross-tenant denial.
  - **HttpOnly cookie policy unchanged** (`session-cookie.ts`); the 5 existing guards still pass.

- **Security decisions with real evidence:**
  - `alg:none` and non-allowlisted algorithms are rejected (classic JWT bypass).
  - A token with **no `exp`** is rejected — a session credential must always expire.
  - Role claims in a token are **ignored**; role comes from the directory only. A disabled account is
    denied even with a valid signature.
  - Revoked `session_id` is rejected immediately, closing the window where a signed-out JWT still works.
  - **Live HTTP proof** (real `next start`): no provider → **503** and no sandbox fallback; mock on a
    `NODE_ENV=production` start → **503** (mock correctly refuses); with `CATERCUBE_ALLOW_MOCK_AUTH=true`
    → **200** `{"ok":true,"channel":"mock","expiresInSeconds":300}` with **no code in the body**;
    retry → **429 `Retry-After: 60`**; invalid number → **400**; wrong code → **401**.

- **Bug found and fixed during this session:** `SessionRevocationStore.revoke()` swept entries using the
  **new token's** expiry, which deleted still-valid revocations that expired sooner — silently
  un-revoking sessions. Now sweeps against *now*; covered by a test.

- **Honest limitation recorded, not hidden:** the OTP limiter and pending codes are **process-local
  memory**. That is fine for development/Preview and would be wrong for production (resets on restart,
  not shared across instances). Durable storage is a Phase 2/3 requirement.

- **Checks:** `npm audit` **0**; `npm run typecheck` **0**; `npm test` **211/211** (core 90, admin **102**,
  mobile 19); `npm run build` **OK** with `/api/v1/auth/otp` compiled.

## Current snapshot — 2026-12-04 (Session 8 — Supabase + MSG91 candidate validation)

- **Phase:** Gate 0 — D-012 candidate validation. **`D-012` remains OPEN.** Nothing selected or approved,
  no account, no credential, no OTP sent, no Production auth change. Payments stay sandbox-only.
- **Branch:** `arena/93c462e8-catercube`, branched from `d48fcaf`.

- **Task:** validate **Supabase Auth + MSG91/Gupshup** as the *preferred candidate* — not to select it.

- **Evidence read (2026-12-04), all recorded with page dates in `docs/AUTH_PROVIDER_ASSESSMENT.md`:**
  Supabase phone-login / Send SMS Hook / auth-hooks / rate-limits / sessions / SSR-client / pricing /
  regions docs; **`@supabase/ssr@0.12.7` published tarball source**; MSG91 OTP pricing + template docs;
  DLT/TRAI third-party guides; Gupshup pricing analyses.

- **Three material corrections to the Session 7 draft (this is why validation mattered):**
  1. **MSG91/Gupshup are NOT native Supabase SMS providers.** Built-in supports Twilio, MessageBird,
     Vonage, TextLocal only. MSG91 requires the **Send SMS Hook** we deploy — though Supabase's own docs
     **name MSG91 as the India example**, so the path is supported. Extra work, extra failure mode.
  2. **`@supabase/ssr` defaults to `httpOnly: false` and `maxAge: 400 days`** (verified by downloading
     the tarball, not from a blog). Adopting defaults would be a **regression** from the current cookie.
  3. **Firebase Auth DOES allow a data location** at project creation (e.g. `asia-south1`), permanently.
     The earlier "no region choice" claim was wrong and has been corrected in place.
- **Also found:** phone OTP needs **no webview/redirect/PKCE** (`signInWithOtp` → `verifyOtp`), so the
  RFC 8252 PKCE requirements shrink to "only if we later add a browser provider". Supabase refresh
  tokens are **single-use with reuse detection and a 10 s grace window** — the RFC 9700 behaviour we
  would otherwise build. Session limits (time-box/inactivity/single) are **Pro+ only**. Revocation is
  **not instant**: a JWT lives until expiry (default 1 h) → keep access tokens 10–15 min and use the
  `session_id` claim for urgent revocation.
- **India specifics:** Mumbai `ap-south-1` selectable but **permanent**; region ≠ compliance; logs
  reported in the EU → DPA review needed. DLT PE ₹5,900 incl. GST, header + per-template approval where
  the message text must match **exactly** — including Supabase's OTP wording. **Category -T vs -S still
  unresolved.** Working cost ≈**₹0.20–0.30 per delivered OTP**.
- **Recommendation (provisional, 5 attached conditions):** Supabase Auth (Mumbai) + **MSG91 over the Send
  SMS Hook**; runner-up Firebase only if integration speed outranks a 20–30× per-OTP cost and a
  Google-branded sender. Conditions: DLT template approved **and one test OTP delivered**; DPAs
  acceptable for DPDP; `HttpOnly` kept from day one; fail-closed spend ceiling; server-controlled roles.

- **Code changes (small, deliberate, test-first):**
  - Extracted the session cookie policy into **`apps/admin/src/lib/session-cookie.ts`** — a pure module
    with `httpOnly: true`, `SameSite=lax`, request-derived `Secure`, and a hard 8h ceiling. The route
    now calls it instead of duplicating inline options, so the invariant is testable and has one owner.
  - **5 new admin tests** pin the cookie policy: HttpOnly always, **≤12h (a 400-day session is
    impossible)**, Secure follows the request protocol, sign-out clears with the same flags, and the
    options shape is **allowlisted** so no provider token field can be added unnoticed.
  - **Guards proven to fail:** injecting the exact `@supabase/ssr` defaults (`httpOnly: false`,
    `maxAge: 400 days`) failed **2** tests. Reverted green.
- **Live HTTP proof** (real server, not just unit tests): sign-in returns
  `HttpOnly; SameSite=lax; Max-Age=28800`, adds `Secure` when `x-forwarded-proto: https`, sign-out
  clears with `Max-Age=0` and the same flags; and a **production-looking** server returns **403
  `SANDBOX_AUTH_DISABLED`** with **no principals exposed**. (First attempt silently hit a stale server
  holding :3000 — caught, killed, re-run.)
- **Checks:** `npm audit` **0**; `npm run typecheck` **0**; `npm test` **166/166** (core 90, admin **59**,
  mobile 19); `npm run build` **OK**.

## Current snapshot — 2026-12-04 (Session 7 — D-012 production-auth assessment)

- **Phase:** Gate 0 — auth provider assessment. **`D-012` remains OPEN.** Nothing selected, activated,
  or deployed. Payments stay sandbox-only.
- **Branch:** `arena/93c462e8-catercube`. **State note:** the sandbox again presented a fresh clone at
  base `9a028f9` (1 commit) with all prior work as uncommitted changes. Remote head was `c458ab1`; the
  worktree content was verified identical to the remote, so HEAD was reshaped onto the real history
  (`git reset --mixed origin/...`) with **zero files changed** afterwards. No work was lost or rewritten.

- **Skills applied:** security-and-privacy, product-and-session-workflow, architecture, testing.

- **Sandbox auth boundary mapped** (read, not assumed):
  - Web: HMAC-SHA256 signed cookie, **timing-safe** compare, 8h TTL, `HttpOnly` + `SameSite=Lax` +
    `Secure` from forwarded proto; sign-out clears via `maxAge: 0`.
  - Boundary: `sandboxAuthRefusalReason()` refuses production-looking deployments **and** `GET
    /api/v1/session` invalidates already-issued cookies when it refuses.
  - Secret: committed fallback **throws** on `NODE_ENV=production` or any `VERCEL_ENV`.
  - Mobile: **no auth at all** — no `expo-secure-store`, no `fetch`, no token storage.
  - **Authorization is already provider-agnostic**: `authorizeAction` is deny-by-default by role *and*
    object scope, and `Principal` is resolved server-side. This is the sound part; the decision is about
    proving a credential, not rewriting authz.

- **Assessment delivered — `docs/AUTH_PROVIDER_ASSESSMENT.md`.** Compared four options against both
  surfaces and the named criteria (availability/terms/cost, OTP abuse controls, short-lived access +
  refresh, native secure storage, web `HttpOnly`, revocation/logout, server-side role/tenant authz):
  - **Firebase**: strong abuse controls (reCAPTCHA, SMS region policy, 900/min per project, 50/min per
    IP), but India SMS is **$0.07 (≈₹6)** and sends from **Google's sender** with **no DLT handling**.
  - **Supabase + BYO Indian SMS**: 50k MAU free / 100k on $25 Pro, **no per-message fee for phone
    sign-in**, and lets us use **our own DLT-registered header** (≈₹0.16–0.25/OTP).
  - **India CPaaS direct**: cheapest, highest build risk (own rotation/reuse/revocation).
  - **Clerk/Auth0**: US-retail SMS + per-MAU (≈$1,025/mo at 100k) — poor fit.
  - **Dominant India constraint:** TRAI **DLT** registration (PE ~₹5,900 + header + templates,
    days-to-weeks) is required for credible domestic OTP.
  - **Source conflicts recorded, not smoothed:** OTP header category (-T vs -S), DLT fee one-time vs
    annual, and Firebase-in-India feasibility.
- **Recommendation (provisional, owner must approve):** shortlist **Supabase Auth + MSG91/Gupshup**;
  runner-up Firebase if integration speed outranks cost/branding. **Rejected building option C first.**

- **Target design recorded:** web keeps `HttpOnly` cookies + server-side revocation; native uses
  **code+PKCE (S256)**, **external user agent**, **no client secret in binary** (RFC 8252), **refresh
  rotation with reuse detection** (RFC 9700), single-flight refresh, server-side revocation on logout.
  Access 10–15 min, refresh 30 days rotating, 90-day absolute cap. **Secure storage trap documented:**
  `expo-secure-store` rejects >~2,048 bytes → AES-256 key in SecureStore + ciphertext in AsyncStorage,
  and **iOS Keychain survives reinstall** (uninstall ≠ logout).

- **Tests added only where coverage was missing (D-012 was already well covered):**
  - 3 admin tests pinning **closure criteria** — `productionAuthReady` cannot be flipped, native strategy
    stays `target_not_implemented`, and a preview is explicitly **not** proof of production readiness.
  - 2 core tests asserting **no automatic review-timeout refund** exists and **no review-deadline
    constant** is encoded while the SLA is undecided.
- **Guards proven to fail:** flipping `productionAuthReady` to `true` failed **4** tests; adding an
  unapproved `REVIEW_SLA_HOURS` constant failed the new guard. Both reverted green.

- **Checks:** `npm audit` **0 vulnerabilities**; `npm run typecheck` **0 errors**; `npm test`
  **163/163** (core **90**, admin **54**, mobile 19); `npm run build` **OK**.

- **Payment constraints re-verified, not just asserted:** grep confirms **no** auto-refund, **no**
  review-timeout timer, **no** `REVIEW_SLA`/`reviewDeadline` constant. Capture/review/refund remain
  sandbox-only and now have a guard test.

- **Still open and now visible in the handoff:** `D-012` (provider approval + implementation + sandbox
  auth removal + owner confirmation), review SLA, authorize-vs-capture, refund amount/timing, capacity
  (`D-005`), CA/legal on collecting before capacity is known, provider selection (`D-007`).

## Current snapshot — 2026-12-04 (Session 6c — checkout precedes capacity review)

- **Phase:** Gate 0 policy lock + sandbox accuracy review. **Payments remain sandbox-only.**
- **Branch:** `arena/93c462e8-catercube`, start HEAD `c6965a7` (clean, in sync).

- **Skills applied:** `product-and-session-workflow`, `security-and-privacy`.

- **Owner/board change recorded as `D-021`**, amending `D-020`: **checkout is initiated BEFORE caterer
  and field-team capacity review**; after payment the order is **`PENDING REVIEW`, not confirmed**; if
  capacity is unavailable or CaterCube cannot fulfil, the **customer is refunded**. A successful
  checkout must never read as a confirmed booking. Product intent pending CA/legal review.

- **Sandbox accuracy review (asked for explicitly) — what already held:**
  bookings start `REQUESTED`; payment success never advanced the *booking* state machine; vendor
  acceptance still required safety acknowledgement; a failed refund never read as refunded; there was
  **no settlement/payout model** (correct — see below).

- **What was wrong, and fixed:**
  - A captured deposit landed in `DEPOSIT_RECORDED_SANDBOX`, which reads like "paid, therefore sorted".
    Added **`DEPOSIT_HELD_PENDING_REVIEW_SANDBOX`**; a `payment.captured` event now produces it.
  - **Refund was unreachable on the failed-review path** — it required a *recorded* deposit, but a
    failed review happens while *pending*. Found by review, not by a failing test. Now accepts both
    post-capture states.
  - A failed refund returned to the old "recorded" state; now returns to pending review.
  - The admin UI printed the **raw enum**. It now renders `describePaymentStatus` copy plus an explicit
    "Not a confirmed booking — do not treat as guaranteed" line.
  - Added `isBookingConfirmedForCustomer` (requires committed lifecycle status **AND** non-pending
    payment) and `describeOrderConfirmation`, so "paid ≠ confirmed" is one testable rule rather than
    three screens' worth of copy.

- **Deliberately NOT added:** a settlement/payout state machine. The collection side is modelled;
  settlement is not, because merchant-of-record is unresolved (`D-020` A3). `internalVendorNetPayoutPaise`
  remains an internal illustrative value, redacted from customer views — not a payout instruction.

- **Provider research expanded** with the comparison the owner asked for —
  platform collection, pending/authorized vs captured funds, refunds, caterer onboarding, payout timing.
  Key finding: **Razorpay auto-refunds uncaptured authorizations after 3 days**, and Cashfree's 45-day
  deferral applies to **caterer settlement**, not to holding the customer's charge. Also noted Razorpay
  Route's post-2025 RBI eligibility gates and Cashfree Easy Split's ≤5-vendor-per-transaction limit.
  **No provider chosen; nothing contacted.**

- **Tests added only where the review showed a gap:** 9 core tests (paid-never-confirmed across every
  lifecycle status, refundability while pending, honest copy, rejection/refund states) + 5 store tests
  driving the real checkout → pending review → refund flow end-to-end, + 1 exactly-one-deposit-intent
  test.

- **Checks:** `npm audit` **0 vulnerabilities**; `npm run typecheck` **0 errors**; `npm test`
  **158/158** (core **88**, admin **51**, mobile 19); `npm run build` **OK**.
  **Guard proven:** removing the pending-review exclusion from `isBookingConfirmedForCustomer` fails the
  suite (1 failure), then restored green. An earlier injection attempt was caught by **TypeScript**
  before tests ran (TS2367) — noted because a non-running suite must never be mistaken for a pass.

- **Live HTTP proof** (real `next start`, since stopped): deposit → captured ⇒
  `paymentStatus: DEPOSIT_HELD_PENDING_REVIEW_SANDBOX` with `bookingStatus: REQUESTED` (payment did not
  confirm the order); client refund → **403**; admin refund on a pending-review order → **200** with a
  REFUND intent; `refund.processed` → `REFUNDED_SANDBOX`; every response carried `simulation: true` and
  the "no money moved" notice.

- **Still open / blocking:** review SLA (max time in `PENDING REVIEW` before refund), authorize-vs-capture
  strategy, refund amount/timing/exceptions, capacity model (`D-005`), CA/legal review of collecting
  before capacity is known. **No availability or confirmation is implied anywhere.**

## Current snapshot — 2026-12-04 (Session 6b — owner/board product direction recorded)

- **Phase:** Gate 0 policy/market lock — recording confirmed direction, not building features.
- **Branch:** `arena/93c462e8-catercube`. **State note:** the sandbox presented this session as a fresh
  clone at base `9a028f9` with all prior session work present as **uncommitted** changes (the branch had
  1 commit; `main` = `7fcb98d`). All 142 prior tests were re-verified green from that state before any
  edit. Payments remain **sandbox-only**.

- **Skills applied (standing policy, read before editing):** `product-and-session-workflow`,
  `security-and-privacy`.

- **Recorded owner/board direction as `D-020`** — separating confirmed intent from unvalidated facts:
  - **Confirmed:** nationwide India launch intent, **English first**, **public access**; **Swiggy as
    broad UX inspiration only** (no integration/copying/brand imitation); **intended caterer↔customer
    contract with a single CaterCube-collected checkout and later caterer settlement**; **at least 48
    hours' advance booking**; **refund if CaterCube fails to deliver a confirmed booking**;
    **customer-facing, auditable charge breakdown**.
  - **Not validated (explicitly flagged):** seller status / merchant of record / GST /
    e-commerce-operator TCS/TDS / invoicing / refund liability (**CA + legal**); refund **amount,
    timing, partial-vs-full and exceptions**; charge-breakdown **contents and rates**; whether 48 hours
    is operationally achievable nationwide.
  - **Unresolved:** **capacity limits and a detailed coverage matrix** (`D-005`).

- **Code change justified by confirmed intent (A4):** the 48-hour rule previously existed only as
  whatever `leadTimeHours` a caterer fixture carried — a caterer configured for 6 hours would have
  contradicted published policy. Now `MIN_ADVANCE_BOOKING_HOURS = 48` in
  `packages/core/src/booking-request.ts`, with the effective requirement `max(48, vendor.leadTimeHours)`.
  - New test proves a **12-hours-out request is refused even for a 6-hour caterer**, that 49 hours
    passes, and that a stricter 72-hour caterer still wins.
  - **Guard proven to fail**: replacing `Math.max(...)` with the vendor value alone fails the new test
    (1 failure), then restored green.

- **Documents updated:** `PRODUCT_SPEC.md` (direction banner, market/vision, journey steps 1/4/9, new
  **Money, contracts and booking confidence** section, owner-decision list, trust section, acceptance
  principles), `DECISIONS.md` (**D-020**), `PAYMENT_PROVIDER_RESEARCH.md` (intended contract shape,
  merchant-of-record questions, provider questions to ask, coverage warning, refund-principle
  guardrail), `ARCHITECTURE.md` (**collections vs settlement**, **availability as a computed
  permission**), `ROADMAP.md` (Gate 0 and Gate 3 items split into confirmed/open), `THREAT_MODEL.md`
  (Session 6b availability + policy-undercut + refund-promise + tax-as-truth rows), this file and
  `SESSION_HANDOFF.md`.

- **Client-side alignment + terms integrity:** `NewBookingRequest.tsx` validation and the date hint now
  use `max(48, vendor.leadTimeHours)` so the browser cannot advertise a shorter notice than the server
  enforces. `BOOKING_TERMS_TEXT` now states explicitly that a request is **not** a confirmed booking,
  becomes confirmed only after caterer acceptance **and** CaterCube field-team capacity confirmation,
  and that **submitting does not reserve capacity** (`D-020` E). Because the text is audit evidence of
  what a client accepted, `BOOKING_TERMS_VERSION` was bumped to `pilot-2026-12-draft-2`, and a test
  pins the required wording and fails if the version is left un-bumped.
- **Checks:** `npm audit` **0 vulnerabilities**; `npm run typecheck` **0 errors**; `npm test`
  **144/144** (core **79**, admin 46, mobile 19); `npm run build` **OK**. No provider, credential, live
  checkout or Production change.

- **Not claimed:** nothing here validates availability, coverage, capacity, pricing, or legal
  structure. **No availability is implied anywhere in code or copy.**

## Current snapshot — 2026-12-04 (Session 6 — sandbox payment vertical slice)

- **Phase:** Gate 3 — first payment slice, **sandbox only**. No provider selected, no credentials, no
  network call, no live money, no Production change.
- **Branch:** `arena/93c462e8-catercube`. HEAD at session start: `171e095` (clean, in sync with origin).

- **Skills applied (standing policy, read before editing):** `security-and-privacy`,
  `product-and-session-workflow`, `testing-and-review`.

- **What existed before this session (and why this is an extension, not a new abstraction):**
  `PaymentStatus` was a **display-only label** with four values, projected once in `authz.ts:188` and
  printed raw in `apps/admin/src/app/page.tsx:862`, never mutated anywhere. There was **no payment
  provider port, no webhook handler, and no payment idempotency** — the only idempotency in the repo
  was booking-creation's request key. No exhaustive `switch` covered `PaymentStatus`, so adding values
  was safe.

- **Completed — payment engine (`packages/core/src/payments.ts`, new):**
  - `SandboxPaymentProvider` port; the only implementation is `createSyntheticSandboxProvider()`
    (`isSandboxOnly: true`). The engine **refuses any provider not flagged sandbox-only**. No SDK, no
    key, no network call.
  - `authorizePaymentAction` — deny-by-default; `payment:read | payment:initiate_deposit |
    payment:refund`. Clients may only act on their own booking; refunds are admin-only.
  - `createDepositIntent` — amount is **always** `booking.quoteSnapshot.depositDuePaise`. A
    caller-supplied amount/currency is used only to *detect* tampering and is rejected loudly
    (`Amount mismatch` / `Currency mismatch`). Refuses a second deposit when one is already recorded,
    pending refund, or refunded.
  - `applySandboxPaymentEvent` — order of checks: **binding → duplicate → stale → terminal**, and
    only then mutation. Rejects wrong `bookingId` / `paymentIntentId` / `amountPaise` / `currency`;
    returns `duplicate_ignored` for a redelivered event id and `stale_ignored` for an older
    `occurredAtIso`; a settled deposit is not reopened by a later `payment.failed`.
  - `createRefundIntent` — requires `DEPOSIT_RECORDED_SANDBOX` and an admin principal. A **failed**
    refund returns the booking to `DEPOSIT_RECORDED_SANDBOX`, never `REFUNDED_SANDBOX`.
  - Every result carries `isSimulation: true` + `PAYMENT_SIMULATION_NOTICE`; inputs are never mutated;
    audit actor is `payment_provider_sandbox` with the note "No money moved."

- **Completed — status + types:** `PaymentStatus` gained `DEPOSIT_FAILED_SANDBOX` and
  `REFUNDED_SANDBOX` (**added, none renamed**, so the existing projection keeps working). New record
  types in `types.ts`: `PaymentPurpose`, `SandboxPaymentEventType`, `SandboxPaymentEvent`,
  `PaymentIntentStatus`, `PaymentIntentRecord`.

- **Completed — wiring (`apps/admin`):** store gained `paymentIntents` state,
  `executePaymentCommand`, `listPaymentIntentsForPrincipal` (returns 404 for "not yours" and
  "doesn't exist" alike, no payload either way). New authenticated route
  `GET/POST /api/v1/bookings/[id]/payments` with a strict parser (unknown shapes are 400, never
  coerced) and `Cache-Control: no-store`.

- **Research delivered, decision NOT taken:** `docs/PAYMENT_PROVIDER_RESEARCH.md` records Razorpay
  (Route, ~2% + 18% GST on fee), Cashfree (~1.95% + GST, March-2026 RBI escrow fine), PhonePe, and
  Easebuzz, **including the conflicts between sources** (T+1 vs T+2; 1.95% vs 2%; TDS 1% vs 0.1%).
  `D-019` records the engineering decision (sandbox-only port). `D-005`/`D-006`/`D-007` stay **open**;
  `R-002` still blocks live payments.

- **Checks & verification evidence (this session):**
  - `npm audit --audit-level=high`: **0 vulnerabilities**.
  - `npm run typecheck`: **0 errors** (all three workspaces).
  - `npm test`: **142/142** — core **77**, admin **46**, mobile **19** (was 94 total; +48).
  - `npm run build`: **OK**; `/api/v1/bookings/[id]/payments` appears in the route table.
  - **Guards proven to fail, then restored** (each break reverted and the suite re-run green):
    - removed the amount-binding check → `not ok … rejects an event whose amount does not match` (1 fail)
    - removed the duplicate guard → `not ok … ignores a duplicate delivery` (1 fail)
    - dropped booking-ownership authz → 2 failures incl. cross-tenant
    - removed the double-deposit guard → 2 failures
    - made the intent list skip the projection check → leakage test fails
  - **Live HTTP proof** against a real `next start` on port 3000 (server since stopped), all observed:
    401 unauthenticated (GET+POST) · 422 amount mismatch (deposit 1283250 paise vs 1 claimed) ·
    422 currency mismatch (USD) · 200 deposit intent at server amount, branded simulation ·
    replayed create returns the **same** intent id · capture → `applied`,
    `DEPOSIT_RECORDED_SANDBOX` · replay → `duplicate_ignored` · older event → `stale_ignored` ·
    403 cross-tenant · 404 on another client's intent list with no payload · 403 client refund ·
    admin refund intent created · `refund.failed` → booking stays `DEPOSIT_RECORDED_SANDBOX` ·
    400 on four malformed bodies · 404 unknown intent · `X-Robots-Tag` present.

- **Could not test / not claimed:** no real provider, no card data, no live capture, no settlement or
  payout. No device or browser rendering verification of any UI change this session (no UI changes
  were made). Pixel/device review of the Session 5 chooser remains **unverified**.

- **Open owner decisions unchanged:** `D-005` (capacity), `D-006` (fees/deposit/tax/refund/cancellation),
  `D-007` (India provider + payout), `D-012` (mobile auth).

## Current snapshot — 2026-12-04 (Session 5 — mobile identity chooser UI polish)

- **Phase:** Gate 3 — presentation polish on the sandbox identity/role-switch screen. No change to
  authentication semantics, no provider integration, no Production deployment.
- **Branch:** `arena/93c462e8-catercube`. HEAD at session start: `9f35eaa` (clean, in sync).

- **Skills applied (standing policy, read before editing):** `product-and-session-workflow`,
  `design-system-and-frontend`, `responsive-and-accessible-ui`, `interaction-and-motion`,
  `components-and-shadcn-workflow`, `visual-review-and-anti-slop`, `security-and-privacy`.

- **Completed — compact, scannable identity chooser (`apps/mobile/App.tsx`):**
  - Principals are grouped under plain role headings (**Event host → Partner caterer → Field crew →
    Field supervisor**), Host first so it is reachable without scrolling on a 360px phone.
  - Each row shows a short name, one secondary line, and the **test identity id**. Fixture
    "Name (Descriptor)" strings are split so the descriptor stops competing with the person's name,
    and vendor rows resolve to their caterer organisation from `DEMO_VENDORS` (never invented copy).
  - Rows are hairline-separated inside one bordered group container instead of six separate cards,
    which is materially shorter and easier to scan.
  - Redundant copy removed: the old paragraph was replaced by a one-line subtitle.
  - **Sandbox warning retained and made more visible**, not less: a bordered notice states
    "Sandbox only · no live sign-in / These are fixed test principals, not real accounts. There is no
    OTP or password. Payments, call recording and continuous GPS are disabled in this pilot build."

- **Fixed a real session-hygiene defect:** `Switch role` previously only did `setPrincipal(null)`.
  It left `activeTabId` and both banners in state, so the sign-in screen could display a stale
  "action blocked" error from the identity that had just left. A single `signOut()` now clears the
  principal, tab, banner, error and the client quote-preview count. The control also gained
  `accessibilityHint`, a pressed state and a 44×44 minimum target.
  This is presentational hygiene only — role authorization still lives in `@catercube/core` and the
  server API; nothing about auth semantics was relaxed.

- **Right-edge floating controls (screenshot question):** determined to be **Android/Chrome system
  overlays, not app UI**. The app contains no `position:'absolute'`, `zIndex` or `elevation` anywhere
  (verified by grep and now locked by a test). A regression guard fails the build if an
  absolutely-positioned overlay is ever introduced, so the app cannot itself obscure content.

- **Extracted for testability:** `apps/mobile/src/identities.ts` (`IDENTITY_GROUPS`,
  `splitPrincipalName`, `shortName`, `identitySubtitle`, `groupPrincipalsForDisplay`) plus two new
  test files. Display rules are now covered instead of living inline in the screen.

- **Checks & verification evidence:**
  - `npm run typecheck`: **0 errors** (all three workspaces).
  - `npm test`: **94/94** — 42 core, 33 admin, **19 mobile** (was 1). Mobile gained 18 tests.
  - `npm run build`: **OK** (`✓ Compiled successfully`).
  - `npm audit --audit-level=high`: **0 vulnerabilities**.
  - **Contrast**, computed on the actual tokens: textPrimary/surface **18.43**, textSecondary/surface
    **8.92**, textSecondary/subtle **7.91**, warn/warnBg **6.37**, textOnBrand/brand **17.25** — all
    pass WCAG AA. A first attempt gave the test-id text `opacity: 0.75`, which composited to **4.50**
    on white and **4.16** when pressed (fail); the opacity was removed, giving **8.92 / 7.91**.
  - **Rendered output captured** by server-rendering the chooser through a minimal react-native shim
    with `react-dom/server` (the app itself has no renderer or emulator here). Confirmed real text:
    grouped headings, 6 touch targets, 0 admin identities leaked into mobile, Host group first,
    vendor orgs resolved, no "(Synthetic Fixture)" suffix leaking into UI copy.
  - **Regression guards proven to fail** when the behaviour is broken: removing the banner reset from
    `signOut()` failed the hygiene test; injecting `position:'absolute'` failed the overlay test.
  - **No dead styles:** 53 style keys defined, 0 unreferenced.

- **What could NOT be tested (reported honestly):**
  - **The owner's screenshot was not present in the workspace** (searched the filesystem; only
    `assets/brand/*.png` exist). The right-edge overlay conclusion comes from inspecting the app
    source, not from pixel comparison against the image. If those controls are in fact app-owned,
    the owner should re-share the screenshot.
  - **No visual/pixel verification**: no iOS Simulator, no Android Emulator, no Chromium (download
    blocked), and `react-native-web` is not installed. Rendering evidence is DOM-level text and
    structure from a shim — it proves content and order, **not** pixel layout, font rendering, or
    gesture behaviour.
  - **Safe areas not verified on a device.** `SafeAreaView` from `react-native` is used at the root,
    but notch/inset behaviour on real hardware and landscape is unverified.
  - **Keyboard, focus traversal and TalkBack/VoiceOver not exercised** — no simulator available.
  - **Vercel SSO not browser-validated** in this session, and no deployment was attempted.

- **Next:** owner review of the polished chooser (re-share the reference screenshot if the floating
  controls turn out to be app-owned); then the next unblocked Gate 3 item — payment provider sandbox
  adapter (`PaymentProvider` port, signed webhook verification, idempotency).

## Snapshot — 2026-12-04 (Implementation Session 4)

- **Phase:** Gate 3 — vendor response SLA + operations escalation (Slice A); D-012 authentication
  boundary hardening (Slice B, partial — scaffolding and fail-closed enforcement only).
- **Branch:** `arena/93c462e8-catercube`. Base at session start: `367683a`.

- **Completed (Slice A — vendor response SLA + escalation queue):**
  - `packages/core/src/sla.ts`: pure, clock-injected `computeVendorResponseSla`,
    `buildEscalationQueue`, `validateVendorResponsePolicy`, `describeVendorResponseSlaState`, and
    the labelled `SANDBOX_VENDOR_RESPONSE_POLICY` (120 min window / 30 min due-soon lead /
    240 min breach grace). States: `NOT_APPLICABLE`, `UNKNOWN`, `ON_TRACK`, `DUE_SOON`, `OVERDUE`,
    `BREACHED`.
  - `BookingRecord.requestedAt` is now persisted at creation and projected onto `ScopedBookingView`
    together with `vendorResponseSla`.
  - `listEscalationsForPrincipal` in the store is **admin-only** (403 for client, vendor, field
    worker and supervisor) with the same check repeated in the route.
  - `GET /api/v1/escalations` — admin-only, `no-store`, returns `isApprovedPolicy: false` and the
    policy notice so no consumer can mistake the window for an approved promise.
  - `EscalationQueue.tsx` panel with explicit loading / empty / error / retry states, an SLA banner
    in the booking inspector, and CSS that never signals status by colour alone.
  - Fixtures `DEMO-BK-101/102` now carry `requestedAt` so the clock is exercised in the demo.
  - Recorded **D-013** (response window is an internal operations aid, not a commercial SLA).

- **Completed (Slice B — D-012 boundary, scaffolding only):**
  - `apps/admin/src/lib/auth-strategy.ts` documents both strategies and hard-codes
    `productionAuthReady: false`.
  - Sandbox sign-in now **fails closed** on a production-looking deployment: `next start` without
    `CATERCUBE_ALLOW_SANDBOX_AUTH=true` and without `VERCEL_ENV=preview` returns
    `403 SANDBOX_AUTH_DISABLED`. Verified live (see evidence below).
  - No OTP, no bearer tokens, no SecureStore integration was written. D-012 remains **open**.

- **Checks & verification evidence:**
  - `npm run typecheck`: passed — 0 TypeScript errors across all three workspaces.
  - `npm test`: passed — **70/70** (42 core, 27 admin, 1 mobile). Session start baseline was 41.
  - `npm run build`: passed (core `tsc` + admin Next.js 16.5 production build, `✓ Compiled successfully`).
  - `npm audit --audit-level=high`: passed — `found 0 vulnerabilities`.
  - Live HTTP verification on `0.0.0.0:3000`:
    - `GET /api/v1/escalations` unauthenticated → **401**.
    - As client, vendor, field worker, supervisor → **403** (all four roles).
    - As admin → **200**, `isApprovedPolicy: false`, 0 escalations (fixtures genuinely on-track).
    - `POST /api/v1/escalations` → **405**; unknown principal at `POST /api/v1/session` → **404**.
    - `GET /api/v1/bookings` shows `DEMO-BK-101` `NOT_APPLICABLE` (already OPERATIONS_ASSIGNED) and
      `DEMO-BK-102` `ON_TRACK` with 66 minutes remaining — projection is live, not stubbed.
    - **Fail-closed proof:** `next start` without the sandbox opt-in returned
      `403 {"code":"SANDBOX_AUTH_DISABLED"}` instead of minting a session.
  - **Not available / skipped (reported honestly):** no headless browser (Chromium download is
    blocked in this sandbox) and no iOS/Android emulator, so there is **no screenshot or
    native-device evidence**. UI verification was code review, CSS responsive audit, static-guard
    tests and live HTTP assertions only.

- **Added after the initial Session 4 commit (Vercel readiness):**
  - `vercel.json` (root) pins install/build/output so the dashboard needs no custom overrides.
  - **Corrected the Root Directory guidance:** `apps/admin` is provably unusable (private unpublished
    `@catercube/core` → `E404` on install; `../../tsconfig.base.json` outside the subtree; gitignored
    uncommitted `packages/core/dist`). Root must be `./`. Recorded as **D-014**.
  - **Fixed a real security vulnerability (D-015):** the session signer fell back to a
    **committed public** development secret whenever `VERCEL_ENV` was set, so a preview with a missing
    secret could have its admin cookies forged by anyone reading the repo. It now fails closed on any
    deployed environment. Verified on a real production server: preview + no secret → HTTP 500 and **no
    cookie**; preview + secret → HTTP 200. Six regression tests added.
  - Verified end-to-end from a pristine `git archive`: `npm ci` (510 packages) → both build commands →
    `apps/admin/.next/BUILD_ID` at the configured output path, with all 7 API routes emitted.

- **Blocked on owner action:**
  - **Vercel Preview — project created this session, still NOT deployed.**
    GitHub access is now working (`create_project` succeeded; the old
    `You need admin or write access` rejection no longer occurs). Project `catercube`
    (`prj_73GaE7Bi5kpvF9MbgJAGNEFiC1Hk`) is linked to `ArchEmman/Catercube` with Production Branch
    `main` (unchanged), Root Directory = repo root, and pinned install/build/output commands.
    `createDeployments` is reported as `disabled`, **but that did not hold**: a subsequent push
    triggered a deployment from `arena/93c462e8-catercube`, which was cancelled and deleted while still
    `INITIALIZING` (never READY, no alias assigned, `catercube.vercel.app` → `HTTP 000`). Deployments
    are again **0** and `hasDeployments: false`. See D-016 — treat every push as potentially
    deployable. `CATERCUBE_ALLOW_SANDBOX_AUTH=true` is set for
    Preview only; the owner still must add `CATERCUBE_SESSION_SECRET` (Preview, Sensitive, ≥32 random
    chars) before a preview can authenticate.
  - **Preview attempt failed and is now blocked (D-017).** The owner set the secret, but an explicit
    ref-pinned deployment at `15dcc86` was labelled **production** by Vercel and had to be cancelled and
    deleted (as was an earlier push-triggered one). Cause: `main` and the working branch have
    **unrelated histories** (`git merge-base` → none), so Vercel treats the build as the project's
    first/production deployment. Nothing ever served (`HTTP 000`), `list_deployments` is empty, and
    `main` has still never been deployed. The safe path is the owner creating the Preview from the
    Vercel dashboard, which can select the Preview target explicitly.
  - **D-012 production authentication** — remains a production-release blocker. A plan existing is
    not evidence of completion.
  - Response-window approval and any consequence policy (**D-013**).

- **Next:** Owner approves response-window and escalation consequences (D-013) and either grants
  Vercel access or explicitly defers it. Engineering next unblocked Gate 3 items: payment provider
  sandbox adapter with signed webhook verification and idempotency, then invoice/tax approach.

---

## Snapshot — 2026-12-04 (Implementation Session 3)
- **Phase:** Gate 2/3 — client booking-creation vertical slice, completed end-to-end (domain → API → console UI → negative security tests → live HTTP evidence). Sandbox fixtures only; no live providers.
- **Task plan & acceptance criteria:** `docs/SESSION_PLAN_S3.md` (14 acceptance criteria, all met; out-of-scope items listed explicitly).
- **Completed this session:**
  - **New core domain file `packages/core/src/safety.ts` (deterministic dietary-safety engine):**
    - 12-label allergen lexicon with aliases (`groundnut` → Peanuts, `kaju` → Tree Nuts, `maida`/`atta` → Gluten, etc.).
    - `canonicalizeAllergenLabel()` now matches **qualified catalog labels** — `"Tree Nuts (optional garnish)"` and `"Dairy / may contain traces"` resolve correctly. This fixed a real safety defect found mid-session: exact-match-only comparison let a nut-containing dish pass a declared Tree Nuts allergy with **no conflict flag** (regression test added).
    - `evaluateDietarySafety()` returns explainable flags with stable ids: `ALLERGY_DECLARED_WITHOUT_ALLERGEN`, `ALLERGY_DENIED_IN_NOTES`, `ALLERGEN_MENTIONED_IN_NOTES_NOT_DECLARED`, `ALLERGENS_MENTIONED_WITH_NO_ALLERGY_DECLARED`, `SELECTED_DISH_DECLARES_CLIENT_ALLERGEN`, `DIETARY_TYPE_CONFLICT`, `PREVIOUSLY_DECLARED_ALLERGEN_OMITTED`, `NO_ALLERGEN_SAFETY_GUARANTEE`. Negation is clause-scoped, so "no peanuts, cashews allowed" does not mark cashews denied.
    - No flag message may assert food is safe; a test asserts `/\bis (safe|allergen[- ]free|guaranteed)\b/i` never matches.
  - **New core domain file `packages/core/src/booking-request.ts` (`createBookingRequest`):**
    - Server is the only source of truth: `clientId` must equal the authenticated principal, prices are recomputed from the vendor catalog + rate config, client-supplied price fields are ignored (test injects one).
    - Rejects unverified vendors, foreign menu items, unknown customizations, guest counts outside vendor min/max, events inside the vendor lead time, past dates, venue text bounds, missing/stale terms version, unknown allergen labels, `hasAllergies` without allergens, allergens without `hasAllergies`, unsupported dietary preferences, malformed idempotency keys.
    - Safety conflicts must be **acknowledged by flag id**; the acknowledgement is stored (`safetyConflictAcknowledgement`) and audited. Terms acceptance is versioned (`BOOKING_TERMS_VERSION = 'pilot-2026-12-draft'`) with the caveat that commercial/legal terms are not approved.
    - Idempotent per `(clientId, requestKey)`: replay returns the original booking with `created: false`.
    - Equipment counts are recorded as zero at request stage (operations plans them at assignment) instead of fabricating dispatch numbers.
  - **Least-privilege projection hardened (`packages/core/src/authz.ts`, `types.ts`):**
    - `PublicQuoteView` price fields are now **omitted** for field worker/supervisor roles (previously they were fully visible — a genuine over-exposure). Verified live: field `quoteView` is `{currency, isConfiguredRateNotice}` only.
    - `selectedCustomizations`, `termsAcceptance`, `safetyConflictAcknowledgement` carried through the scoped view.
  - **`apps/admin` server (`src/lib/store.ts`, `src/app/api/v1/bookings/route.ts`, new `src/app/api/v1/sandbox/reset/route.ts`):**
    - `createClientBookingRequest()` persists the booking, indexes the idempotency key, accumulates per-client declared allergens (sorted for stable flag ids) and applies a sandbox rate limit (10 submissions / 10 minutes → HTTP 429, per principal).
    - `previewBookingSafety()` runs the *same* engine server-side so the UI cannot drift from enforcement; it also knows allergies declared on earlier bookings, which the browser cannot see.
    - `POST /api/v1/bookings` split into `action: "create"` / `action: "preview_safety"` with strict schema parsing, 32 KB body cap (413), 401/403/404/422/429 responses. `GET` now also returns `quoteConfig` and `bookingTermsVersion`.
    - Sandbox fixture reset moved to `POST /api/v1/sandbox/reset` (admin only) so no client can reach fixture state by choosing an `action` value.
  - **`apps/admin` console UI (new `src/components/NewBookingRequest.tsx`, `src/app/page.tsx`, `src/app/globals.css`):**
    - New client-only "+ New event request" tab: 5-step form (event/caterer → menu + customizations → dietary safety → indicative quote → terms & submit), debounced authoritative server safety review with loading/error/retry, per-flag acknowledgement, field-level errors, submitting state, success screen, and preserved draft on failure.
    - All prices route through a `money()` helper so field roles see "Not shared with this role" rather than a blank or zero.
    - New tokens-only CSS for form, chips, safety flags and quote rows; 44px+ targets, visible focus, `aria-invalid`/`role="alert"` error association, `aria-busy` on the safety review.
  - **Testing (`packages/core/src/booking-request.test.ts`, `apps/admin/src/lib/admin-security.test.ts`, new `apps/admin/src/lib/ui/static-guards.test.ts`):**
    - Core: 25 tests (was 7). Admin: 15 tests (was 4). Mobile: 1. **41 total, all passing.**
    - Negative authorization: every non-client role denied (403), clientId spoofing denied, cross-client read/cross-vendor mutation denied, unassigned field crew cannot see the request, unverified vendor rejected.
    - Safety: conflict acknowledgement required and recorded, omission of a previously declared allergy is flagged *and* acknowledgeable (it was initially a dead-end hard block — corrected), allergen label qualifier regression, determinism/order-independence, no "safe/allergen-free" claims.
    - Static guards: a temporal-dead-zone tripwire for `useMemo` dependencies, an AbortController-in-timer tripwire, and a "no raw price formatting for field roles" check. Each guard was **deliberately re-broken to prove it fails**, then restored.
- **Two runtime defects found by review (no browser available) and fixed:**
  1. `NewBookingRequest` read `normalizedAllergenCount` inside a `useMemo` declared **above** its `const` — a temporal-dead-zone `ReferenceError` that would blank the form for clients. Moved the declaration above; the new static guard now catches this class.
  2. The server-preview `AbortController` was created inside `setTimeout`, so effect cleanup could never abort the in-flight request (leaked request + late `setState`). Moved construction into the effect body.
- **Checks & verification evidence:**
  - `npm run typecheck`: passed — `0` `error TS` lines across all three workspaces.
  - `npm test`: passed — `# tests 25 / # pass 25`, `# tests 15 / # pass 15`, `# tests 1 / # pass 1`.
  - `npm run build`: passed (`@catercube/core` tsc + `@catercube/admin` Next.js 16.5.0, `✓ Compiled successfully`).
  - `npm audit --audit-level=high`: `found 0 vulnerabilities`.
  - Live server (`CATERCUBE_SESSION_SECRET=… npm run start -w @catercube/admin`, `0.0.0.0:3000`) HTTP evidence:
    - unauthenticated create → `401`; vendor create → `403`; client fixture reset → `403`; malformed JSON → `400`; 40 KB body → `413`.
    - create without acknowledgement → `422` with `fieldErrors.safetyAcknowledgement`; replay of the same `requestKey` → `200` `created:false` same booking id; fresh create → `201` with server-computed subtotal matching `(22000+24000)×45 = 2070000` paise.
    - Full controlled loop executed **on a client-created booking** `BK-1001`: vendor ack → accept → admin assign → pickup → arrive → field safety read → serving → equipment return (blocked `422` without counts, `200` with) → field close `403` → supervisor close `200`. Final audit trail: 11 events, 5 checkpoints.
    - Vendor view of that booking shows `Pilot City — India (TBD) (CaterCube pickup — exact client venue hidden from vendor)`; unassigned field crew cannot see it at all; field-role `quoteView` contains no price fields.
- **Blocked on owner account action:** Vercel deployment. `validate_credential` succeeds and the corrected `create_project` payload (`type: "encrypted"`, root directory `apps/admin` — *later found to be the wrong root; see Session 4*) was tried both before and after pushing the branch, but Vercel returns `400 You need admin or write access to the repository "Catercube" to link it.` The Vercel GitHub App therefore has no access to `ArchEmman/Catercube`. No Vercel project or URL exists; review is via the Arena live preview on port 3000. Steps for the owner are in `docs/TESTING_AND_RELEASE.md`.
- **Not available / skipped in this environment (reported honestly):**
  - **No headless browser.** `npx playwright install chromium` failed: the sandbox allowlist permits only github.com/codeload/api.github.com/registry.npmjs.org/pypi.org/files.pythonhosted.org, and `--with-deps` also lacks apt font packages. Visual rendering was therefore **not** screenshot-verified this session; review was code-level + live HTML/JSON inspection + the static guards above. `playwright` was installed with `--no-save` for the attempt and removed; `package.json`/`package-lock.json` are unchanged.
  - iOS Simulator / Android Emulator remain unavailable; `apps/mobile` is still not wired to the HTTP API.
- **Still open (owner decisions):** `D-004` launch city/coverage, `D-005` capacity, `D-006` commercial rates/taxes/deposits/refunds, `D-007` India providers, `D-008` photo consent/retention, `D-012` mobile API authentication approach.
- **Next:** mobile API wiring (`D-012`), then the vendor accept/reject timeout + escalation path, then persistent storage and the `PaymentProvider` sandbox adapter.

---

## Snapshot — 2026-12-04 (Implementation Session 2)
- **Phase:** Gate 1 completion + Gate 2/3/4 server-authenticated vertical slice across `@catercube/core`, `@catercube/admin`, and `@catercube/mobile` (sandbox fixtures, no live providers).
- **Completed this session:**
  - **Core domain & least-privilege engine (`packages/core`):**
    - Expanded `src/types.ts`, `src/authz.ts`, `src/booking.ts`, and `src/fixtures.ts`:
      - Added `projectBookingForPrincipal` enforcing server-side IDOR/BOLA filtering, redacting internal vendor commission/payout from clients & field staff, and hiding exact client venue details from vendors (`CaterCube pickup`).
      - Added `acknowledgeVendorAllergyBrief`, `assignOperationsTeam`, `confirmFieldSafetyBriefRead`, and equipment-return count invariant (`platesReturned`, `chafingDishesReturned`, `servingUtensilsReturned` required before `EQUIPMENT_RETURNED`) plus supervisor-only `CLOSED` sign-off.
      - Added `VendorCatalogRecord` with explicit verification status (`VERIFIED_PILOT_PARTNER` vs `DOCUMENTS_UNDER_REVIEW`) and required `verificationEvidenceNote`.
    - Expanded `packages/core/src/core.test.ts` to 7 unit & lifecycle tests covering full `REQUESTED -> CLOSED` loop and negative safety/authorization checks.
  - **Authenticated Operations Console & Server API (`apps/admin`):**
    - Implemented HMAC-SHA256 signed `HttpOnly` session cookies (`src/lib/session.ts`) with `timingSafeEqual`, 8-hour TTL, `SameSite=Lax`, proxy-aware `Secure` attribute, and fail-closed startup guard in production if `CATERCUBE_SESSION_SECRET` (<32 chars) is missing.
    - Implemented versioned server API routes:
      - `src/app/api/v1/session/route.ts` (`GET`, `POST`, `DELETE`)
      - `src/app/api/v1/bookings/route.ts` (`GET` least-privilege bookings & vendors, `POST` admin-only fixture reset)
      - `src/app/api/v1/bookings/[id]/actions/route.ts` (`POST` schema-validated commands enforcing `authorizeAction` and safety invariants)
      - `src/app/api/v1/vendors/[id]/verify/route.ts` (`POST` admin-only vendor verification requiring evidence notes)
    - Rebuilt `src/app/page.tsx` and `src/app/globals.css`: responsive sign-in gate, role switcher, status filter, vendor verification directory, live booking stage transitions, equipment return counter, and loading/empty/error/retry banners. Configured `X-Robots-Tag: noindex, nofollow, noarchive`, `allowedDevOrigins` for preview proxying, and `NEXT_TELEMETRY_DISABLED=1`.
    - Added `src/lib/admin-security.test.ts` (4 test suites covering session tampering/expiry, cross-tenant `403`, unacknowledged allergy `422`, and unverified vendor filtering).
  - **Cross-platform Android/iOS Mobile App (`apps/mobile`):**
    - Scaffolded Expo / React Native workspace (`apps/mobile/package.json`, `app.json`, `tsconfig.json`, `App.tsx`, `src/tokens.ts`, `src/navigation.ts`, `src/navigation.test.ts`) using supplied brand assets (`assets/brand/catercube-icon.png`, `catercube-logo.png`).
    - Implemented 3-tab role-separated mobile navigation for Client, Partner Caterer, Field Crew, and Supervisor consuming `@catercube/core` directly, with >=44px touch targets and explicit pilot privacy/payment notices.
  - **Security, dependency remediation & CI:**
    - Upgraded `next` to `^16.5.0` and added `minimatch` override `^11.0.10` in root `package.json`, bringing `npm audit` from high/moderate advisories to `0 vulnerabilities`.
    - Added `.github/workflows/ci.yml` running `npm ci`, `npm audit --audit-level=high`, `npm run typecheck`, `npm test`, and `npm run build`.
    - Recorded initial threat model and coverage ledger in `docs/SECURITY/THREAT_MODEL.md`.
    - Updated `AGENTS.md`, `docs/NEXT_SESSION_PROMPT.md`, and `D-010` in `docs/DECISIONS.md` per owner instruction so every session automatically commits and pushes verified work (or an honest `WIP:` commit if checks fail) to the active Arena branch without opening/merging a PR.
- **Checks & verification evidence:**
  - `npm audit`: passed (`found 0 vulnerabilities`).
  - `npm run typecheck`: passed across `@catercube/core`, `@catercube/admin`, and `@catercube/mobile` (`tsc --noEmit`).
  - `npm test`: passed — 12/12 tests across 3 workspaces (`7` in `@catercube/core`, `4` in `@catercube/admin`, `1` in `@catercube/mobile`).
  - `npm run build`: passed (`@catercube/core` `tsc` + `@catercube/admin` Next.js 16.5.0 production build).
  - Live server & HTTP verification (`start_process` on `0.0.0.0:3000`):
    - Verified fail-closed behavior when `CATERCUBE_SESSION_SECRET` was unset in `NODE_ENV=production`, then verified clean startup with a 32+ char sandbox secret.
    - Verified `GET /robots.txt` returns `Disallow: /` and `X-Robots-Tag: noindex, nofollow, noarchive`.
    - Verified unauthenticated `GET /api/v1/bookings` returns `HTTP 401`.
    - Verified cross-tenant vendor mutation returns `HTTP 403`.
    - Verified premature `VENDOR_ACCEPTED` before allergy acknowledgment returns `HTTP 422`, and succeeds (`HTTP 200`) once acknowledged.
  - **Blocked on owner account action:** Vercel deployment. `validate_credential` succeeds and the corrected `create_project` payload (`type: "encrypted"`, root directory `apps/admin` — *later found to be the wrong root; see Session 4*) was tried both before and after pushing the branch, but Vercel returns `400 You need admin or write access to the repository "Catercube" to link it.` The Vercel GitHub App therefore has no access to `ArchEmman/Catercube`. No Vercel project or URL exists; review is via the Arena live preview on port 3000. Steps for the owner are in `docs/TESTING_AND_RELEASE.md`.
- **Not available / skipped in this environment (reported honestly):**
    - Headless browser (Playwright/Chromium) and iOS Simulator / Android Emulator binaries are not installed in this Linux container, so visual inspection was performed via code/CSS responsive audit + live HTTP/HTML verification + Arena live preview server on port `3000`, rather than automated screenshots or native simulator gestures.
- **Still open (owner decisions):** India launch city/service area (`D-004`), capacity (`D-005`), commercial rates/taxes/deposits/refunds (`D-006`), India provider selection (`D-007`), and photo consent/retention policy (`D-008`).
- **Next:** Implement client booking creation flow (`POST /api/v1/bookings` with menu selection, structured allergy capture + free-text conflict detection, and immutable quote snapshot), introduce persistent relational storage + migrations + provider-neutral `PaymentProvider` / `PrivateMediaStore` sandbox adapters, and connect `apps/mobile` to the versioned HTTP API.

---

## Snapshot — 2026-12-04 (Implementation Session 1)
- **Phase:** Gate 1 (Product foundation & core domain engine) + initial `apps/admin` Operations Console slice.
- **Completed:** Recorded `ADR-001`, created root workspace config, initial `@catercube/core` (6 tests), and initial static-demo `@catercube/admin`.

## Snapshot — 2026-12-04 (Discovery & Bootstrap Session 0)
- **Phase:** Gate 0, discovery and cross-session bootstrap. Extracted product brief & skills, copied brand assets into `assets/brand/`, and established `AGENTS.md` and `docs/` records.

---

---

## Update policy
Each session appends a dated snapshot with changes and evidence. Never state a feature is complete unless it is implemented and acceptance checks pass. Distinguish not-run, blocked, failed, passed, and skipped checks.
