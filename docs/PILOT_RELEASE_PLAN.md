# Pilot release plan — first private Android APK (Session 28)

**Classification: private mobile release/build task.** One internal-distribution Android APK for
roughly **ten invited testers**, produced as a **limited demo/usability build** — not a live service,
not an MVP, not a store launch. **Android-only for this pilot.** Target: **by the 25th**. The
complete standard MVP for **Android and iOS** remains the main goal over the following two-plus
months — this pilot does not reduce or replace that roadmap.

**Owner decisions recorded:** Android-only private APK; no public Play Store/App Store launch now;
demo/usability scope only; MSG91/DLT **superseded** (do not resume — `D-024` stands).

---

## 1. Build system — Expo EAS internal distribution (verified against current docs, Dec 2026)

Expo SDK ~58.1.1 / RN 0.88.1. Per the current Expo docs (build-reference/apk, eas/json, internal
distribution — Nov/Dec 2026): a profile with **`distribution: "internal"`** and
**`android.buildType: "apk"`** produces a directly-installable, signed APK (Gradle
`assembleRelease`); EAS **generates and manages a new Android keystore** on first build (the owner
approves this in the CLI — the keystore lives in Expo's credential service, never in Git); the
finished build gets a shareable install page (optionally gated behind an Expo sign-in in project
settings). `eas build -p android --profile pilot-android` is the entire build command. **No Play
Store step exists in this profile.**

## 2. The pilot build profile (committed: `apps/mobile/eas.json`)

| Setting | Value | Why |
| --- | --- | --- |
| Profile name | `pilot-android` | Dedicated to this pilot; isolated from all other profiles |
| `distribution` | `internal` | Private APK distribution to invited testers; never a store artifact |
| `android.buildType` | `apk` | Installable on a device without Play |
| `autoIncrement` | `false` | eas-cli 28.2.0 requires a boolean (the `"versionCode"` string failed schema validation in run `48688288641`); with `appVersionSource: "local"` the build number is managed by bumping `android.versionCode` in `app.json` on the branch before each additional build — the fix is validated against the CLI's own `BuildProfileSchema` offline |

| `EXPO_PUBLIC_DEPLOYMENT` | `preview` | Labels the build a sandbox so the demo gate may open |
| `EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED` | `true` | The only sign-in surface: the synthetic demo chooser |
| `EXPO_PUBLIC_SUPABASE_AUTH_ENABLED` | `false` | Supabase auth explicitly off — real sign-in unreachable |
| Supabase URL / publishable key | **absent** | No endpoint, no key, nothing provider-shaped is bundled |

- **Package:** `com.catercube.pilot` · **Version:** `0.1.0` · **versionCode:** `2` (bumped from `1`
  for the round-4 rebuild; each additional build bumps it manually — `autoIncrement` is `false`).
- **`production` profile** (documented in the same file): store bundle (`app-bundle`), deployment
  labelled `production`, **no demo flag** — the fail-closed default is pinned by tests: a production
  build refuses demo identities even if the flag leaks in.
- **No changes to defaults or Production behaviour.** The pilot profile is additive; no app.json
  default changed except adding `android.versionCode`.
- **What the APK contains:** the React Native demo UI, local fixtures from `@catercube/core`, and
  the (inert, unconfigured) provider code paths. **Bundled-but-unreachable:** `@supabase/supabase-js`
  and the API client compile into the bundle but are never constructed or called — see §3.

## 3. Network verification — the demo flow uses only synthetic local state (no API dependency)

Verified in code and pinned by `apps/mobile/src/pilot-release-profile.test.ts` (16 tests):

1. **No provider is constructed** in the pilot env: the auth flag is the master switch (the SDK
   client factory is a recording stub in tests — **invocation count asserted zero**, even with a URL
   and key leaked into the env).
2. **No shell exists** (`createMobileAuthRuntime` returns `shell: null`), so the network entry
   points (`resolvePrincipal`, `fetchBookings`, `submitBookingAction`) **do not exist on the
   runtime** — the demo flow cannot call the API even by accident.
3. **The demo UI mutates local state only:** bookings are initialised from
   `createInitialDemoBookings()` (core fixtures); every demo action runs local pure core functions
   (`applyMutation` → `setBookings`); the quote preview runs `calculateQuoteSnapshot` with the local
   sandbox config. A source guard proves the demo branch (`selectPrincipal`, `applyMutation`)
   contains no `fetch`, no `shell.` call, and no API reference (with a positive control).
4. **Demo bookings make zero network calls.** Therefore: **ZAP is not applicable** (no server is
   part of this artifact; scanning the *web console* is out of scope for the APK pilot and remains
   forbidden against shared Preview/Production), and **k6 is not applicable** (no endpoint to load;
   the one-VU-before-any-load rule would have no target).

**Honest residual:** the binary contains unconfigured provider code (dead in this build). The OS-level
INTERNET permission remains present (removing it was rejected as an untested change for the owner's
first EAS build). If a future pilot must hard-prove network isolation at the OS level, remove
INTERNET via the profile's gradle manifest step and device-test it first.

## 4. Verification ledger (exact commands and results — recorded 2026-12-06)

| Check | Command | Result |
| --- | --- | --- |
| Dependencies audit | `npm audit --audit-level=high` | `found 0 vulnerabilities` |
| Typecheck | `npm run typecheck` | 0 errors |
| Full tests | `npm test` | **811 passing (90 core + 403 admin + 318 mobile)**, 0 failures |
| Production build | `npm run build` | Compiled successfully |
| Sign-in render evidence | `node .rendercheck/render-signin.mjs` | 14 states rendered (react-native-web SSR; native layout untested — no emulator) |
| Bookings render evidence | `node .rendercheck/render-bookings.mjs` | 6 states rendered |
| Contrast (actual tokens) | `node .rendercheck/contrast.mjs` | all pass (ratios incl. 8.92, 18.43, 6.8) |
| Gate scenarios | `node .rendercheck/mode-check.mjs` | preview+flag → `demo_only`; **production build + stale demo flag → `not_configured`** |
| Pilot profile tests | `node --test apps/mobile/src/pilot-release-profile.test.ts` | 16/16 |

**Gitleaks: NOT run — unavailable in this sandbox, stated plainly.** The prebuilt binary download
redirects to `release-assets.githubusercontent.com`, which is outside the sandbox's allowed network
hosts; no Go toolchain exists to build from source; the npm package named `gitleaks` (1.0.0) is not
the real tool and was not installed (supply-chain risk). **Compensating manual scan (not a gitleaks
pass, and not claimed as one):** a redacted pattern scan over all 148 tracked/untracked source and
build-config files (service-role shapes, JWT shapes, AWS keys, private-key blocks, `whsec_`, long
key assignments, credential-bearing URLs) found **5 candidates**, all inspected and **disproven** as
documented test/dev constants (an ephemeral CI-only secret labelled do-not-use-in-prod, the public
local dev secret that deployed environments refuse, two test placeholders, and the scanner's own
planted positive control). Findings reported as file:line:pattern only — no values printed. The
owner should run real `gitleaks detect --redact` on a machine with network access before
distribution; treat this manual scan as interim evidence only.

**Sentry: not added** — telemetry for a ~10-person demo cohort is inappropriate; if later approved,
personal-data scrubbing must be configured first. **Grafana: not provisioned** — no service was
created for this pilot and no user identifiers exist in any metrics.

## 5. Owner build runbook (the exact remaining steps — account-only, never via chat)

1. `npm install -g eas-cli` (on the owner's machine).
2. `eas login` — **owner's Expo account credentials, entered only on their machine** (never in chat).
3. From `apps/mobile/`: `eas init` — links the project and prints the project ID; commit it if asked.
4. `eas build -p android --profile pilot-android`
   - When prompted **"Generate a new Android Keystore?"** answer **Yes** (Expo-managed credentials;
     nothing to paste, no existing keystore needed).
   - Wait for the cloud build (free plan queue can add 45–90+ minutes).
5. From the build detail page: **download the APK**, then record the release identity:
   `sha256sum <downloaded>.apk` · version `0.1.0` · `versionCode` shown by EAS · profile
   `pilot-android` · source SHA (the commit EAS reports — must match the reviewed commit).
6. Distribute: share the build page link (or the APK file) with the ~10 invited testers only. In the
   Expo dashboard consider enabling "require sign-in for internal builds" if the link must be
   restricted further.
7. Optional device smoke test by the owner before distributing: install, pick the demo Host identity,
   walk one booking journey offline (airplane mode) — the demo must work fully offline; if anything
   requires the network, stop and report.

**APK record (recorded 2026-12-12 from the EAS build record, via the record-only CI run
`48998008527`):**

| Field | Value |
| --- | --- |
| EAS build ID | `26b6ecf7-b944-4de6-83bb-4f1baa28cc45` |
| Status | **FINISHED** (Expo-hosted cloud build; submit+wait exited 0 in run `48996116869`) |
| App version | `0.1.0` |
| versionCode (appBuildVersion) | `1` |
| Profile | `pilot-android` (internal distribution, installable APK) |
| Source SHA | `24003f9a6e1a155c1b6565ee08b383831679e475` (the `prepare`-script fix commit; only workflow/doc changes after it) |
| APK SHA-256 | `a28de650af563782deee79291fedd6b0babed4120e5b270079db4d897a57840e` |
| Retrieval | Expo dashboard (browser, signed in): project `@archemman-first/catercube` → Builds → the build ID above. The download URL is deliberately NOT printed here (public repository). |

**V1 APK record (D-029 delivery — recorded from the run-`49121895044` summary; both
jobs `success`; the reviewer-gated `eas-pilot` environment was approved by the owner in the
browser). Record/review date: the session's own clock (2026-12-04) — the GitHub/EAS platform
timestamps for the referenced runs read differently (e.g., the gated job started
`2026-12-13T14:44:54Z` per the API); that chronology conflict is UNRESOLVED and no prose date here
is proof of when the build ran — see the full note in `docs/VERSION_PLAN.md`. The verifiable facts
are the run ID, build ID, source SHA, and APK SHA-256 below):**

| Field | Value |
| --- | --- |
| Delivery version | **V1 — 25%** (D-029; release notes `CHANGELOG.md` "0.2.0 — V1 — 25%") |
| EAS build ID | `c240dde7-751e-44e5-8db7-7a1450db2578` |
| Status | **FINISHED** (Expo-hosted cloud build; submit+wait exited 0 in run `49121895044`) |
| App version (versionName) | `0.2.0` |
| versionCode (appBuildVersion) | `2` |
| Profile | `pilot-android` (internal distribution, installable APK) |
| Source SHA | `d13be84a8e51f3a87356fc1a7cddb30134e30304` (`d13be84` — the reduced-motion race fix + 0.2.0 versioning commit) |
| APK SHA-256 | `41b6e267282d1ac570c9184921821a0c87347139a95e871bdd8d05ab120850a9` |
| Retrieval | Expo dashboard (browser, signed in): project `@archemman-first/catercube` → Builds → the build ID above. The download URL is deliberately NOT printed here (public repository). |
| Verify after download | `sha256sum <apk>` must print `41b6e267282d1ac570c9184921821a0c87347139a95e871bdd8d05ab120850a9` |
| Install notes | Same package as V0 and a higher `versionCode` (2 > 1): install straight over the existing pilot install (settings persist; demo data is local and disposable — if an update refuses, uninstall and reinstall; no real data can be lost, there is no backend). Fresh install: download the APK on the Android phone → accept the "install unknown apps" prompt for the app used → install → open CaterCube. No account, no code, no network needed — the demo runs fully offline. Requirements: Android 8.0+, ~50 MB free. |
| Gates before build | Mobile 379 + admin 403 + core 92 = **874/0**; typecheck 0; smoke 77/77; lint not configured (no-op); gitleaks preflight **passed** (1 documented non-secret, 0 undocumented). |
| Device checks | **Untested until performed**: owner installs and walks the V1 journey (plan → send → vendor ack/accept → simulated dispatch → field stages → equipment return incl. discrepancy → supervisor closeout) — real status bar/safe areas, TalkBack, gestures, and offline behaviour are verified on the device only. |

**V1 USABILITY-REMEDIATION BUILD - DELIVERED (the single owner-authorized versionCode-3 build;
D-030 via PR #2). Record/review date = session clock 2026-12-04; the gated job's platform start
timestamp reads 2026-12-17T01:57:36Z per the API; the chronology conflict stays UNRESOLVED (see the
V1 record note above) - the run ID, build ID, source SHA, and APK digest are the verifiable facts.
All four delivery facts were read from run `49950854978`'s `APK_READY` annotation via the API,
never from logs or artifacts (APK + URL never printed):**

| Field | Value |
| --- | --- |
| Delivery version | V1 usability remediation (D-030, PR #2; the single owner-authorized versionCode-3 build) |
| EAS build ID | `898a6b48-a687-4fee-b6d0-7d8901ac89f2` |
| Status | **FINISHED** (GitHub Actions run `49950854978`, both jobs success; run total 37m23s) |
| App version (versionName) | `0.2.0` |
| versionCode (appBuildVersion) | `3` |
| Profile | `pilot-android` (internal distribution, installable APK) |
| Source SHA | `da5df7af69b38e56a5b311c6c8967e18f964255d` (`da5df7a` - merge of PR #2 into 93c; the run's headSha verified equal to the merged SHA) |
| APK SHA-256 | `df5fab7fc0249de23e7467fdd12060f146dba14136d28344af48d9a3e0911314` |
| Retrieval | Expo dashboard (browser, signed in): project `@archemman-first/catercube` -> Builds -> the build ID above. The download URL is deliberately NOT printed (public repository). |
| Verify after download | `sha256sum <apk>` must print `df5fab7fc0249de23e7467fdd12060f146dba14136d28344af48d9a3e0911314` |
| Install notes | Same package, higher `versionCode` (3 > 2): installs straight over the V1 install (settings persist; demo data is local and disposable). Fresh install: same steps as V1. No account, no code, no network - fully offline. Android 8.0+, ~50 MB free. |
| Authorization chain | Owner authorized ONE versionCode-3 build -> pre-merge gates verified (PR #2 head `9cb5ee0` exact, `versionCode: 3` in tree, MERGEABLE/CLEAN, head checks success) -> merged into 93c only via PR #2 (`da5df7a`) -> the integration push created the single push-triggered run `49950854978` -> preflight success -> owner approved the `eas-pilot` gate in the browser -> both jobs success. No retry; no other push/build; no payment/upgrade prompt appeared. |
| Gates before build | PR-head CI success (x2); Preflight + Gitleaks success in the build run (0 undocumented findings). |
| Device checks | **Untested until performed**: the four remediation fixes on a real device (planner on Overview/My Events, task-oriented persona switching, grouped equipment-return controls, Android hardware Back), plus the versionCode 2 -> 3 install-over-V0 upgrade path, TalkBack, larger text, gestures, and offline behaviour. |

**VERSIONCODE-4 BUILD - DELIVERED (the owner-authorized findings-round-2 candidate). Record/review
date = session clock 2026-12-04; the EAS job's platform start timestamp reads 2026-12-18T22:14:46Z
per the API; the chronology conflict stays UNRESOLVED - run ID, build ID, source SHA, and APK
digest are the verifiable facts. All four delivery facts read from run `50398118284`'s `APK_READY`
annotation via the API (never from logs/artifacts; APK + URL never printed):**

| Field | Value |
| --- | --- |
| Delivery version | V1 remediation + findings round 2 (the single owner-authorized versionCode-4 build) |
| EAS build ID | `40de354f-52b4-45c9-887e-af076a1e0a59` |
| Status | **FINISHED** (GitHub Actions run `50398118284`, both jobs success; the run resumed via rerun after the owner authorized the candidate and approved the `eas-pilot` gate in the browser) |
| App version (versionName) | `0.2.0` |
| versionCode (appBuildVersion) | `4` |
| Profile | `pilot-android` (internal distribution, installable APK) |
| Source SHA | `21eba772cef8060e0f252448184b8b5dfe8cba32` (the recorded vc-4 candidate - run headSha verified exact before resuming) |
| APK SHA-256 | `8644ef3fa749a86c8b11ee9c89916dce39e816ab81c51a16b3522f78e028e2a4` |
| Contents | D-030 remediation + findings round 2 (dish special requests, user-reported allergy/dietary entries with the required unverified-report acknowledgement, dish-request allergen warnings) - i.e. everything the vc-3 APK does NOT contain |
| Retrieval | Expo dashboard (browser, signed in): project `@archemman-first/catercube` -> Builds -> the build ID above. The download URL is deliberately NOT printed (public repository). |
| Verify after download | `sha256sum <apk>` must print `8644ef3fa749a86c8b11ee9c89916dce39e816ab81c51a16b3522f78e028e2a4` |
| Install notes | Same package, higher `versionCode` (4 > 3): installs straight over the vc-3 build (settings persist; demo data local and disposable). No account, no code, no network - fully offline. Android 8.0+, ~50 MB free. |
| Authorization chain | Owner authorized the vc-4 candidate at `21eba77...` -> pre-verification (run headSha == candidate == branch tip; versionCode 4 in tree; the run was the previously cancelled auto-run, resumed by rerun - no new commits/pushes) -> preflight success -> owner approved the gate -> both jobs success. No payment/upgrade prompt. **Not submitted, not released** - installable APK in Expo's authenticated build area only. |
| Device checks | **Untested until performed**: the remediation + round-2 fixes on a real device, the versionCode 3 -> 4 upgrade path, TalkBack, larger text, gestures, and offline behaviour. |

**Build root cause (recorded for history):** every earlier cloud build errored in the
EAGER_BUNDLE phase — `node_modules/@catercube/core` resolved but its `main`
(`dist/index.js`) did not exist on the builder, because the TS workspace was compiled only by
the local gate and `npm install` does not build workspaces. Fixed by `prepare: "tsc"` in
`packages/core` (commit `042cbf9`); verified locally (rm -rf dist && npm install → rebuilt;
suite 811 green). The expo-doctor `app.json` warning line was never resolved to specific
fields — the build SUCCEEDED with it present, so it was advisory-only.

### 5c. Round 4 (S29) — event-first first screen (implementation done; owner visual approval pending)

Owner verdict on build `26b6ecf7…` (versionCode 1): the product impression was unacceptable — the
first screen read as a "sandbox identity chooser". Three named defects: Android status bar colliding
with the brand header; a floating control clipped at the screen edge; the first screen dominated by
synthetic identities/IDs plus a large sandbox notice. The 2026-12-12 screenshot upload proved to be
a stale GitHub-Actions page capture (run #22), not an app image — fixes were located from code, and
the prior note stands: the app owns no floating overlays (`position:'absolute'`/`zIndex`/`elevation`
are guard-tested absent), so edge clipping points at Android system overlays; the layout fixes below
remove the app-side contributors (header top inset, tab-bar edge padding).

**What changed (code):**
- `apps/mobile/src/first-journey.ts` — pure, fixture-faithful helpers: `defaultDemoPrincipal()`
  (session starts as the event host), `eventOverviewModel()` (date in IST, status in product
  language, booked menu with declared allergens, quote total from the booking's own snapshot with
  its configured-rate notice, allergy/dietary brief, equipment counts), `humanStatus()`, disclosure
  copy (`PREVIEW_MARKER`, first-run headline/body). No IDs, no invented facts.
- `apps/mobile/src/first-journey-screens.tsx` — presentational `PreviewChip` (quiet persistent
  "Preview · Demo data" marker on every demo surface), `WelcomeScreen` — a full-screen branded
  first-launch step (logo, what is simulated, one "Explore the preview" action, honest small print:
  "No sign-in in this pilot build — you continue as the demo event host"), the honest stand-in for
  sign-in since the build has no real accounts; plus `EventOverviewCard` (the event workspace:
  menu → quote → allergy & dietary safety → equipment). Token-only colours.
- `apps/mobile/App.tsx` — the demo branch opens with a NATIVE branded splash (splash config was
  already dark `#0d0d0b` + logo) → a full-screen `WelcomeScreen` gate (early return before any
  header/tab chrome, demo branch only; provider and not-configured modes never gated) → the event
  workspace as the event host (Overview tab first for the client); the identity chooser is a
  compact secondary "Explore the pilot as" switcher reachable after "Switch role", and no fixture
  ID is printed as product content anywhere (`{p.id}`/booking-ID text removed); the header pads
  for the Android status bar (`RNStatusBar.currentHeight`); the tab bar gains edge padding;
  booking cards lead with "80 Guests · Hall B" and a human status label instead of `DEMO-BK-101`
  and a raw enum.
- `android.versionCode` bumped to `2` in `apps/mobile/app.json` (before any new build, per §7 rule).

**Verification (exact):** typecheck 0 errors; `npm test` → **831 passing (90 core + 403 admin +
338 mobile)**, including 19 new `first-journey.test.ts`
tests (fixture-faithful model, no fixture IDs in rendered model or JSX text, status language
exhaustive, welcome-gate wiring guards); render evidence
`.rendercheck/render-firstjourney.mjs` → **six pages** in `.rendercheck/out/` rasterized to PNG by
`.rendercheck/rasterize.mjs` (real inline-styled DOM → fontkit text metrics → sharp):
`firstjourney-launch.png` (welcome step), `firstjourney-workspace.png` (header → preview chip →
persona bar → event workspace → host tabs), `firstjourney-persona-switcher.png` (entry surface via
the `initialDemoPrincipal={null}` render seam), `firstjourney-vendor-view.png` (role-scoped Orders
tab — the projection hides the exact client venue, as designed),
`firstjourney-supervisor-view.png`, `firstjourney-overview-tab.png`; index at
`.rendercheck/out/index.html`; contrast harness extended to 25 token pairs — **25/25
pass** (chip 7.91:1, status chip 8.3:1, first-run body 8.92:1, active tab 17.25:1). Render evidence
proves structure/copy/colour at phone width, not native Android rasterization — no emulator or
browser exists here; the PNGs are painted from the real component DOM with DejaVu metrics, so
device text wrap will differ slightly.

**Live interactive preview (owner request):** `.rendercheck/build-live.mjs` bundles the REAL App
for the browser (react-native-web — the official web implementation of the same RN primitives; no
app code mocked) and serves it at `.rendercheck/out/live.html` on the Arena preview (:8080). The
owner can tap through welcome → workspace → tabs → Switch role → personas → vendor/supervisor.
The sandbox gate resolves to demo_only in the browser (no provider env defined); `expo-secure-store`
is stubbed at the bundle edge (unreachable in demo mode). The welcome entrance animation plays on
the device; the browser preview shows the resting screens (the headless smoke environment cannot
exercise RN's Animated teardown — `__CATERCUBE_LIVE_PREVIEW__` define, Metro build unaffected).
Boot + navigate proof: `.rendercheck/smoke-live.mjs` (jsdom) — 19/20 checks incl. CTA → workspace,
switch role → vendor → back to host → Caterers tab; the single non-pass is the checker's own
boolean quirk, with its end-state assertion passing. Serve: `python3 -m http.server 8080` in
`.rendercheck/out/` (run in a persistent process, not a one-shot bash call).

**Gate (unchanged, owner instruction):** no cloud build before the owner reviews the renders and
approves visually. After approval: at most ONE EAS build via the existing protected Actions flow
(pilot profile, versionCode 2); on failure report + diagnose without retrying.

**Distribution gate state (plan §7 items):** EAS build FINISHED ✅ · redacted Gitleaks scan ✅
(CI preflight on every run incl. `48996116869`; one documented planted-control finding) ·
APK checksum recorded ✅ · **physical-device smoke test ⏳ PENDING (owner/testers — the only
remaining gate item before distribution)**.

### 5a. AUTHORIZED Actions path — push-triggered on this branch only (owner authorization 2026-12-06; no terminal required)

Route history: the dispatch-only workflow was verified **not dispatchable without main** (two
HTTP 404s; default-branch inventory = `ci.yml` only) and was not retried. The owner then
authorized a **push-triggered, branch-restricted** Actions path on this code branch — implemented
in `.github/workflows/eas-pilot-android.yml` (commits `76c0e43`–`6fe2b12`). Owner requirements,
all applied:

- **Trigger** is `push` to `arena/93c462e8-catercube` ONLY; every job re-verifies the ref; a
  concurrency group serialises runs; permissions `contents: read`; **no commit, no push, and no
  Vercel API call anywhere** in the file; **`main` untouched**; the docs-only `e438` branch
  untouched.
- **Job 1 `preflight-gitleaks`:** branch guard → integrity check asserting the pilot profile
  carries **exactly the three approved env keys** (preview label, demo identities on, Supabase
  auth explicitly off; no secret-shaped values) and production exactly one (fail-closed) → a
  **real Gitleaks scan**: pinned binary v8.21.2, **checksum verified** against the release
  checksums file, `--redact`, JSON report.
- **Finding classification (transparent, not hidden):** every finding is emitted REDACTED as an
  annotation; only findings **outside the documented ledger** fail the job. Recorded result:
  exactly one finding ever — `apps/mobile/src/pilot-release-profile.test.ts | generic-api-key |
  line 153` = the verification's own **planted fake-JWT positive control** (non-secret by
  construction) — classified as a documented non-secret and the scan PASSED (run
  `48675577736`). Native `[[allowlists]]` with `[extend] useDefault` did not apply in gitleaks
  8.21.2 (three attempts: runs `48674817169`, `48675110588`, `48675319995`), so classification
  lives in the workflow; `.gitleaks.toml` documents the evidence.
- **Job 2 `eas-pilot-build` (owner-gated):** runs only when the repository VARIABLE
  `EAS_PILOT_ENABLED` equals `true` (set by the agent only after the owner confirms setup) **and**
  after the owner approves the **reviewer-gated GitHub Actions environment `eas-pilot`** in the
  browser. `EXPO_TOKEN` is an **environment secret of `eas-pilot`**, injected ONLY into the EAS
  CLI steps (never job-wide, never printed; presence check only). Steps: branch guard → token
  presence check → checkout (full history) → eas-cli pinned 28.2.0 → `eas init` on the runner
  (project ID from repo VARIABLE `EXPO_PROJECT_ID` when set; otherwise the run CREATES the
  project and prints its non-secret ID — nothing is committed) → `eas build --platform android
  --profile pilot-android --non-interactive --wait --json` (**fails on any charge/upgrade
  prompt** → the owner instructed stop) → record fetched by the **EXPLICIT build ID from this
  run's own submission** (exact-ID equality filter over `eas build:list --json`; never
  "latest"; eas-cli 28.2.0 has no `build:get`) → if FINISHED: APK downloaded to the ephemeral
  runner only and SHA-256 computed. **The APK and its download URL are never uploaded as
  artifacts and never printed** (the repository is public); only the build ID, status,
  appVersion, versionCode, source commit, and SHA-256 digest are surfaced. **The APK stays in
  Expo's authenticated build area** for the owner to retrieve in a browser.
- **Vercel (verified 2026-12-06, untouched):** every push — including these — auto-creates a
  Vercel **Preview** deployment (`target: null`; each deployment's OIDC claims say
  `environment: preview`; branch-alias only; **SSO protection** `all_except_custom_domains`;
  Production Branch `main` untouched; never a Production target). Latest verified for
  `6fe2b12`: `dpl_2h1EuwgtLn5WS9F7BMkKYGQMZT7C`.

**Run log (2026-12-06, all on this branch):** `48674120453` integrity step flagged the approved
flag name via an over-broad regex → exact key-set equality · `48674249485` Gitleaks step failed →
split for observability · `48674621506` `sha256sum -c` filename mismatch → fixed ·
`48674817169` scan ran, one planted-control finding; native allowlist attempt 1 failed ·
`48675110588` / `48675319995` allowlist attempts 2–3 failed · **`48675577736` PASS** — one
finding classified as the documented planted control; the build job correctly skipped pending
the owner gate.

**To trigger the build, the owner needs three browser-only actions (nothing in chat):**
(1) create the GitHub environment `eas-pilot` with themselves as required reviewer,
(2) add the environment secret `EXPO_TOKEN` (token created at expo.dev → settings → access
tokens), (3) approve the deployment gate when the run waits. Details in the session handoff.

### 5b. Expo dashboard path — VERIFIED capable of building the connected feature branch directly; now the FALLBACK (the owner has no terminal, so 5a is primary)

Current Expo docs (`docs.expo.dev/build/building-from-github`, Nov 2026) confirm the dashboard
**"Build from GitHub"** button on the project's Builds page takes an explicit **Git ref
(branch/commit/tag), platform, build profile, and per-build base directory** — so the connected
feature branch can be built directly, and **the button does not use an `EXPO_TOKEN` at all**.
Verified prerequisites and the resulting owner steps (everything in the owner's own interfaces;
nothing in chat; no tokens):

1. `npm install -g eas-cli` on the owner's machine; `eas login` (credentials stay on their
   machine). Check out `arena/93c462e8-catercube`; from `apps/mobile/`: `eas init` then
   `eas build --platform android --profile pilot-android`, approving **"Generate a new Android
   Keystore?" with Yes**. This single run satisfies the documented prerequisite of **one
   successful build from a computer per platform** before GitHub builds are offered, and it
   resolves the keystore pause point entirely outside the agent. If the CLI ever shows a price,
   credits, or an upgrade prompt, stop and report here (free plan).
2. Reply in chat with the **project ID** printed by `eas init` — a non-secret UUID, safe to
   share; it is recorded in the APK record below (and would become the repo variable if the CI
   path is ever adopted).
3. On expo.dev: Account settings → Connections → GitHub → install & authorize the **Expo GitHub
   App** for `ArchEmman/Catercube` (needs Owner/Admin on the Expo account; the OAuth/app
   consents are the owner's), then project settings → GitHub → **connect the repository** with
   base directory `apps/mobile` (monorepo — settable globally and per build).
4. Any build (including the bootstrap one's repeats or updated APKs): dashboard Builds page →
   **Build from GitHub** → Git ref `arena/93c462e8-catercube`, Platform **Android**, Profile
   **pilot-android**, Base directory `apps/mobile` → **Build**.
5. `versionCode` note: `autoIncrement` is `false` (boolean per the eas-cli 28.2.0 schema; the `"versionCode"` string was rejected in run `48688288641`) with
   `cli.appVersionSource: "local"`; GitHub-initiated builds cannot write the bump back to the
   repo, so **before each additional build**, bump `android.versionCode` in
   `apps/mobile/app.json` on the branch (agent task on request; first build needs nothing).
6. `eas.json` prerequisite applied: profiles used with GitHub must specify the builder `image`
   — `android.image: "latest"` added to `pilot-android` only (production profile untouched;
   suite re-run green).

### 5d. Installed-APK source reconciliation (recorded 2026-12-14; no build performed)

The owner's Android screenshots (11 files) were matched against the repository history to answer
"which source is actually installed?":

| Fact | Value |
| --- | --- |
| Installed APK | = **V1 record above**: EAS build `c240dde7-751e-44e5-8db7-7a1450db2578`, versionName `0.2.0`, versionCode `2`, source SHA `d13be84a8e51f3a87356fc1a7cddb30134e30304`, APK sha256 `41b6e267282d1ac570c9184921821a0c87347139a95e871bdd8d05ab120850a9` |
| Screenshot content | The welcome gate, plan wizard and equipment-return screens visible in the uploads match source states at or before `d13be84` (introduced by `075a41c` welcome gate, `5bbf5dc` plan wizard, `26da312` equipment return — all ancestors of `d13be84`) |
| This checkout | `c3928c3` + the V1 usability remediation (D-030) — a **strict superset** of `d13be84` (the intervening commits are `123b057`, `c6743bf` (V2-A), `9299e5d`, `c3928c3`) |
| Conclusion | The installed APK **lacks V2-A and the usability remediation**. Nothing on the device can be cited as evidence for the remediation's behavior. |
| Owner device findings (installed APK) | Observed by the owner on the installed V1 APK: **event creation was hard to discover; the role/task flow was unclear; the equipment return/damage controls were confusing and wrapped; Android hardware Back exited unexpectedly in-app.** Offline use of the demo journey is **owner-reported, not independently verified** (no device/emulator in this sandbox). |
| Remediation status | The fixes (`47ea69c`, `D-030`) are **not in the installed APK and not yet verified on-device**. Static renders and logic tests do **not** verify physical-device Back, TalkBack, text scaling, gestures, or a rebuilt APK — those are owner/device checks on the next authorized install. |
| Next build | **A versionCode-3 remediation build is AUTHORIZED BUT NOT YET BUILT.** `android.versionCode` is bumped to **3** in PR #2 (package version stays `0.2.0` — the milestone is not encoded in the package version, per §7). No build ID, source SHA, or checksum exists yet and none is claimed. The PR merge and the single build trigger belong to the `arena/93c462e8-catercube` branch (the EAS workflow only fires on that branch's pushes); this PR branch does not trigger builds. |

Left-edge floating widget: the app source contains no `position:'absolute'`, `zIndex` or
`elevation` anywhere (guard-tested absent in `signin-hygiene.test.ts`), so the floating controls
in the owner's screenshots are judged to be **OS/Chrome system overlays, not app UI** — source
evidence only; a clean device screenshot at the same screen would confirm it if it ever recurs.

## 6. Install / update instructions (testers — mirrored in the tester guide)

- **Install:** open the build link on the Android phone → download the APK → accept the
  "install unknown apps" prompt for the browser/email app used → install → open CaterCube. No
  account, no code, no network needed.
- **Update:** install the newer APK over the old one (same package, higher `versionCode`) — settings
  and nothing-else persist; demo data is local and disposable. If an update refuses, uninstall and
  reinstall (no real data can be lost — there is no backend).
- **Requirements:** Android 8.0+ (per Expo SDK 58 default `minSdkVersion`), ~50 MB free space.

## 7. Pending items (honest list)

- **versionCode-3 remediation build (PR #2): DELIVERED.** The full record is in the section
  above (GitHub Actions run `49950854978`; EAS build `898a6b48-a687-4fee-b6d0-7d8901ac89f2`
  FINISHED; versionName 0.2.0 / versionCode 3; source `da5df7a`; APK sha256 `df5fab7f...1314`).
  Device checks - the four remediation fixes and the versionCode 2 -> 3 upgrade path - remain
  untested until performed. No further build is authorized.

- **STANDING GATE for ANY future APK (owner directive, current round): a new APK requires the
  owner's SEPARATE approval; before any such build, require a versionCode GREATER THAN 3 and a
  recorded, reviewed candidate SHA.** The candidate SHA is recorded here (or in the triggering
  record) and reviewed before the build runs; versionCode 4+ only; no auto-build from a docs or
  ordinary push (the push-triggered gated run is cancelled unapproved unless it IS the authorized
  candidate); ask first on any retry; stop on payment/upgrade prompts.

- **versionCode-4 BUILD: AUTHORIZED BY THE OWNER AND DELIVERED.** The recorded candidate
  (`21eba772cef8060e0f252448184b8b5dfe8cba32`) was authorized, the previously cancelled run was
  resumed (no new commits), the owner approved the gate, and the build FINISHED: EAS build
  `40de354f-52b4-45c9-887e-af076a1e0a59`, versionName 0.2.0 / versionCode 4, APK sha256
  `8644ef3f...e2a4` - full record in the section above. Not submitted, not released. Device
  checks (incl. the versionCode 3 -> 4 upgrade path) remain untested until performed. No further
  build is authorized; the standing gate (owner approval + versionCode > current + reviewed
  candidate SHA) applies to any future APK.

- **Round-4 gate (owner instruction, standing):** the redesigned first screen ships only after the
  owner SEES the renders (`.rendercheck/out/firstjourney-*.html`) and approves visually — then at
  most ONE EAS build (pilot profile, versionCode 2) via the existing reviewer-gated Actions flow.
  A failed build is reported + diagnosed WITHOUT any retry; a second attempt or paid upgrade needs
  the owner's explicit go-ahead first.

- **Distribution gate (owner instruction 2026-12-06): the APK stays unshared until ALL of these
  are complete — (1) the EAS build Finished — pending the owner environment/secret/approval;
  (2) the redacted Gitleaks scan run — DONE via CI (run `48675577736`: one finding, the
  documented planted control, classified; no undocumented findings); (3) the APK checksum
  recorded — computed in the build run's summary when the build finishes; (4) the
  physical-device smoke test done — pending.** The APK and its download URL are never placed in
  GitHub artifacts or logs (public repository); the build-page link/QR must not be forwarded to
  testers before the gate clears.
- **APK production itself is pending the owner's EAS build** (dashboard path §5b — the owner's
  account actions; not possible from this sandbox). Everything up to that point is committed and
  verified.
- **Physical-device verification is pending** — no Android device exists in this sandbox; the task
  requirement is recorded and must be executed by the owner/testers. Never claimed as done.
- **Store submission:** none, by decision. iOS: out of scope for this pilot.
- After the pilot: resume the standard MVP roadmap unchanged.
