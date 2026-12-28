# CaterCube testing, review, and release workflow

**Owner intent captured:** Android and iOS are the main goal. Do not require buying a customer website domain. The owner does not want to uninstall/reinstall the app for every code change. This plan uses multiple test rings and distinguishes mobile binaries from web previews.

## Vercel deployment runbook (verified 2026-12-04, Session 4)

### Status — project exists, NOT yet deployed (updated 2026-12-04, Session 4b)
GitHub access is **now working**: project `catercube` was successfully created and linked to
`ArchEmman/Catercube` via the Vercel API in this session. The previous blocker
(`You need admin or write access to the repository "Catercube"`) no longer applies — the owner appears
to have granted the Vercel GitHub App repository access.

**Verified project state:**
| Setting | Value | Note |
| --- | --- | --- |
| Project ID | `prj_73GaE7Bi5kpvF9MbgJAGNEFiC1Hk` | team `team_FewPk7Botxz6kaJinA7fqOvC` |
| Git repo | `ArchEmman/Catercube` (repoId `1482289924`) | linked |
| Production Branch | `main` | **unchanged** |
| Root Directory | repository root (`rootDirectory: null`) | correct for this workspace monorepo (D-014) |
| Framework | `nextjs` | |
| Install Command | `npm ci --no-audit --no-fund` | |
| Build Command | `npm run build -w @catercube/core && npm run build -w @catercube/admin` | |
| Output Directory | `apps/admin/.next` | |
| `gitProviderOptions.createDeployments` | `disabled` | ⚠ **not a guarantee** — a push still triggered a deployment (see below) |
| Deployments | **0** | an unintended one was cancelled + deleted before READY; nothing has ever served |

> **⚠ Verified failure of the auto-deploy setting.** `createDeployments: "disabled"` was reported by
> `get_project` and `list_deployments` was empty, yet a subsequent `git push` **immediately created a
> deployment** from `arena/93c462e8-catercube`. It was observed in `INITIALIZING` with
> `target: "production"` (Vercel's internal default for a project's first deployment — the branch was
> **not** `main`; `link.productionBranch` stayed `main`). It was cancelled and deleted within seconds,
> never reached READY, `aliasAssigned` was `false`, and `catercube.vercel.app` returns `HTTP 000`.
> **Treat every push to this repo as potentially deployable.** The only reliable fences are owner-side:
> Settings → Git → **Ignored Build Step**, unlink the Git integration, or pause the project.

**Environment variables currently set:** `CATERCUBE_ALLOW_SANDBOX_AUTH=true`, type `plain`,
target **preview only** (not production).

**No push is needed to produce the preview.** The branch is already on GitHub at a commit that
contains all application code; the only unpushed work is documentation. An explicit
`create_deployment` against the existing pushed SHA avoids triggering the auto-deploy path entirely.

**Do not unlink the Git integration.** `api.vercel.com` is unreachable from the agent sandbox
(`HTTP 000`), so CLI and file-upload deployments are impossible; `create_deployment` needs a
`git_source`, which needs the link. Unlinking cannot be undone through the connector and would leave
no way to deploy. See D-016.

**Still required before a preview will work:** `CATERCUBE_SESSION_SECRET` — the owner must add this
personally (Vercel → Project → Settings → Environment Variables), **Preview** scope, type
**Sensitive**, value a freshly generated random string of **≥32 characters**. Do not post the value in
chat or commit it. Without it the deployment builds but sign-in returns HTTP 500 by design (D-015):
the signature check refuses to fall back to the publicly committed development secret.

### What "protected Preview" can and cannot mean (verified 2026-12-04)

The owner asked to confirm that `main` stays the production branch and that the CaterCube branch
deploys **only as a protected Preview**. The two halves have very different strength, and the
difference matters:

**`main` stays the Production Branch — confirmed, and it is harmless.**
| Fact | Value |
| --- | --- |
| GitHub default branch | `main` (unchanged; never modified) |
| Vercel `link.productionBranch` | `main` |
| `main` HEAD | `7fcb98d` "Initial commit" |
| Contents of `main` | `README.md` **only** — no `apps/admin`, no `vercel.json` |
| Production deployments ever | **0** (`hasDeployments: false`, `targets: {}`) |

So `main` cannot produce a working console even if something tried: there is no application there.
This is the strongest possible guarantee that a Production deployment would not expose the console.

**"Protected Preview" — only partly controllable, stated honestly.**
1. *Guaranteed: it cannot become Production by deploying it.* Only `main` is the Production Branch, so
   a build from `arena/93c462e8-catercube` is a preview regardless of labels.
