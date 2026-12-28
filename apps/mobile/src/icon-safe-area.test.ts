/**
 * App-icon safe-area regression tests (UX finishing brief section 3.1).
 *
 * The supplied CaterCube mark (assets/brand/catercube-icon.png) is 652x804 px on a 1024 canvas
 * (78.5% tall). The original config used that file as BOTH the legacy icon and the Android
 * adaptive foreground; adaptive launchers crop the layer to the central safe-zone circle
 * (61.1% of the canvas), which clipped the mark - the owner's crop/safe-area finding.
 *
 * The fix uses icon-specific exports that scale the UNCHANGED mark inward:
 *  - assets/brand/catercube-icon-tile.png (legacy/iOS full-bleed tile)
 *  - assets/brand/catercube-icon-foreground-android.png (adaptive foreground, transparent)
 * The supplied originals must stay byte-identical (sha256 pinned below).
 *
 * These tests decode the PNGs with node:zlib only (no sharp dependency) and assert the
 * geometry contract. Mask rendering evidence lives in .rendercheck/out/icon-masks/.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const mobileRoot = path.resolve(here, '..');
const repoRoot = path.resolve(mobileRoot, '..', '..');

function readAsset(rel: string): Buffer {
  return fs.readFileSync(path.join(repoRoot, rel));
}

/** Expo resolves app.json icon paths relative to apps/mobile, so the exports must live there. */
function readMobileAsset(rel: string): Buffer {
  return fs.readFileSync(path.join(mobileRoot, rel));
}

/** Minimal PNG decoder: 8-bit RGBA (colorType 6), non-interlaced. Throws on anything else. */
function decodePng(buf: Buffer): { width: number; height: number; rgba: Buffer } {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) assert.equal(byteAt(buf, i), sig[i], 'not a PNG');
  let off = 8;
  let width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0;
  const idat: Buffer[] = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = byteAt(data, 8);
      colorType = byteAt(data, 9);
      interlace = byteAt(data, 12);
    } else if (type === 'IDAT') {
      idat.push(Buffer.from(data));
    } else if (type === 'IEND') {
      break;
    }
    off += 12 + len;
  }
  assert.equal(bitDepth, 8, 'expected 8-bit PNG');
  assert.equal(colorType, 6, 'expected RGBA PNG (colorType 6)');
  assert.equal(interlace, 0, 'expected non-interlaced PNG');
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = 4;
  const stride = width * bpp;
  const out = Buffer.alloc(stride * height);
  let pos = 0;
  for (let y = 0; y < height; y++) {
    const filter = byteAt(raw, pos++);
    const rowStart = y * stride;
    const prevStart = (y - 1) * stride;
    for (let x = 0; x < stride; x++) {
      const rawVal = byteAt(raw, pos + x);
      const a = x >= bpp ? byteAt(out, rowStart + x - bpp) : 0;
      const b = y > 0 ? byteAt(out, prevStart + x) : 0;
      const c = x >= bpp && y > 0 ? byteAt(out, prevStart + x - bpp) : 0;
      let val: number;
      switch (filter) {
        case 0: val = rawVal; break;
        case 1: val = (rawVal + a) & 0xff; break;
        case 2: val = (rawVal + b) & 0xff; break;
        case 3: val = (rawVal + Math.floor((a + b) / 2)) & 0xff; break;
        case 4: {
          const p = a + b - c;
          const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
          const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
          val = (rawVal + pr) & 0xff;
          break;
        }
        default: throw new Error(`unknown PNG filter ${filter}`);
      }
      out[rowStart + x] = val;
    }
    pos += stride;
  }
  return { width, height, rgba: out };
}

/** Typed byte read: out-of-range reads are a test bug, so they fail loudly as 0-with-assert. */
function byteAt(buf: Uint8Array, i: number): number {
  const v = buf[i];
  assert.notEqual(v, undefined, `byte index ${i} out of range`);
  return v as number;
}

