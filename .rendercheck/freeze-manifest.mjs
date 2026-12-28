/**
 * Writes docs/design-freeze.v1.json — the machine-checkable identity of the frozen V1 design.
 *
 * The freeze is only meaningful if it names the exact bytes it approves. This script hashes the
 * design surface (screens, shared components, tokens, brand assets, icon/app config and the two
 * spec documents) at the frozen commit, so any later drift is visible with one command:
 *
 *   node .rendercheck/freeze-check.mjs      (or: npm run freeze:check)
 *
 * Evidence PNGs are listed by path but not hashed: they are regenerated renders, not source.
 * Re-run this script only when a new frozen revision is approved.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const rel = (p) => p;

const FROZEN = [
  'apps/mobile/App.tsx',
  'apps/mobile/app.json',
  'apps/mobile/src/tokens.ts',
  'apps/mobile/src/icon.tsx',
  'apps/mobile/src/motif.tsx',
  'apps/mobile/src/first-journey-screens.tsx',
  'apps/mobile/src/estimate-receipt.tsx',
  'apps/mobile/src/guest-count-control.tsx',
  'apps/mobile/src/event-builder-screens.tsx',
  'apps/mobile/src/notice-banner.tsx',
  'apps/mobile/src/navigation.ts',
  'apps/mobile/src/dish-images.ts',
  'apps/mobile/src/first-journey.ts',
  'apps/mobile/src/event-builder.ts',
  'apps/mobile/assets/brand/catercube-icon.png',
  'apps/mobile/assets/brand/catercube-logo.png',
  'docs/UX_FINISHING_PASS_S44_PLAN.md',
  'docs/UX_FINISHING_PASS_S44.md'
];

const EVIDENCE = [
  's44-overview-320.png',
  's44-overview-360.png',
  's44-overview-390.png',
  's44-caterers-320.png',
  's44-caterers-360.png',
  's44-caterers-390.png',
  's44-requests-320.png',
  's44-requests-360.png',
  's44-requests-390.png',
  's44-planner-320.png',
  's44-planner-360.png',
  's44-planner-390.png',
  's44-dishes-320.png'
];

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

const files = FROZEN.map((path) => {
  const bytes = readFileSync(`${root}${path}`);
  return {
    path,
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex')
  };
});

const manifest = {
  freeze: 'V1 design freeze · revision 1',
  frozenAt: '2026-12-28T13:20:29Z',
  appCommit: 'fef7e24',
  docsCommit: git('rev-parse', 'HEAD'),
  branch: git('rev-parse', '--abbrev-ref', 'HEAD'),
  previewBuild: {
    stamp: '20261228132154',
    liveJsSha256: '3dea1510b1e754e06e1e97585fefcb59e32b21d2743e98e77ae0bef7983ade9b',
    liveJsBytes: 3562021
  },
  palette: 'ember',
  evidence: EVIDENCE.map((name) => `docs/ux-audit/finishing-s44/${name}`),
  note:
    'Frozen design surface. Any change to these files needs owner approval and a new revision; run freeze-check before and after editing.',
  files,
  generatedBy: 'node .rendercheck/freeze-manifest.mjs'
};

writeFileSync(`${root}docs/design-freeze.v1.json`, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`wrote docs/design-freeze.v1.json · ${files.length} files hashed · docsCommit ${manifest.docsCommit}`);
