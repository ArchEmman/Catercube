import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Static guards for the browser components.
 *
 * Why this exists: no headless browser is installable in the sandbox (Chromium downloads are blocked
 * by the network allowlist), so runtime rendering cannot be automated here. TypeScript catches types
 * but not React lifecycle ordering: a top-level value referenced by a `useMemo` dependency array
 * before its own `const` line throws a temporal-dead-zone error and blanks the screen at runtime.
 * These checks are cheap, deterministic tripwires for defects found by manual review.
 */

const componentPath = fileURLToPath(
  new URL('../../components/NewBookingRequest.tsx', import.meta.url)
);
const source = readFileSync(componentPath, 'utf8');
const lines = source.split('\n');

function readComponent(name: string): { raw: string; lines: string[] } {
  const raw = readFileSync(fileURLToPath(new URL(`../../components/${name}`, import.meta.url)), 'utf8');
  return { raw, lines: raw.split('\n') };
}

interface HookCall {
  name: string;
  startLine: number;
  deps: string[];
}

/** Extracts `const X = useMemo(...)` calls and the identifier list of their dependency array. */
function extractMemoHooks(fileLines: readonly string[]): HookCall[] {
  const hooks: HookCall[] = [];

  fileLines.forEach((line, i) => {
    const match = /^  const (\w+) = useMemo\(/.exec(line);
    if (!match) return;
    const name = match[1]!;

    // 1. Find the dependency array opening token "}, [" or inline ", [" on this hook's own line.
    let j = i;
    let arrayStart = -1;
    let opener = '';
    while (j < fileLines.length) {
      const current = fileLines[j] ?? '';
      if (current.includes('}, [')) {
        arrayStart = j;
        opener = '}, [';
        break;
      }
      if (j === i) {
        const inline = current.indexOf(', [');
        if (inline !== -1) {
          arrayStart = j;
          opener = ', [';
          break;
        }
      }
      j += 1;
    }
    if (arrayStart === -1) return;

    // 2. From the opening bracket, read text until its matching "]".
    const firstLine = fileLines[arrayStart] ?? '';
    const openerIndex = arrayStart === i && opener === ', [' ? firstLine.indexOf(', [') : firstLine.indexOf('}, [');
    let text = firstLine.slice(openerIndex + (opener === ', [' ? 3 : 4)); // starts at '['
    let depth = 0;
    let closed = false;
    let k = arrayStart;
    while (k < fileLines.length) {
      for (const ch of text) {
        if (ch === '[') depth += 1;
        else if (ch === ']' && depth > 0) {
          depth -= 1;
          if (depth === 0) {
            closed = true;
            break;
          }
        }
      }
      if (closed) break;
      k += 1;
      if (k < fileLines.length) text += fileLines[k] ?? '';
    }

    const inner = text.slice(1, text.indexOf(']') === -1 ? text.length : text.indexOf(']'));
    const deps = (inner.match(/[A-Za-z_$][\w$]*/g) ?? []).filter((d) => d !== 'length');
    hooks.push({ name, startLine: i, deps });
  });

  return hooks;
}

describe('client booking form static guards', () => {
  it('declares every hook dependency in the component body before the hook that uses it', () => {
    const topLevel = new Map<string, number>();
    lines.forEach((line, idx) => {
      const declaration = /^  const (\w+)/.exec(line) ?? /^  let (\w+)/.exec(line);
      if (declaration && !topLevel.has(declaration[1]!)) topLevel.set(declaration[1]!, idx);
    });

    const violations: string[] = [];
    for (const hook of extractMemoHooks(lines)) {
      for (const dep of hook.deps) {
        const declaredAt = topLevel.get(dep);
        if (declaredAt !== undefined && declaredAt > hook.startLine) {
          violations.push(
            `${hook.name} (line ${hook.startLine + 1}) depends on ${dep} declared later (line ${
              declaredAt + 1
            })`
          );
        }
      }
    }

    assert.deepEqual(
      violations,
      [],
      `use-before-declaration in component:\n${violations.join('\n')}`
    );
  });

  it('catches the guard itself: a dependency declared after its hook is reported', () => {
    const broken = [
      '  const a = useMemo(() => b + 1, [',
      '    b',
      '  ]);',
      '  const b = 1;'
    ];
    const hooks = extractMemoHooks(broken);
    const bLine = broken.findIndex((l) => l.includes('const b'));
    assert.equal(hooks.length, 1);
    assert.deepEqual(hooks[0]!.deps, ['b']);
    assert.ok(bLine > hooks[0]!.startLine, 'fixture must place b after the hook');
  });

  it('creates AbortController effects outside timers so in-flight requests are always cancelled', () => {
    // Regression: a controller created inside setTimeout cannot be aborted by the cleanup function.
    assert.doesNotMatch(
      source,
      /setTimeout\(\(\) => \{\s*\n\s*const \w+ = new AbortController\(\)/,
      'AbortController must be constructed in the effect body, not inside setTimeout'
    );
    assert.match(source, /const \w+ = new AbortController\(\);/, 'expected an AbortController effect');
    assert.match(source, /\.abort\(\)/, 'cleanup must abort the request');
  });

  it('never renders a price without a not-shared fallback for field roles', () => {
    const page = readFileSync(fileURLToPath(new URL('../../app/page.tsx', import.meta.url)), 'utf8');
    // Price fields are optional in PublicQuoteView; formatting must go through the money() helper.
    // The one allowed direct read is the internal settlement payout, guarded by `!== undefined`.
    const directReads = [
      ...page.matchAll(/formatInrFromPaise\(selected\.quoteView\.([\w]+)\)/g)
    ].map((m) => m[1]);
    assert.deepEqual(
      directReads.filter((field) => field !== 'internalVendorNetPayoutPaise'),
      [],
      'quote fields are optional for field roles — use money() instead of formatInrFromPaise()'
    );
    assert.match(page, /function money\(paise: number \| undefined\)/, 'money() helper must exist');
  });
});


describe('escalation queue component static guards', () => {
  const { raw } = readComponent('EscalationQueue.tsx');

  it('declares hook dependencies before the hook that uses them', () => {
    const violations: string[] = [];
    const topLevel = new Map<string, number>();
    const componentLines = raw.split('\n');
    componentLines.forEach((line, idx) => {
      const declaration = /^  const (\w+)/.exec(line);
      if (declaration && !topLevel.has(declaration[1]!)) topLevel.set(declaration[1]!, idx);
    });
    for (const hook of extractMemoHooks(componentLines)) {
      for (const dep of hook.deps) {
        const declaredAt = topLevel.get(dep);
        if (declaredAt !== undefined && declaredAt > hook.startLine) {
          violations.push(`${hook.name} depends on ${dep} declared later`);
        }
      }
    }
    assert.deepEqual(violations, []);
  });

  it('treats a fetch failure as an explicit error state, not an empty list', () => {
    // Regression class: rendering "no escalations" when the request failed would tell operations
    // that nothing needs attention when in fact nothing was checked.
    assert.match(raw, /setState\('error'\)/, 'must enter an explicit error state');
    assert.match(raw, /Could not load the escalation queue/i, 'must name the failure to the user');
    assert.match(raw, /aria-busy/, 'loading state must be announced');
    assert.match(raw, /role="alert"/, 'error must be announced');
  });

  it('never promises refunds, penalties or service credits', () => {
    // A denial such as "No refund ... is applied automatically" is required and must be allowed.
    // What must never appear is an affirmative promise of a commercial consequence.
    const promisesOfConsequence =
      /(will|shall|we|you)\s+(be\s+)?(receive|get|receive a|issue|apply|entitled to)\s+(a\s+)?(refund|penalt|credit|compensation|discount)/i;
    assert.doesNotMatch(raw, promisesOfConsequence,
      'escalation copy must not invent unapproved commercial consequences');
    // And the honest disclaimer must actually be present.
    assert.match(raw, /No refund, penalty or service credit is applied automatically/i);
  });

  it('does not blame the caterer', () => {
    assert.doesNotMatch(raw, /failed to|unreliable|negligent|non-?compliant/i);
  });
});
