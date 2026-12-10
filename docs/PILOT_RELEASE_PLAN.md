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

### 5a. Agent-run CI path (prepared 2026-12-06 — awaiting the owner's single authorization)

Per the owner's instruction the workspace was checked directly: `eas whoami` (eas-cli 28.2.0)
returns **"Not logged in"** — no stored Expo credentials exist anywhere in the sandbox — and
connection probes show the sandbox cannot reach `api.expo.dev`, `expo.dev`, or
`eas-build.expo.dev` at all, so the build cannot execute from the sandbox's own network even
after authorization. The prepared executor is therefore a **dispatch-only GitHub Actions
workflow** (`.github/workflows/eas-pilot-android.yml`, eas-cli pinned to the verified 28.2.0):
GitHub-hosted runners can reach Expo, and the agent triggers and monitors runs from the sandbox
via `gh` — the owner never runs build commands.

The workflow automates exactly the runbook above: fails fast if the authorization is missing →
`eas init` project linking on the first run (committed back to the branch) → `eas build
--platform android --profile pilot-android --non-interactive` (waits for the EAS cloud build) →
fetches the build record (status, appVersion, versionCode, gitCommitHash, buildUrl) → downloads
the APK and computes its SHA-256 → uploads the record and APK as run artifacts for the release
identity below. A `status` mode re-polls an in-flight build and fetches the APK when it finishes
(free-plan queue: 45–90+ minutes; the job allows 180).

**The owner's single account action (both halves happen in Expo's and GitHub's own web
interfaces — never in chat, never pasted to the agent):**

1. Sign in at `https://expo.dev` (free account if none exists yet) → **Settings → Access
   Tokens → Create token** and copy it.
2. Open `https://github.com/ArchEmman/Catercube/settings/secrets/actions` → **New repository
   secret** → Name `EXPO_TOKEN`, paste the token, save.

After that the agent runs the workflow in `build` mode, monitors the run, and fills the APK
record below from the artifacts. **Keystore pause point:** EAS generates the Android keystore on
first build; if the non-interactive flow refuses to generate it, the agent pauses and the owner
generates it once in the Expo dashboard (project → Configuration → Android credentials →
Generate new keystore), then the agent re-runs. No credentials ever transit chat.

## 6. Install / update instructions (testers — mirrored in the tester guide)

- **Install:** open the build link on the Android phone → download the APK → accept the
  "install unknown apps" prompt for the browser/email app used → install → open CaterCube. No
  account, no code, no network needed.
- **Update:** install the newer APK over the old one (same package, higher `versionCode`) — settings
  and nothing-else persist; demo data is local and disposable. If an update refuses, uninstall and
  reinstall (no real data can be lost — there is no backend).
- **Requirements:** Android 8.0+ (per Expo SDK 58 default `minSdkVersion`), ~50 MB free space.

## 7. Pending items (honest list)

- **APK production itself is pending the owner's EAS build** (account + network — not possible from
  this sandbox; documented above). Everything up to that point is committed and verified.
- **Physical-device verification is pending** — no Android device exists in this sandbox; the task
  requirement is recorded and must be executed by the owner/testers. Never claimed as done.
- **Store submission:** none, by decision. iOS: out of scope for this pilot.
- After the pilot: resume the standard MVP roadmap unchanged.
