# CaterCube testing, review, and release workflow

**Owner intent captured:** Android and iOS are the main goal. Do not require buying a customer website domain. The owner does not want to uninstall/reinstall the app for every code change. This plan uses multiple test rings and distinguishes mobile binaries from web previews.

## Current Vercel status (checked 2026-12-04)
Vercel project `catercube` is linked to `ArchEmman/Catercube`; `main` remains its Production Branch. The active docs-only checkout `arena/e4382f25-catercube` is not the application source. A separate code-bearing branch, `arena/93c462e8-catercube`, has a READY Vercel Preview at commit `9f35eaa452512712005221a68c46d12f15c87a9f`: `https://catercube-590xkwdki-surexend.vercel.app`. Vercel OIDC metadata identifies the environment as `preview`, and the branch preview alias is assigned. SSO protection is configured as `all_except_custom_domains`; configuration is known, but an independent unauthenticated browser challenge is not recorded as verified. The preview-scoped sandbox variables are attached; the secret value must never be retrieved or documented. Keep Production separate and do not promote this Preview without explicit owner approval.

## Recommended product surface
- **Customer/vendor/field team:** one cross-platform Android/iOS app is the recommended MVP to reduce duplicated implementation and let the same product team iterate quickly. It should have separated role journeys/navigation and server-side authorization; not every role sees every screen or record. If research shows vendor/field operations need radically different workflows or a release/security boundary, split a role-specific app later rather than duplicate too early.
- **Admin/operations:** a separate responsive, authenticated web console is recommended, because operations need dense queues, assignment tables, filters, audit views and multi-record workflows that are more efficient on desktop/tablet. It is not a public marketing website. Restrict privileged operations with MFA/strong authentication, least-privilege roles and audit logs.
- **Domain:** no purchased domain is required for development, previews, or an initial internal pilot. Vercel can assign a generated `*.vercel.app` URL for admin previews and an initial stable deployment; add a custom domain only if/when there is a business need. Avoid exposing admin without authentication. The mobile app connects to environment-specific API URLs, not localhost. Before public store submission, create stable, publicly accessible privacy/support/legal pages (they can initially use the generated Vercel URL if it is stable and owner-approved); verify exact Apple/Google requirements against their current official guidance. A website domain is separate from Apple/Google developer accounts and is not a substitute for them.

## Environment and promotion model
Keep data and credentials separate. Do not point test builds at production.

| Ring | Purpose | How changes arrive | Data / payments |
|---|---|---|---|
| Local development | Fast daily engineering | Hot reload/fast refresh for app code; local admin/backend or test service | Synthetic fixtures, no real PII, provider sandbox only |
| PR / preview | Review proposed admin UX and API changes safely | A separate Vercel preview URL per change; automated CI checks; mobile simulator screenshots/videos attached to the change | Isolated preview/staging data only; no production secrets |
| Device QA / staging | Validate installed iOS/Android builds and integrated behavior | Internal development/QA builds, plus an approved OTA update channel for eligible JS/assets changes only; native changes require a new binary | Dedicated staging backend and provider sandbox; fake payment cards/test phone numbers per provider instructions |
| Internal beta | Product owner, staff and invited testers validate a release candidate | Apple TestFlight and Google Play internal/closed testing tracks distribute updates to the installed app; testers update in place, not uninstall/reinstall | Staging or tightly controlled pre-production; no unapproved real transactions |
| Production | Public customer use | Store-approved signed release with staged rollout and monitored promotion/rollback plan | Live contracted providers and approved production policies only |

### No repeated uninstall/install loop
- During normal development, engineers use fast refresh on a simulator or an installed development build connected to the development environment. The tester does not need to uninstall for each JavaScript/UI iteration.
- An OTA system such as Expo Updates may be used for eligible JavaScript/assets changes after implementing channel separation, rollback, compatibility checks and store-policy review. OTA must never be used to bypass required native/store review; changes to native modules, permissions, SDKs, config/plugins, signing, app identifiers or platform capabilities need a newly built binary.
- For shared QA, distribute app updates through TestFlight and Play testing tracks; installed builds update in place. A versioned update is expected, not an uninstall/reinstall. Reinstall only for a documented clean-install/migration/permission test or if the platform requires it.
- Admin web preview changes are reviewed at a preview URL and only affect production when deliberately promoted. Mobile app code changes do not instantly modify users' installed binaries unless an approved compatible OTA release is explicitly deployed.

## Test stages

### 1. Fast feedback (every code slice)
- Format/lint, strict typecheck, unit tests, schema/business-rule tests.
- UI/component tests for loading/empty/success/error states, role-specific navigation, forms and validation.
- API authorization tests: allowed and denied actors, cross-vendor/client access, lifecycle transition guards.
- Mobile fast refresh or browser preview; inspect at representative viewport sizes. Accessibility lint/automated checks as a smoke test.

