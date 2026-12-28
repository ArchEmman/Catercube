# V1 frozen-design integration record

Branch `arena/93c462e8-catercube`. Frozen UI source: `arena/4457c257-catercube` tip `42f1b60`
(app code identical to `fef7e24`; the tip adds only the freeze docs, manifest, `freeze:check` script and
`package.json` wiring). Freeze spec: `docs/V1_DESIGN_FREEZE.md` (revision 1).

## What was integrated
- `apps/mobile/src/**`, `apps/mobile/App.tsx`, `apps/mobile/assets/**` (fonts, backdrops, menu, vendor, brand
  mark) taken from the frozen tree. Round-25/26 line-icon, discovery and stage-progress components were removed
  because the frozen tree supersedes them. Local-only `3b330a4` (dark Overview summary) is superseded by the
  frozen Overview.
- Root `package.json` / `package-lock.json`, `.rendercheck/` tooling and the freeze docs taken from the frozen tree.
- Kept from this branch: launcher-icon correction (`apps/mobile/app.json` icon and adaptive foreground paths
  under `apps/mobile/assets/brand/`, launcher exports, `.rendercheck/gen-icon-variants.mjs`,
  `apps/mobile/src/icon-safe-area.test.ts`), versionName 0.2.1 and versionCode 5.
- `apps/mobile/package.json` version set to 0.2.1 to match app.json; launcher test added to the test script.

## Manifest reconciliation
`docs/design-freeze.v1.json` pins 18 files. Only `apps/mobile/app.json` differs (launcher icon paths,
version 0.2.1, versionCode 5). Its entry was updated and a `reconciliation` record added. The other 17 hashes
and `frozenAt`/`appCommit` are unchanged. No design file changed.

## Gates (at integration)
- `npm run freeze:check`: PASS, 18 files, app commit fef7e24.
- `npm run typecheck`: exit 0.
- `npm test`: 474/474 pass (includes the launcher-icon test).
- `node .rendercheck/build-live.mjs`: exit 0.
- `node .rendercheck/smoke-live.mjs`: 132/132.
- Chromium captures at 320 and 390 dp (overview, stage, caterers, discovery, estimate): no page errors.

## Not verified
- Pixel-level comparison to the frozen renders in `docs/ux-audit/finishing-s44/` (different scale and
  full-page framing). Structural match confirmed at 390 dp for the Overview.
- On-device check and the EAS build (pending the reviewer-gated `eas-pilot` approval).
