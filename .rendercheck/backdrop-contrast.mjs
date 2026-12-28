/**
 * Contrast measured OVER THE ACTUAL BACKDROP (Session 39).
 *
 * Rather than trusting a token pair, this composites the real asset with the real scrim (alpha from
 * tokens.colors.scrim), then computes the worst-case WCAG ratio for every text colour that sits on
 * that surface. "Worst case" = the brightest and darkest composited pixels in the region the copy
 * occupies, which is what a photograph can actually do to a label.
 */
import sharp from 'sharp';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tokens } from '../apps/mobile/src/tokens.ts';

const asset = fileURLToPath(
  new URL('../apps/mobile/assets/backdrops/banquet-hall-cool.jpg', import.meta.url)
);
const outDir = fileURLToPath(new URL('../docs/ux-audit/cvd/', import.meta.url));
mkdirSync(outDir, { recursive: true });

const hexToRgb = (hex) => {
  const n = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16));
};
const scrim = tokens.colors.scrim.match(/[\d.]+/g).map(Number); // rgba(8, 16, 20, 0.74)
const [sr, sg, sb, sa] = scrim;

// The header band is ~210 dp tall at 320 dp wide; the asset is cropped with `cover`.
const meta = await sharp(asset).metadata();
const targetW = 320;
const targetH = 210;
const cropH = Math.round(meta.width * (targetH / targetW));
const { data, info } = await sharp(asset)
  .extract({ left: 0, top: 0, width: meta.width, height: Math.min(cropH, meta.height) })
  .resize(targetW, targetH, { fit: 'cover' })
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

const ch = info.channels;
const lum = (r, g, b) => {
  const f = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => {
  const [hi, lo] = [a, b].sort((x, y) => y - x);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
};

let minL = 1;
let maxL = 0;
const composited = Buffer.alloc(targetW * targetH * 3);
for (let i = 0; i < targetW * targetH; i += 1) {
  const r = data[i * ch];
  const g = data[i * ch + 1];
  const b = data[i * ch + 2];
  const cr = Math.round(r * (1 - sa) + sr * sa);
  const cg = Math.round(g * (1 - sa) + sg * sa);
  const cb = Math.round(b * (1 - sa) + sb * sa);
  composited[i * 3] = cr;
  composited[i * 3 + 1] = cg;
  composited[i * 3 + 2] = cb;
  const L = lum(cr, cg, cb);
  minL = Math.min(minL, L);
  maxL = Math.max(maxL, L);
}

const textColours = {
  inkText: tokens.colors.inkText,
  inkMuted: tokens.colors.inkMuted,
  brandBright: tokens.colors.brandBright
};

const report = Object.entries(textColours).map(([name, hex]) => {
  const [r, g, b] = hexToRgb(hex);
  const L = lum(r, g, b);
  return {
    text: name,
    hex,
    worstRatio: Math.min(ratio(L, minL), ratio(L, maxL)),
    bestRatio: Math.max(ratio(L, minL), ratio(L, maxL)),
    required: 4.5,
    pass: Math.min(ratio(L, minL), ratio(L, maxL)) >= 4.5
  };
});

await sharp(composited, { raw: { width: targetW, height: targetH, channels: 3 } })
  .png()
  .toFile(`${outDir}backdrop-scrim-composited.png`);

writeFileSync(`${outDir}backdrop-report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
