# Closed 10-person installable pilot — delivery plan

## Current owner update (2026-12-04)
The owner has reset delivery into four cumulative versions; the existing APK is Version 0 and excluded. Version 1 (25%) is the next distinct private synthetic showcase APK; Version 2 is 50%, Version 3 is 75%, and Version 4 is the complete approved Android+iOS MVP, submission-ready after owner-side requirements. Follow `docs/VERSION_PLAN.md` and D-029 as the scope authority. V1 remains non-binding/local-only and must not claim real accounts, booking, payments, vendors, or fulfillment. This docs-only checkout has no app source; use the existing code-bearing session/worktree for implementation.

## Owner goal and release definition
The owner wants a usable CaterCube build available to a closed group of about 10 people by the 25th of this month, without a public Google Play or Apple App Store launch. This is a **private usability/demo build**, not a completed product, public release, or live catering service.

## Recommended first release
**Android-only, privately distributed APK; demo/sandbox-only; synthetic data; no real account or live service.** The owner explicitly confirmed that Android-only is appropriate for this first pilot. The main product goal remains a complete standard MVP for Android and iOS over the following two-plus months; the private APK is only an early learning checkpoint, not MVP completion. Public app-store launch remains reserved for later final versions. The owner agreed that Android-only is the right focus for this first pilot. This is the shortest safe path that lets ten people install the app directly. This decision applies only to the pilot; the complete standard MVP remains intended for both Android and iOS.

Use the existing mobile `demo_only` mode, not the provider mode:
- Enable synthetic demo identities only in a clearly marked Preview/internal build; keep provider auth disabled in this build.
- Use the existing on-device seeded demo state and local lifecycle interactions. Each device is independent; no shared bookings or cross-device sync. State resets to fixtures when the app restarts unless code inspection/test shows otherwise.
- Keep real booking creation, real authentication, email delivery, payments, admin functions, vendor verification, SMS, and live operations unavailable/locked.
- Display an unmistakable synthetic/sandbox notice and no-live-service/payment message.
- No real customer, staff, vendor, event, address, allergy, payment, or contact data in the build or feedback form. Do not present synthetic vendors, estimates, or event status as real.

This is a conscious small pilot scope, not a shortcut to operational launch. Supabase email OTP remains the future Preview-auth direction (D-024); the current built-in email sender limits and unresolved subject-to-Principal enrollment mean it is not the path for this first ten-person offline/demo cohort. A custom domain is not needed for the demo APK; it remains useful for later email delivery setup.

**Tool check in the current docs workspace:** `gitleaks`, `zap.sh`, `k6`, `grafana`, and `eas` CLIs were not found; the code session must check its own environment. This is not evidence that security/performance/build tooling ran.

## Historical build-budget notes (deferred; not a current milestone)
The owner uses a **free Expo account**; a paid Expo account/upgrade is not planned. Expo EAS cloud APK builds are limited on the free tier, so each attempt—including failed attempts—must be treated as consuming scarce allowance. Do not use EAS builds to iterate on UI.

For the redesign and feature expansion, first use source-level tests and native render/screenshot checks to refine the experience, inspect the result with the owner, and resolve visible issues before the release-candidate build. Plan **one** EAS attempt for the visually reviewed candidate. If it fails, capture the error, diagnose and verify fixes without another cloud build, then ask the owner before retrying. Check actual remaining allowance in the Expo account when available; do not guess a quota number or approve charges/upgrades. This gate complements, rather than replaces, the pilot release/security/device checks.

## Owner-directed feature expansion for the deadline showcase
The owner wants more than the first welcome/role-picker polish: deliver a working, product-shaped demonstration of the catering journey. The recommended bounded vertical slice is:
1. A host can configure a **synthetic local event** (date/venue/guest count using clearly fake sample details), explore sample caterer menus, select dishes/customizations, and review ingredient/allergen information.
2. A transparent quote recalculates from the selected menu and guest count using the existing pilot estimate rules; it remains illustrative and non-binding, with no checkout or payment.
3. The host can review a **simulated request preview** and see an honest local status/timeline; nothing is submitted to a server or promised to a real caterer.
4. Role switching lets the tester continue the same local story through existing vendor acknowledgement/acceptance, field checklist/stage steps, equipment return, and supervisor closeout where core transitions permit it.