2. *Guaranteed by the app:* every route sits behind authenticated sandbox sessions, and
   `/api/v1/session` publicly lists the synthetic principal ids, so "obscurity" is not part of the
   protection. `X-Robots-Tag: noindex, nofollow, noarchive` and `robots.txt: Disallow: /` are set.
3. *Guaranteed by Vercel:* the project has `ssoProtection.deploymentType =
   "all_except_custom_domains"`, so preview URLs require a Vercel account login and are not public.
   This relies on the **owner's** Vercel account, not on any collaborator setting.
4. *NOT guaranteed:* that a preview stays private *from every logged-in Vercel user with repo access*,
   and that no preview URL is ever shared outside the team. There is no per-deployment
   password/token gate available through the connector, and none should be invented.
5. *NOT verified:* the SSO gate's live behaviour. No deployment exists to test against, so treat
   `ssoProtection` as **configured but unproven** until a preview is up and returns an auth challenge.

**Practical rule:** do not put real client data, real phone numbers, or real photos in this project
until D-012 is resolved. The preview is a synthetic demo environment.

### ⛔ BLOCKED: this project cannot produce a git-based Preview (verified 2026-12-04)

Two deliberate attempts were made to create a Preview. **Both were labelled `production` by Vercel**
and were cancelled and deleted within seconds. Neither ever reached READY, neither was assigned an
alias, and every host returns `HTTP 000`.

| Attempt | git ref sent | Vercel `target` | `environment` | Outcome |
| --- | --- | --- | --- | --- |
| Push-triggered `dpl_FYdTsCVPKmWQCUSi6dMwD6DrY5i3` | `arena/93c462e8-catercube` | **production** | production | cancelled + deleted |
| Explicit `dpl_BWB96hgg1GWA7PVEeNF4Z7T3Kshj` | `15dcc864…` (SHA) | **production** | production | cancelled + deleted |

Both reported `isFirstBranchDeployment: true` and `aliasAssigned: false`. `list_deployments` is empty
again and `hasDeployments` is false.

**Root cause found — the repository's branches have unrelated histories:**
```
git merge-base origin/main origin/arena/93c462e8-catercube  ->  none
origin/main         7fcb98d "Initial commit"  (README.md only)
origin/arena/...    9a028f9 … 15dcc86         (the full application)
```
`main` is not an ancestor of the working branch; they share **no** common commit. So the branch is not
a descendant of the Production Branch at all.

**Most probable explanation (stated as hypothesis, not fact).** The project has never had a production
deployment and the working branch does not descend from `productionBranch`. Vercel therefore appears to
treat a build from this branch as the project's first/production-target deployment regardless of the
ref or `target` supplied. The connector offers no way to supply `target: "preview"` (the API rejects
that literal), so the documented "deploy the branch as a Preview" path is unavailable.

**Why this is now more dangerous than before.** Earlier, a mislabeled production build would have
failed authentication because no session secret existed (D-015). `CATERCUBE_SESSION_SECRET` is now
configured, so a completed production-target build would run **with working sandbox authentication**.
Do not keep firing deploy attempts to see what the label says.

**UPDATE (2026-12-04): the root cause has been addressed.** The owner directed a merge of
`origin/main` into the working branch with `--allow-unrelated-histories`. It applied with **no
conflicts** — `main`'s only file (`README.md`) is identical to ours — and changed only documentation.
`main` is now an ancestor of the branch (`git merge-base` → `7fcb98d`), so "the branch does not descend
from the Production Branch" is no longer true. Checks after the merge: typecheck 0 errors, 76/76 tests,
production build OK, 0 vulnerabilities.

**The push after the merge produced a deployment that did not build.** `dpl_ALAVqNQrDCvrDVWFY7GDUybr9a1Y`
(commit `c93261c`, ref `arena/93c462e8-catercube`) came back `readyState: "BLOCKED"` with
`errorMessage: "This deployment couldn't be built because the project was paused."` It was **never
built, never reached READY, and was never assigned an alias**. `catercube.vercel.app`, the deployment
hostname and the branch alias all return `HTTP 000`.