function luminance(r: number, g: number, b: number): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/** Bright-mark bbox (cream mark pixels: luminance > 0.5 with meaningful alpha). */
function markBBox(img: { width: number; height: number; rgba: Buffer }) {
  const { width, height, rgba } = img;
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (byteAt(rgba, i + 3) > 40 && luminance(byteAt(rgba, i), byteAt(rgba, i + 1), byteAt(rgba, i + 2)) > 0.5) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  assert.ok(maxX >= 0, 'no bright mark pixels found');
  return { minX, minY, maxX, maxY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

const SUPPLIED_ICON_SHA256 = '547311e68cfb5988c9b0183e9b0ee84ac4ced5bd7eaa8d7b92010ca825408970';
const SUPPLIED_LOGO_SHA256 = 'dcfd7c7edc59fd6ff22b83c6a469623f69b21f4660af405a58e7d3ca8c5eec88';

describe('app icon safe area (UX finishing brief 3.1)', () => {
  it('the supplied brand originals are byte-identical (mark never redrawn)', () => {
    const iconHash = crypto.createHash('sha256').update(readAsset('assets/brand/catercube-icon.png')).digest('hex');
    const logoHash = crypto.createHash('sha256').update(readAsset('assets/brand/catercube-logo.png')).digest('hex');
    assert.equal(iconHash, SUPPLIED_ICON_SHA256, 'supplied catercube-icon.png changed');
    assert.equal(logoHash, SUPPLIED_LOGO_SHA256, 'supplied catercube-logo.png changed');
  });

  it('app.json uses icon-specific exports, not the supplied original, for both presentations', () => {
    const cfg = JSON.parse(fs.readFileSync(path.join(mobileRoot, 'app.json'), 'utf8'));
    assert.equal(cfg.expo.icon, './assets/brand/catercube-icon-tile.png');
    assert.equal(cfg.expo.android.adaptiveIcon.foregroundImage, './assets/brand/catercube-icon-foreground-android.png');
    assert.equal(cfg.expo.android.adaptiveIcon.backgroundColor, '#0d0d0b', 'configured background unchanged');
    assert.ok(cfg.expo.android.versionCode >= 4, 'versionCode is a monotonic build number (never lower than the vc-4 build)');
  });

  it('every app.json icon path resolves to a real file from apps/mobile (EAS prebuild contract)', () => {
    const cfg = JSON.parse(fs.readFileSync(path.join(mobileRoot, 'app.json'), 'utf8'));
    const refs = [cfg.expo.icon, cfg.expo.android.adaptiveIcon.foregroundImage];
    for (const ref of refs) {
      const resolved = path.resolve(mobileRoot, ref);
      assert.ok(fs.existsSync(resolved), `app.json references ${ref} but ${resolved} does not exist`);
      assert.ok(fs.statSync(resolved).size > 1000, `${ref} looks empty`);
    }
  });

  it('the Android foreground export keeps the whole mark inside the adaptive safe zone', () => {
    const img = decodePng(readMobileAsset('assets/brand/catercube-icon-foreground-android.png'));
    assert.equal(img.width, 1024);
    assert.equal(img.height, 1024);
    const bb = markBBox(img);
    const cx = 512, cy = 512;
    const safeR = (1024 * 0.611) / 2; // safe-zone circle radius
    // Every corner of the mark bbox must be inside the safe zone with margin.
    const corners: Array<[number, number]> = [[bb.minX, bb.minY], [bb.maxX, bb.minY], [bb.minX, bb.maxY], [bb.maxX, bb.maxY]];
    for (const [x, y] of corners) {
      const d = Math.hypot(x - cx, y - cy);
      assert.ok(d <= safeR * 0.99, `mark corner (${x},${y}) at ${d.toFixed(1)}px exceeds safe zone ${safeR.toFixed(1)}px`);
    }
    // And the mark must not be trivially small (it should still read as the brand mark).
    assert.ok(bb.h > 1024 * 0.3, `mark too small: ${bb.h}px tall`);
  });

  it('the legacy/iOS tile export scales the mark inward with balanced clear space', () => {
    const tile = decodePng(readMobileAsset('assets/brand/catercube-icon-tile.png'));
    const orig = decodePng(readAsset('assets/brand/catercube-icon.png'));
    assert.equal(tile.width, 1024);
    assert.equal(tile.height, 1024);
    const t = markBBox(tile);
    const o = markBBox(orig);
    // Scaled inward relative to the supplied original (78.5% tall -> ~70.7%).
    assert.ok(t.h < o.h, `tile mark (${t.h}px) must be smaller than the supplied original (${o.h}px)`);
    // Balanced clear space: insets at least 8% on every side, and left/right symmetric.
    const insets = {
      left: t.minX / 1024, right: (1023 - t.maxX) / 1024,
      top: t.minY / 1024, bottom: (1023 - t.maxY) / 1024,
    };
    for (const [side, v] of Object.entries(insets)) {
      assert.ok(v >= 0.08, `${side} inset ${(v * 100).toFixed(1)}% below 8%`);
    }
    assert.ok(Math.abs(insets.left - insets.right) < 0.01, 'left/right insets unbalanced');
    assert.ok(Math.abs(insets.top - insets.bottom) < 0.01, 'top/bottom insets unbalanced');
  });
});
