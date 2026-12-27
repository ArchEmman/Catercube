/**
 * Colour-vision and greyscale interpretation check (Session 39).
 *
 * Simulates deuteranopia and protanopia (Vienot/Brettel-style linear matrices, the values used by
 * Chrome DevTools) and full greyscale over the REAL rendered screens, then writes both the simulated
 * images and a small measured report: how much hue structure survives, and whether any two token
 * colours that must stay distinguishable collapse onto each other.
 */
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tokens } from '../apps/mobile/src/tokens.ts';

const dir = fileURLToPath(new URL('../docs/ux-audit/cvd/', import.meta.url));
mkdirSync(dir, { recursive: true });

const SCREENS = ['overview', 'planner', 'vendor', 'field'];
const PALETTES = ['harbour', 'tide', 'paper'];

const M = {
  deuteranopia: [
    [0.625, 0.375, 0.0],
    [0.7, 0.3, 0.0],
    [0.0, 0.3, 0.7]
  ],
  protanopia: [
    [0.567, 0.433, 0.0],
    [0.558, 0.442, 0.0],
    [0.0, 0.242, 0.758]
  ]
};

for (const palette of PALETTES) {
  for (const screen of SCREENS) {
    const src = fileURLToPath(
      new URL(`../docs/ux-audit/palette-compare/${palette}-${screen}-320.png`, import.meta.url)
    );
    for (const [kind, matrix] of Object.entries(M)) {
      await sharp(src).recomb(matrix).toFile(`${dir}${palette}-${screen}-${kind}.png`);
    }
    await sharp(src).greyscale().toFile(`${dir}${palette}-${screen}-grey.png`);
  }
}

/* Token-level collapse test: pairs that must remain distinguishable, measured in luminance only
   (greyscale), which is the strictest colour-blind condition. */
const lum = (hex) => {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255);
  const f = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
};
const pairs = [
  ['current stage vs completed stage marker (must differ)', tokens.colors.brandBrightInk, tokens.colors.brand],
  ['warn vs danger surface', tokens.colors.warnBg, tokens.colors.dangerBg],
  ['safe vs warn surface', tokens.colors.safeBg, tokens.colors.warnBg],
  ['ink vs canvas (ground separation)', tokens.colors.ink, tokens.colors.canvas]
];
const table = pairs.map(([name, a, b]) => ({ name, a, b, luminanceRatio: ratio(a, b) }));
writeFileSync(`${dir}report.json`, JSON.stringify({ palette: tokens.__paletteName ?? null, table }, null, 2));
console.log(JSON.stringify(table, null, 2));
