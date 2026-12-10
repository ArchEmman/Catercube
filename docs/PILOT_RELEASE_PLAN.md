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
| `autoIncrement` | `versionCode` | Update installs over the previous pilot build (`app.json` starts at `versionCode: 1`) |
| `EXPO_PUBLIC_DEPLOYMENT` | `preview` | Labels the build a sandbox so the demo gate may open |
| `EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED` | `true` | The only sign-in surface: the synthetic demo chooser |
| `EXPO_PUBLIC_SUPABASE_AUTH_ENABLED` | `false` | Supabase auth explicitly off — real sign-in unreachable |
| Supabase URL / publishable key | **absent** | No endpoint, no key, nothing provider-shaped is bundled |

- **Package:** `com.catercube.pilot` · **Version:** `0.1.0` · **versionCode:** `1` (auto-increments per build).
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

**APK record (to be filled from the EAS build record/artifacts — deliberately blank here, never
fabricated):** version `0.1.0` · versionCode `<from EAS>` · profile `pilot-android` · source SHA
`<EAS-reported commit>` · SHA-256 `<sha256sum output>`.

### 5a. Agent-run CI path — audited, REPLACED, and PARKED (2026-12-06 owner instruction; no EXPO_TOKEN requested)

Per the owner's instruction the workspace was checked directly: `eas whoami` (eas-cli 28.2.0)
returns **"Not logged in"** — no stored Expo credentials exist anywhere in the sandbox — and
connection probes show the sandbox cannot reach `api.expo.dev`, `expo.dev`, or
`eas-build.expo.dev` at all. The owner then directed: **do not ask for an `EXPO_TOKEN` yet**;
audit and replace the workflow before any use; remove automatic commits/pushes; scope any token
to only the required CLI steps; restrict execution to the approved branch; fetch artifacts by an
explicit build ID. All four audit fixes are applied in the replaced
`.github/workflows/eas-pilot-android.yml` (commit `a07e1db`):

1. **No automatic branch commits/pushes** — the `eas init` commit-back step is removed entirely;
   `eas init` runs on the ephemeral runner only, and the project ID is carried in the repository
   **variable** `EXPO_PROJECT_ID` (non-secret) instead of being committed.
2. **Token scoping** — if authorization ever happens, `EXPO_TOKEN` is injected **only** into the
   EAS CLI steps that need it (never job-wide, never printed; a presence-check step reports only
   present/absent). Honest note: Expo access tokens are account-wide — this is injection
   discipline, not a reduced-permission token.
3. **Branch restriction** — a guard step refuses any ref other than `arena/93c462e8-catercube`;
   a `concurrency` group serialises runs; permissions reduced to `contents: read`.
4. **Explicit build IDs only** — the build ID comes from THIS run's own `eas build --json`
   submission (or the `build_id` dispatch input in status mode, which is required there);
   records/artifacts are fetched via an **exact-ID equality filter** over `eas build:list
   --json` (eas-cli 28.2.0 has no `build:get` command) — never "latest".

**Dispatchability verdict (verified empirically 2026-12-06): NOT dispatchable without changing
main.** The default-branch workflow inventory contains only `ci.yml` (`total_count: 1`), and both
dispatch attempts from the feature branch — `gh workflow run eas-pilot-android.yml --ref
arena/93c462e8-catercube` and the raw `POST /actions/workflows/…/dispatches` API — returned
**HTTP 404**: GitHub's dispatch API resolves the workflow file from the default branch only.
The workflow therefore stays **parked and dispatch-only**; using it would require the file to
land on `main` (an owner decision, and an `EXPO_TOKEN` secret) — neither is requested. The
dashboard path below is the owner path and needs no token.

### 5b. Expo dashboard path — VERIFIED capable of building the connected feature branch directly (docs re-read 2026-12-06)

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
5. `versionCode` note: the profile uses `autoIncrement: versionCode` with
   `cli.appVersionSource: "local"`; GitHub-initiated builds cannot write the bump back to the
   repo, so **before each additional build**, bump `android.versionCode` in
   `apps/mobile/app.json` on the branch (agent task on request; first build needs nothing).
6. `eas.json` prerequisite applied: profiles used with GitHub must specify the builder `image`
   — `android.image: "latest"` added to `pilot-android` only (production profile untouched;
   suite re-run green).

## 6. Install / update instructions (testers — mirrored in the tester guide)

- **Install:** open the build link on the Android phone → download the APK → accept the
  "install unknown apps" prompt for the browser/email app used → install → open CaterCube. No
  account, no code, no network needed.
- **Update:** install the newer APK over the old one (same package, higher `versionCode`) — settings
  and nothing-else persist; demo data is local and disposable. If an update refuses, uninstall and
  reinstall (no real data can be lost — there is no backend).
- **Requirements:** Android 8.0+ (per Expo SDK 58 default `minSdkVersion`), ~50 MB free space.

## 7. Pending items (honest list)

- **Distribution gate (owner instruction 2026-12-06): the APK stays unshared until ALL of these
  are complete — (1) the EAS build Finished, (2) the redacted Gitleaks scan run, (3) the APK
  checksum recorded, (4) the physical-device smoke test done.** Workflow artifacts are visible
  only to repository collaborators; the build-page link/QR must not be forwarded to testers
  before the gate clears.
- **APK production itself is pending the owner's EAS build** (dashboard path §5b — the owner's
  account actions; not possible from this sandbox). Everything up to that point is committed and
  verified.
- **Physical-device verification is pending** — no Android device exists in this sandbox; the task
  requirement is recorded and must be executed by the owner/testers. Never claimed as done.
- **Store submission:** none, by decision. iOS: out of scope for this pilot.
- After the pilot: resume the standard MVP roadmap unchanged.