This is a target for inspection and prioritization, not a requirement to scaffold all four as disconnected screens. Inspect current code first: reuse complete flows already present, select the smallest coherent missing slice, and do not duplicate existing features. Add only synthetic data, mark all estimates/statuses as preview/simulated, and keep allergy information clearly fictional and non-medical. No real auth, vendor verification, order fulfilment, cross-device persistence, external communication, payments, or Production behavior is authorized. Tests must prove recalculation, validation, role-scoped transitions, local-only operation, and honest copy.

## What is available vs locked

**Available for guided feedback:**
- Select a clearly synthetic client, vendor, field-worker, or supervisor role (no admin identity).
- Explore the seeded caterer/booking views and the existing sandbox quote estimator.
- Exercise only local, clearly simulated booking/safety workflow actions already implemented in the app.
- Switch roles and observe the synthetic state reset/transition behavior.

**Locked/not represented as real:**
- Real sign-up/sign-in, persistent accounts, server-resolved staff roles, and account recovery.
- Creating or accepting an actual customer order, confirming service capacity, dispatch or real delivery.
- Real checkout, charges, deposits, refunds, payouts, or invoices.
- Admin queue, vendor verification, sandbox reset, external messaging, live notifications, and cross-device synchronization.

## Critical technical findings from code-branch inspection (Session 27 SHA)
- `apps/mobile/app.json` already has app name, version `0.1.0`, Android package and iOS bundle identifiers, and feature flags disabling live payments/call recording/video/GPS.
- No `eas.json` or app build profile was found in the code-branch tree at SHA `8af04eae68ddb24ff4375867ebc58d50f3e5c001`.
- The demo chooser is a distinct auth mode, and the current `App.tsx` keeps demo state in local React state using seeded fixtures and core transition helpers. Do not configure the demo build with real provider auth.
- The server store is process-local/in-memory and not durable across server restarts or instances. Therefore this pilot must not promise shared data or use Vercel Preview fixtures as a multi-user system. The local-only demo avoids that dependency.
- Vercel Preview SSO is configured, but signed-out challenge behavior is unverified. Do not put a protected Preview API dependency in the installable demo.

## Historical delivery sequence (deferred while feature work continues)

### Engineering — next code session (critical path)
1. Reconcile code branch at the latest SHA and inspect `App.tsx`, `signin-runtime.ts`, `sandbox-gate.ts`, `app.json`, scripts, and tests.
2. Add an explicit internal-pilot build profile (likely Expo EAS internal APK; confirm current Expo docs/toolchain and account constraints before relying on it). Bake only public flags: demo identities true, provider auth false, deployment label Preview. No API secret, production URL, or provider credential in the bundle.
3. Add/strengthen a release-mode gate test proving the intended demo mode is selected, provider sign-in cannot appear, admin stays absent, and no network/API request is made by the local demo flow.
4. Confirm product copy accurately says synthetic/local/demo; ensure payments, email OTP, online create and admin functions are unavailable. Do not disable existing demo actions unless a test shows they are misleading or unsafe.
5. Run full tests/typecheck/build, Gitleaks scan if the binary is available, and render the demo states. Add a 1-device clean-install smoke checklist.
6. Prepare the signed Android APK and a non-public distribution link. Keep build-to-commit SHA, version, SHA-256 checksum, build profile and test evidence. Never use Production env or store submission.

### Owner — needed for installation/distribution
- Confirm the ten pilot participants can use Android phones; if not, identify iPhone count now so signing/distribution can be planned.
- If using EAS cloud builds, the owner signs into/controls the Expo account and approves the internal build. Never send account credentials or 2FA codes in chat. If the owner prefers, engineering may prepare a local Android build path instead.
- Share the APK only with the named/closed cohort using a private channel; Android may show a sideload confirmation. Do not post a public download link.
- Collect feedback without asking testers to submit real personal/event/payment information. Assign one person to receive bug reports and provide the build version/device/steps.

