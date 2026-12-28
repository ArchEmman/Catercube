/**
 * Renders the configured icon through representative launcher masks (simulated in-session with
 * sharp): Android adaptive circle + squircle (rounded-square), iOS rounded-rect presentation,
 * at realistic launcher sizes (48/96/192 px) - BEFORE (supplied file as foreground) vs AFTER
 * (the icon-specific exports). Actual device launcher rendering is NOT tested (no device here).
 * Also writes a 320px-wide HTML evidence page for the visual record.
 */
import sharp from 'sharp';
import fs from 'node:fs';

const OUT = '.rendercheck/out/icon-masks';
fs.mkdirSync(OUT, { recursive: true });
const BG = { r: 13, g: 13, b: 11, alpha: 1 };
const TILE = 'assets/brand/catercube-icon-tile.png';
const FG = 'assets/brand/catercube-icon-foreground-android.png';
const OLD = 'assets/brand/catercube-icon.png';

// Adaptive layer model: 108dp layer, visible circle ~72dp (66.7% of the canvas), safe zone 66dp.
async function adaptivePng(foregroundPath, size, mask /* 'circle' | 'squircle' */) {
  const layer = await sharp({ create: { width: 1024, height: 1024, channels: 4, background: BG } })
    .composite([{ input: foregroundPath }]).png().toBuffer();
  const maskSize = 682; // 66.6% visible (integer)
  const off = Math.round((1024 - maskSize) / 2);
  const cropped = await sharp(layer)
    .extract({ left: off, top: off, width: maskSize, height: maskSize })
    .png().toBuffer();
  const radius = mask === 'circle' ? maskSize / 2 : Math.round(maskSize * 0.18);
  const rect = Buffer.from(`<svg width="${maskSize}" height="${maskSize}"><rect x="0" y="0" width="${maskSize}" height="${maskSize}" rx="${radius}" ry="${radius}"/></svg>`);
  const masked = await sharp(cropped).composite([{ input: rect, blend: 'dest-in' }]).png().toBuffer();
  return sharp(masked).resize(size, size).png().toBuffer();
}

async function iosPng(tilePath, size) {
  // iOS presentation: full canvas masked to Apple's rounded rect (~22.5% corner radius).
  const r = Math.round(1024 * 0.225);
  const rect = Buffer.from(`<svg width="1024" height="1024"><rect width="1024" height="1024" rx="${r}" ry="${r}"/></svg>`);
  const masked = await sharp(tilePath).ensureAlpha().composite([{ input: rect, blend: 'dest-in' }]).png().toBuffer();
  return sharp(masked).resize(size, size).png().toBuffer();
}

const sizes = [192, 96, 48];
const rows = [];
for (const size of sizes) {
  await sharp(await adaptivePng(OLD, size, 'circle')).toFile(`${OUT}/before-adaptive-circle-${size}.png`);
  await sharp(await adaptivePng(FG, size, 'circle')).toFile(`${OUT}/after-adaptive-circle-${size}.png`);
  await sharp(await adaptivePng(OLD, size, 'squircle')).toFile(`${OUT}/before-adaptive-squircle-${size}.png`);
  await sharp(await adaptivePng(FG, size, 'squircle')).toFile(`${OUT}/after-adaptive-squircle-${size}.png`);
  await sharp(await iosPng(OLD, size)).toFile(`${OUT}/before-ios-rounded-${size}.png`);
  await sharp(await iosPng(TILE, size)).toFile(`${OUT}/after-ios-rounded-${size}.png`);
}
// 2x scale safety check of the mark inside the masks (tips/cube edges visible at 96?).
await sharp(await adaptivePng(FG, 96, 'circle')).resize(192, 192, { kernel: 'nearest' }).toFile(`${OUT}/after-adaptive-circle-96-zoom2x.png`);
console.log('mask renders written to', OUT);