**Project state observed at that moment (owner activity, not the agent's):** `paused: true`,
`autoAssignCustomDomains: false`, and a `crons` block referencing a deployment id `dpl_8WaKo5pkaHqAzdAdPzKCNBUFCbgZ`
that the agent never created. The agent did not pause the project, disable custom domains, or create
cron jobs. This means the deployment classification question (D-017) is **still unproven** — a blocked
deployment reveals nothing about how a built one would be labelled.

`autoAssignCustomDomains: false` is in fact protective: it prevents a build from claiming the
`catercube-surexend.vercel.app` alias automatically. Keep it unless there is a deliberate reason to
change it.

**Do not retry `create_deployment` against this project repeatedly to see what the label says.**

### Safe paths, in order of preference
1. **Owner creates it in the Vercel dashboard** (recommended). The dashboard's *Deployments → Create
   Deployment* flow offers an explicit **Preview** target and a branch selector, which the API does not
   expose to the connector. Zero risk, uses the already-pushed `15dcc86`.
2. **Fix the history** so the branch descends from `main` (e.g. cherry-pick the application commits
   onto a branch from `main`, or fast-forward `main` when the owner approves). This also resolves the
   underlying repo-shape problem but changes branch topology — owner decision, and **not** to be done
   while a push can auto-deploy.
3. **Ask the owner to create a `staging` custom environment**, then deploy with
   `target: "staging"` — inherently non-production, but it is not a "Preview" in Vercel's model, so it
   needs explicit approval.

**Rejected:** re-sending `target: "preview"` (schema forbids it), deploying to a second project whose
production branch is the feature branch (confuses what "production" means), and unlink/re-link (cannot
re-link, and kills the only deploy route — D-016).

### Deploying the preview (explicit, never from `main`)
Deployments may occur automatically on push (proven above), so an explicit API call is the *controlled*
way to produce one, pinned to a branch and commit:

```
create_deployment {
  project: "prj_73GaE7Bi5kpvF9MbgJAGNEFiC1Hk",
  git_source: { type: "github", repoId: 1482289924, ref: "arena/93c462e8-catercube" },
  target: null            # omit "preview" — it is not an accepted value; null yields a preview
                            # because only `main` (the Production Branch) produces production
}
```

Guards before deploying: confirm the branch SHA matches the reviewed commit, confirm `target` is not
`production`, and confirm `CATERCUBE_SESSION_SECRET` is present in Preview scope. After deploying,
verify the deployment's git ref is the intended branch before sharing the URL. Note that Vercel may
label a project's first deployment `target: "production"` even for a non-production branch; judge by
`gitSource.ref` and `link.productionBranch`, not the label alone.

### ⚠ Correction to earlier guidance: Root Directory must be the REPOSITORY ROOT
Sessions 3 and 4 previously said "Root Directory `apps/admin`". **That configuration cannot work** and
has been corrected. Verified reasons (all reproduced from a pristine `git archive` checkout):

1. `@catercube/core` is **private and unpublished** (`npm view` → `E404`). It resolves only through the
   npm-workspaces symlink `node_modules/@catercube/core -> ../../packages/core`, which exists only when
   the install runs at the **repo root**. Root `apps/admin` → `npm install` fails with
   `E404 '@catercube/core@*' is not in this registry`.
2. `apps/admin/tsconfig.json` extends `../../tsconfig.base.json`, which is **outside** the directory.
3. `packages/core/dist` is **gitignored and not committed**, yet `@catercube/core`'s `main` entrypoint is
   `./dist/index.js`. The package must be **compiled** before `next build` runs.

**Vercel's "Include source files outside of the Root Directory in the Build Step" checkbox does not fix
this in a workspace repo** — with Root Directory `apps/admin` the install itself fails, before any build
step runs. Use the repository root instead.

### Exact dashboard settings (import screen)

| Field | Value |
| --- | --- |
| Git branch | `arena/93c462e8-catercube` (**not** `main`) — the import screen defaults to `main`, which does **not** contain `apps/admin` |
| Root Directory | **`./`** (repository root — leave as shown, do **not** change to `apps/admin`) |
| Framework Preset | Next.js (build settings are pinned by `vercel.json`) |
| Build & Output Settings | **leave on defaults** — `vercel.json` supplies them |
| Production Branch | `main` (unchanged; never deploy this branch to Production) |

Top-level `vercel.json` in the repo root supplies, so no UI overrides are needed:
`installCommand` = `npm ci --no-audit --no-fund`, `buildCommand` =
`npm run build -w @catercube/core && npm run build -w @catercube/admin`,
`outputDirectory` = `apps/admin/.next`. Verified end-to-end from a pristine checkout: install added
510 packages, the build emitted all 7 API routes plus `/` and `/robots.txt`, and
`apps/admin/.next/BUILD_ID` was produced at the configured output path.

### Exact Preview environment variables

Only **two** environment variables are read anywhere in `apps/admin`/`packages/core` (verified by grep):

| Variable | Value | Notes |
| --- | --- | --- |
| `CATERCUBE_SESSION_SECRET` | a **new random** ≥32-character string the owner generates and pastes straight into Vercel | Scope: **Preview** only. Set type **Sensitive**/Encrypted. Never commit, never share in chat. |
| `CATERCUBE_ALLOW_SANDBOX_AUTH` | `true` | Scope: **Preview** only. Required because sandbox sign-in is refused on production-looking deployments (`D-012`). |

**Not required:** `DATABASE_URL`, `PAYMENT_*`, `MEDIA_*`, and the `FEATURE_*` flags. Those are documented
in `.env.example` for future integrations but **no code reads them yet** — adding them now would create
the false impression that payments, media or call-recording exist.

`VERCEL_ENV` is injected by Vercel automatically; do not set it.

### Security fix made in this session (deploy-relevant)
`apps/admin/src/lib/session.ts` previously fell back to a **hardcoded development secret that is
committed to this public repository** whenever `NODE_ENV=production` and `VERCEL_ENV` was set. On a
Vercel Preview with a missing secret, that meant anyone reading the source could **forge an admin
session cookie**. It now fails closed on **any** deployed environment (`NODE_ENV=production` or any
`VERCEL_ENV`) unless a genuine ≥32-character secret is configured. Verified on a real production
server: with `VERCEL_ENV=preview` and no secret, sign-in returns 500 and issues **no cookie**; with the
secret set it returns 200. Six regression tests lock this behaviour in.

**Order matters:** set both environment variables *before* the first deployment, then redeploy, so the
preview never starts in a secret-less state.

### After deployment (verify, do not assume)
1. Open the preview URL — it must be authenticated and show synthetic principals only.
2. Confirm `X-Robots-Tag: noindex, nofollow, noarchive` and `robots.txt` → `Disallow: /`.
3. Sign in as `demo_admin_1`; open **Caterer Response Queue**; confirm it loads (empty is correct — the
   fixtures are on-track at present).
4. Confirm a non-admin role gets 403 from `/api/v1/escalations`.
5. Treat the URL as internal/pilot only. `noindex` is **not** access control; keep the project protected.

`apps/mobile` is Expo-based and is **not** deployed to Vercel.
`main` remains the Production Branch and this branch must never be promoted to Production while it
contains synthetic-only authentication.

## Local environment limitation (important for future QA claims)
In the Arena Linux sandbox, `npx playwright install chromium` fails: outbound network access is restricted to `github.com`, `codeload.github.com`, `api.github.com`, `registry.npmjs.org`, `pypi.org`, `files.pythonhosted.org`, so the browser binary cannot be downloaded (and `--with-deps` cannot install apt font packages). Therefore **no browser automation, accessibility scan or screenshot review can be claimed from this sandbox**. Compensating evidence used in Session 3: strict TypeScript, live HTTP assertions against a real `next start`, HTML inspection, and the deterministic source guards in `apps/admin/src/lib/ui/static-guards.test.ts`. A real browser/device pass on a machine (or CI with a browser image) is still required before any pilot; record it as outstanding rather than implying it was done.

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
If Expo/React Native is selected: use Expo development builds (not rely on Expo Go for native integrations); use iOS Simulator and Android Emulator, Playwright for admin browser flows (requires a network egress that permits the Chromium download — not available in the Arena sandbox as of 2026-12-04), and evaluate Maestro or Detox for native end-to-end automation. Use EAS Build/Submit/Update only if the owner accepts its cost, service terms, secrets flow and architecture; equivalent local CI/signing workflows are valid. For web admin, choose browser automation compatible with the selected framework. Pin tools and document setup. Do not install a testing provider until compatibility and credentials/cost are checked.

## Owner review cadence
For every meaningful user-facing slice, provide a small review pack: what changed, preview URL (admin where applicable), simulator/device/screenshots or short recording with synthetic data, exact acceptance checks, known gaps, and a question only if owner judgment is needed. No custom domain or public customer site needed to review early app builds. The owner can inspect preview/development links and TestFlight/Play internal builds step by step, then approve a release candidate.

## Store and account boundary
The owner will eventually need their own Apple Developer and Google Play Console accounts, legal/business verification as required, signing identity/control, store policy declarations, provider contracts and final release approval. Do not request their passwords, private keys, access tokens or 2FA in chat. Prepare a checklist and guide them through secure account-side actions; agent must not fabricate or impersonate the owner.
