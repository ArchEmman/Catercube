import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const mobileRoot = path.resolve(here, '..');
const NAMES = ['calendar', 'shield', 'send', 'route', 'guests', 'venue', 'cloche', 'plate', 'utensils', 'box', 'check', 'chevron'];
const TONES = ['accent', 'muted', 'ink', 'light'];

describe('line icon assets (candidate)', () => {
  const index = fs.readFileSync(path.join(here, 'line-icon-assets.ts'), 'utf8');
  it('every icon name and tone has a generated PNG', () => {
    for (const name of NAMES) {
      for (const tone of TONES) {
        const file = path.join(mobileRoot, 'assets', 'line-icons', `${name}-${tone}.png`);
        assert.ok(fs.existsSync(file), `missing ${name}-${tone}.png`);
        assert.ok(fs.statSync(file).size > 200, `${name}-${tone}.png looks empty`);
      }
    }
  });
  it('the static require index covers every name and tone', () => {
    for (const name of NAMES) {
      for (const tone of TONES) {
        assert.ok(index.includes(`'${name}-${tone}':`), `index missing ${name}-${tone}`);
      }
    }
  });
});
