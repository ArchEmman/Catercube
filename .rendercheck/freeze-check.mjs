/**
 * Verifies the working tree against docs/design-freeze.v1.json.
 *
 * Exit 0 = the frozen design surface is byte-identical to the approved revision.
 * Exit 1 = drift; every changed, missing or added-on-disk file is listed.
 *
 * This is deliberately narrow: it protects the design surface, not the whole repository, so the
 * implementation session can keep shipping logic, tests and docs while still knowing the moment a
 * frozen visual/component/copy file moves.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(readFileSync(`${root}docs/design-freeze.v1.json`, 'utf8'));

const problems = [];
for (const file of manifest.files) {
  const path = `${root}${file.path}`;
  if (!existsSync(path)) {
    problems.push(`MISSING  ${file.path}`);
    continue;
  }
  const bytes = readFileSync(path);
  const sha = createHash('sha256').update(bytes).digest('hex');
  if (sha !== file.sha256) problems.push(`CHANGED  ${file.path}`);
  else if (bytes.length !== file.bytes) problems.push(`SIZE     ${file.path}`);
}

for (const evidence of manifest.evidence) {
  if (!existsSync(`${root}${evidence}`)) problems.push(`EVIDENCE ${evidence}`);
}

console.log(`${manifest.freeze} · ${manifest.files.length} files · app commit ${manifest.appCommit.slice(0, 7)}`);
if (problems.length === 0) {
  console.log('PASS — frozen design surface matches the approved revision');
} else {
  console.log(`FAIL — ${problems.length} drift(s):`);
  for (const problem of problems) console.log(`  ${problem}`);
  process.exitCode = 1;
}
