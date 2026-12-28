/**
 * Generates icon-specific exports from the SUPPLIED mark without redrawing it:
 *  - catercube-icon-tile.png: legacy/iOS full-bleed near-black square, mark scaled inward
 *  - catercube-icon-foreground-android.png: transparent, mark scaled into the adaptive safe zone
 * Geometry is preserved (uniform scale + center). The dark cube-grid interior stays "transparent"
 * in the exports; every presentation composites over the configured #0d0d0b background, matching
 * the supplied tile color exactly.
 * Usage: npm install --no-save sharp && node .rendercheck/gen-icon-variants.mjs
 */
import sharp from 'sharp';
import fs from 'node:fs';

const SRC = 'apps/mobile/assets/brand/catercube-icon.png';
const TILE_OUT = 'apps/mobile/assets/brand/catercube-icon-tile.png';
const FG_OUT = 'apps/mobile/assets/brand/catercube-icon-foreground-android.png';
const SIZE = 1024;
const TILE_BG = { r: 13, g: 13, b: 11 }; // #0d0d0b (configured adaptiveIcon.backgroundColor)

const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width, height } = info;
if (width !== SIZE || height !== SIZE) throw new Error(`unexpected source size ${width}x${height}`);

// 1. Measure the bright-mark bbox and sample the cream color at the brightest pixel.
let minX = SIZE, minY = SIZE, maxX = -1, maxY = -1, bestLum = -1, cream = [242, 237, 228];
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
    if (lum > bestLum) { bestLum = lum; cream = [data[i], data[i + 1], data[i + 2]]; }
    if (lum > 0.5) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
}
const markW = maxX - minX + 1, markH = maxY - minY + 1;
console.log(`mark bbox ${markW}x${markH} at (${minX},${minY}); cream rgb(${cream.join(',')})`);

// 2. Extract the bright shape with an antialiased alpha ramp (smoothstep 0.12 -> 0.5),
//    painted in the sampled cream. Interior dark grid stays alpha-0 (bg shows through).
const alpha = Buffer.alloc(width * height);
for (let p = 0; p < width * height; p++) {
  const i = p * 4;
  const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
  let t = (lum - 0.12) / (0.5 - 0.12);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  alpha[p] = Math.round(t * t * (3 - 2 * t) * 255);
}
const markRGBA = Buffer.alloc(width * height * 4);
for (let p = 0; p < width * height; p++) {
  markRGBA[p * 4] = cream[0]; markRGBA[p * 4 + 1] = cream[1]; markRGBA[p * 4 + 2] = cream[2];
  markRGBA[p * 4 + 3] = alpha[p];
}
const mark = await sharp(markRGBA, { raw: { width, height, channels: 4 } }).png().toBuffer();

// 3. Scaled+centered mark composites.
async function composeScaled(scale) {
  const w = Math.round(markW * scale), h = Math.round(markH * scale);
  const resized = await sharp(mark).resize(w, h, { kernel: 'lanczos3' }).png().toBuffer();
  const left = Math.round((SIZE - w) / 2), top = Math.round((SIZE - h) / 2);
  return { resized, left, top, w, h };
}

// Legacy/iOS tile: full-bleed near-black square, mark at 0.90 scale (balanced clear space).
{
  const { resized, left, top, w, h } = await composeScaled(0.90);
  await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: { ...TILE_BG, alpha: 1 } } })
    .composite([{ input: resized, left, top }]).png().toFile(TILE_OUT);
  console.log(`tile: mark ${w}x${h} at (${left},${top}) -> ${TILE_OUT}`);
}

// Android adaptive foreground: mark diagonal fits 94% of the 61.1% safe-zone circle.
{
  const SAFE = SIZE * 0.611;         // 66dp of 108dp
  const diag = Math.hypot(markW, markH);
  const scale = (SAFE * 0.94) / diag;
  const { resized, left, top, w, h } = await composeScaled(scale);
  await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: resized, left, top }]).png().toFile(FG_OUT);
  console.log(`foreground: scale ${scale.toFixed(3)}, mark ${w}x${h} at (${left},${top}) -> ${FG_OUT}`);
}