### 2. Integration tests (CI and staging)
- Local/isolated backend integration with synthetic users and database migrations.
- Booking creation, price snapshot, vendor decision, operations assignment, pickup/arrival/serving/return, supervisor closeout, refund/cancel/complaint, audit history.
- Allergy: vendor acknowledgement and field-team read-confirmation; stale/changed instruction conflicts; refusal/escalation; ensure customer-safe, non-medical language.
- Payment provider sandbox: signed webhook verification, amount/currency/order binding, idempotency, duplicate/out-of-order/replayed event, refund/reconciliation. Never use a fake client-side response as payment proof.
- Upload permissions, invalid/oversized files, private media access, expiry, retry/offline behavior and deletion/retention policy tests.
- Push/SMS/call/mapping adapters use mocks or provider test environments; do not send real messages/calls or leak real data.

### 3. Browser and device QA
- Admin console on supported desktop and tablet sizes, keyboard-only flow, role access, empty/error states, tables, filters, export/confirmation, audit logs.
- Android emulator and iOS simulator, then representative physical Android and iPhone before release. Test fresh install, update-in-place, notification permission, safe areas, keyboard, camera/photo permission if used, offline/slow network, large text, screen reader/VoiceOver/TalkBack basics, portrait/landscape and session expiration.
- Validate gestures/notifications/deep links/platform behavior on real target devices when relevant; a browser screenshot is not proof of native behavior.
- Test at least one low-memory/older supported Android profile. Track crashes, startup time and network retries.

### 4. Human acceptance and operational rehearsal
Use a small owner/staff/test-vendor group with non-production listings and synthetic events. Walk the whole core loop, including an allergy alert, missed vendor response, late vehicle, unavailable network, damaged/missing utensils, cancellation, refund request, complaint and emergency escalation. Collect actionable feedback. Verify training, support ownership and on-call contact before a public pilot.

### 5. Store candidate / release
- Freeze release-candidate scope, create signed versioned builds from a reviewed/tagged source state, run regression/security/accessibility checks and save a build-to-commit record.
- Submit to Play internal testing and TestFlight first. Test reviewers' flows and app declarations, monitor crash/error metrics, and fix through a new build or approved update channel.
- Use staged rollout after review; monitor crash-free sessions, payment reconciliation, order failures, privacy incidents, support contacts and operational safety. Keep feature flags and a rollback/disable strategy.
- Do not call a release “published” until each store confirms the version is live.

## Helpful testing tools (choose after stack ADR)
If Expo/React Native is selected: use Expo development builds (not rely on Expo Go for native integrations); use iOS Simulator and Android Emulator, Playwright for admin browser flows, and evaluate Maestro or Detox for native end-to-end automation. Use EAS Build/Submit/Update only if the owner accepts its cost, service terms, secrets flow and architecture; equivalent local CI/signing workflows are valid. For web admin, choose browser automation compatible with the selected framework. Pin tools and document setup. Do not install a testing provider until compatibility and credentials/cost are checked.

## Owner review cadence
For every meaningful user-facing slice, provide a small review pack: what changed, preview URL (admin where applicable), simulator/device/screenshots or short recording with synthetic data, exact acceptance checks, known gaps, and a question only if owner judgment is needed. No custom domain or public customer site needed to review early app builds. The owner can inspect preview/development links and TestFlight/Play internal builds step by step, then approve a release candidate.

## Closed ten-person installable pilot (owner-directed target: by the 25th)
This is a separate ring from internal store testing and from Production. The owner confirmed an Android-only private APK for approximately ten invited testers; no public Play Store/App Store listing. Scope is the existing local synthetic demo mode: no real auth/email, no real event/customer data, no shared server persistence, no charges, no live operations. Mark all fixtures and estimates synthetic; each device is independent. This small release does not replace the complete standard Android+iOS MVP, which remains the main goal over the following two-plus months. See `docs/PILOT_RELEASE_PLAN.md`.

Release evidence for this small cohort: version/source-SHA/checksum record; signed APK launches without Metro; fresh install and update check on physical Android; demo roles and local flows tested; payment/auth/admin/live-service controls absent or clearly unavailable; Gitleaks result (or explicit tool-unavailable note); tester install/feedback/support instructions and rollback/takedown owner. If any tester requires iOS, stop and plan the separate Apple signing/device enrollment path before promising that person a build.

Use the new local skill notes: Gitleaks before producing the artifact; ZAP and k6 only if the build includes a reachable server, and then only against authorized isolated local targets (1-VU smoke before any bounded cohort load). An offline demo does not require DAST/load testing. Do not provision Sentry/Grafana for this small private cohort without a justified privacy/cost decision; a sanitized manual issue log is enough initially. Never send data to provider APIs as a test.

## Store and account boundary
The owner will eventually need their own Apple Developer and Google Play Console accounts, legal/business verification as required, signing identity/control, store policy declarations, provider contracts and final release approval. Do not request their passwords, private keys, access tokens or 2FA in chat. Prepare a checklist and guide them through secure account-side actions; agent must not fabricate or impersonate the owner.