## New uploaded quality skills applied to this release
- **Gitleaks:** before producing the APK, scan working/staged source with redacted output; audit embedded build configuration/artifact for credentials. If Gitleaks is unavailable, explicitly report that, do not claim pass.
- **OWASP ZAP:** not applicable to an offline/local demo APK with no reachable API. If any server endpoint is used, scan only an isolated authorized local target with synthetic data; no public Preview/Production scan.
- **k6:** not applicable to offline local demo behavior. If a server is introduced, first run one VU, then a bounded test no larger than the intended cohort, against isolated local/staging only; no load against auth/email providers or shared Preview.
- **Sentry:** do not add or connect Sentry for this small private cohort absent approval/privacy review. Use a private manual issue log with no sensitive data. If Sentry is later selected, scrub tokens, emails, event/health/allergy data, addresses and payment identifiers.
- **Grafana:** no Grafana deployment is justified for ten offline testers. Keep a manual test/issue count; if later provisioned, use low-cardinality aggregate telemetry and dashboards-as-code without user identifiers.

## Historical runner preflight findings (Session 28; revisit only if/when delivery work resumes)
The code branch's Session-28 commit is `33f845069e2ed6c334fcc27d97bd06a326e1b685` (CI `48630165170` passed). A read-only GitHub Actions inventory currently lists only `.github/workflows/ci.yml`; `.github/workflows/eas-pilot-android.yml` exists on the code branch but is absent from `main` (GitHub's default branch). Therefore do **not** assume the new `workflow_dispatch` job is currently triggerable: dispatchable workflows must be registered on the default branch. No main-branch change is authorized in this session.

Security review of the proposed workflow found additional changes needed before anyone stores an Expo token:
- `EXPO_TOKEN` is job-scoped, making it available to every step, including package installation and third-party actions. Scope it only to the EAS-authenticated CLI steps.
- It grants `contents: write` and automatically commits/pushes the Expo project link to `${GITHUB_REF_NAME}`. This is broader than needed and can also trigger the repo's Vercel Git integration. Do not auto-push or mutate arbitrary refs from this workflow.
- The workflow has no hard allowlist for the intended branch and no protected GitHub Environment/reviewer gate for the Expo credential.
- The `status` path selects the newest build rather than requiring the specific EAS build ID, risking retrieval of the wrong artifact.

**Historical decision:** No credential was configured or used. If delivery work is resumed later, re-review the workflow security findings before any action; this is not part of current feature development.

## Tester handoff materials
Drafted on the docs branch; these are templates, not yet tied to a real build or support channel:
- `docs/pilot/TESTER_GUIDE.md` — private sideload safety, synthetic-data limits, feedback and removal guidance.
- `docs/pilot/FEEDBACK_TEMPLATE.md` — usability/defect capture with explicit personal-data exclusions.

Before distribution, the owner must supply the private download channel, release-specific SHA-256/version note and a support contact; none is fabricated here.

## Deferred pilot distribution checklist (revisit after the owner says feature work is ready)
- [ ] Approved scope remains demo-only, invite-only and Android-first; tester device OS/count confirmed.
- [ ] Clean release build launches without Metro/dev server and has a version/build identifier.
- [ ] No provider auth, email/OTP screen, real backend/API, Production URL/config, credentials or admin principal is included.
- [ ] Demo disclaimer is visible and persistent; all listings/quotes/statuses are clearly synthetic and non-binding.
- [ ] On-device local demo journeys for supported roles work; actions are deterministic and reset behavior is understood.
- [ ] Disabled/locked features do not appear functional; payment and live service claims are absent.
- [ ] Automated tests, strict typecheck and relevant build pass; exact results recorded.
- [ ] Gitleaks check performed or explicitly marked unavailable; no secret is in source or artifact.
- [ ] Render/accessibility review covers key states, narrow Android screens, touch targets, contrast, text scaling and screen-reader labels where tools allow.
- [ ] One physical Android install/update smoke test passes; native gaps and devices tested are recorded.
- [ ] APK checksum, source SHA, version, install steps, known limitations, feedback contact and rollback/takedown action documented.
- [ ] No Play Store/App Store publication, Production deployment, real OTP/email, payment, or shared Preview API use occurred.

## Do not expand this milestone
Do not add real auth directory, durable shared database, live payments, push/email, admin access, broad marketplace catalog, **server-submitted/real booking creation**, or store-ready legal/compliance claims to hit the deadline. Those belong to later gates. D-028 permits only a bounded **local synthetic event/request preview** that never leaves the device and is clearly non-binding. If the owner later expects real accounts, server-shared bookings, or fulfilment, this plan no longer applies: durable persistence, enrolled identities, privacy/operations policies, and a separate staging environment become release blockers and the scope/deadline must be re-estimated.
