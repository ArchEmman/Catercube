/**
 * Render the SAME four screens in all three palette candidates, for the Session-39
 * art-direction comparison. Nothing here fakes a screen: each variant is the real components,
 * rendered by the real render scripts, with CATERCUBE_PALETTE selecting the palette in tokens.ts.
 *
 * Usage: node .rendercheck/render-palette-compare.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = fileURLToPath(new URL('../docs/ux-audit/palette-compare/', import.meta.url));
mkdirSync(outDir, { recursive: true });

const palettes = (process.env.CATERCUBE_PALETTES ?? 'chalk,graphite,indigo').split(',');
// the four screens named in the brief: intro, overview, planner, service tracking
const screens = {
  intro: ['firstjourney-launch', 'intro'],
  overview: ['firstjourney-workspace', 'overview'],
  planner: ['eventbuilder-draft', 'planner'],
  service: ['eventbuilder-reconciliation', 'service']
};

for (const palette of palettes) {
  const env = { ...process.env, CATERCUBE_PALETTE: palette };
  execFileSync('node', ['render-firstjourney.mjs'], { cwd: here, env, stdio: 'ignore' });
  execFileSync('node', ['render-event-builder.mjs'], { cwd: here, env, stdio: 'ignore' });
  for (const [page, name] of Object.values(screens)) {
    execFileSync(
      'node',
      ['rasterize.mjs', `out/${page}.html`, `${outDir}${palette}-${name}-320.png`, '320'],
      { cwd: here, env, stdio: 'ignore' }
    );
  }
  console.log(`rendered 4 screens in ${palette}`);
}
