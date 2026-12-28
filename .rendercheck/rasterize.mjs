/**
 * Rasterize the inline-styled render-evidence HTML to PNG images.
 *
 * Why: no browser or emulator exists in this sandbox (playwright/puppeteer CDNs and system libs
 * unavailable), and the raw HTML pages depend on the viewer's CSS support — the owner saw a
 * degraded version. This script walks the REAL component output (the inline-styled DOM produced by
 * rn-inline-shim.mjs), lays it out with a subset flexbox/block engine, measures text with fontkit
 * (DejaVu Sans — metrics differ slightly from Roboto), paints SVG, and converts to PNG with sharp.
 * It is honest evidence of structure/copy/colour at phone width — not native Android rasterization.
 *
 * Usage: node rasterize.mjs <page.html> <out.png> [width=412] [scale=2]
 */
import { parse } from 'node-html-parser';
import { readFileSync } from 'node:fs';
import { openSync as fontOpenSync } from 'fontkit';
import sharp from 'sharp';

const REGULAR = fontOpenSync('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf');
const BOLD = fontOpenSync('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf');

function textWidth(text, fontSize, bold) {
  const font = bold ? BOLD : REGULAR;
  if (text.length === 0) return 0;
  const run = font.layout(text);
  const scale = fontSize / font.unitsPerEm;
  return run.advanceWidth * scale;
}

function parseStyle(attr) {
  const out = {};
  if (!attr) return out;
  for (const decl of attr.split(';')) {
    const i = decl.indexOf(':');
    if (i < 0) continue;
    const key = decl.slice(0, i).trim();
    const value = decl.slice(i + 1).trim();
    if (key && value) out[key] = value;
  }
  return out;
}

const px = (v) => {
  if (v === undefined || v === null) return 0;
  const s = String(v).trim();
  if (s.endsWith('px')) return parseFloat(s);
  if (s.endsWith('%')) return s; // kept as string for width:100% handling
  const n = parseFloat(s);
  return Number.isNaN(n) ? 0 : n;
};

const isNum = (v) => typeof v === 'number';

const escapeXml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Collect (text, style) runs in tree order for a text-bearing element. */
function collectRuns(node, inherited, runs) {
  const style = { ...inherited, ...parseStyle(node.attributes?.style) };
  for (const child of node.childNodes ?? []) {
    if (child.nodeType === 3) {
      const text = decodeEntities((child.rawText ?? '').replace(/\s+/g, ' '));
      if (text.trim().length > 0 || text === ' ') runs.push({ text, style });
    } else if (child.nodeType === 1) {
      if ((child.tagName ?? '').toLowerCase() === 'img') continue;
      collectRuns(child, style, runs);
    }
  }
  return style;
}

function decodeEntities(text) {
  return String(text)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'");
}

function elementText(node) {
  const runs = [];
  collectRuns(node, {}, runs);
  return runs.map((r) => r.text).join('').trim();
}

/** Layout a node subtree into a box tree with absolute positions.
 *
 * A node carrying `data-backdrop-src` paints that photograph across its own final box, behind its
 * children. The evidence shim emits this for RN ImageBackground (which it cannot composite), so a
 * scrimmed hero photo renders in the PNGs exactly as it does in the browser and on device. */
function layoutNode(node, container, inherited) {
  const box = layoutNodeInner(node, container, inherited);
  const backdrop = node.attributes?.['data-backdrop-src'];
  if (backdrop && backdrop.length > 0 && box.height > 0) {
    box.images = [
      { x: box.x, y: box.y, width: box.width, height: box.height, src: backdrop, radius: px(box.style['border-radius']) },
      ...box.images
    ];
  }
  return box;
}

const NON_INHERITED = new Set([
  'background-color', 'border-width', 'border-color', 'border-style',
  'border-top-width', 'border-top-color', 'border-bottom-width', 'border-bottom-color',
  'border-left-width', 'border-left-color', 'border-right-width', 'border-right-color',
  'border-radius', 'padding', 'padding-top', 'padding-bottom', 'padding-left', 'padding-right',
  'margin', 'margin-top', 'margin-bottom', 'margin-left', 'margin-right', 'overflow'
]);

function inheritable(style) {
  const out = {};
  for (const [k, v] of Object.entries(style ?? {})) {
    if (!NON_INHERITED.has(k)) out[k] = v;
  }
  return out;
}

function layoutNodeInner(node, container, inherited) {
  const style = { ...inheritable(inherited), ...parseStyle(node.attributes?.style) };
  const tagName = (node.tagName ?? '').toLowerCase();
  const display = style.display ?? 'flex';
  const box = {
    node, style, x: container.x, y: container.y, width: container.width, height: 0,
    children: [], images: [], type: display === 'none' ? 'none' : 'box'
  };
  if (box.type === 'none') return box;

  // CSS shorthands (the shim emits e.g. `padding:16px`) expand to all sides here; explicit
  // per-side values take precedence.
  if (style.padding !== undefined) {
    const all = px(style.padding);
    style['padding-top'] = style['padding-top'] ?? all;
    style['padding-right'] = style['padding-right'] ?? all;
    style['padding-bottom'] = style['padding-bottom'] ?? all;
    style['padding-left'] = style['padding-left'] ?? all;
  }
  if (style.margin !== undefined) {
    const all = px(style.margin);
    style['margin-top'] = style['margin-top'] ?? all;
    style['margin-right'] = style['margin-right'] ?? all;
    style['margin-bottom'] = style['margin-bottom'] ?? all;
    style['margin-left'] = style['margin-left'] ?? all;
  }
  const padTop = px(style['padding-top']), padBottom = px(style['padding-bottom']);
  const padLeft = px(style['padding-left']), padRight = px(style['padding-right']);
  const marginTop = px(style['margin-top']), marginBottom = px(style['margin-bottom']);
  const marginLeft = px(style['margin-left']), marginRight = px(style['margin-right']);

  box.x += marginLeft;
  box.y += marginTop;
  const ownWidth = style.width !== undefined && style.width !== 'auto' ? style.width : null;
  if (ownWidth !== null && isNum(px(ownWidth))) {
    box.width = px(ownWidth);
  } else if (ownWidth === '100%') {
    box.width = container.width - marginLeft - marginRight;
  } else {
    box.width = container.width - marginLeft - marginRight;
  }
  if (style.flex === '1' || style.flexGrow === '1') {
    // Parent resolves in layoutFlexParent; provisional here.
    box.width = container.width - marginLeft - marginRight;
  }
  if (style.alignSelf === 'flex-start' || style.alignSelf === 'center') {
    // Shrink-to-fit chips: measure content first (text or single-line children).
    const runs = [];
    collectRuns(node, {}, runs);
    let w = 0;
    for (const r of runs) {
      w += textWidth(r.text, px(r.style['font-size']) || px(inherited['font-size']) || 14,
        (r.style['font-weight'] ?? inherited['font-weight']) === '700' || (r.style['font-weight'] ?? inherited['font-weight']) === 'bold');
    }
    box.width = Math.ceil(w) + padLeft + padRight + 28;
  }

  const contentX = box.x + padLeft, contentWidth = box.width - padLeft - padRight;
  let cursorY = box.y + padTop;

  const flexDirection = style['flex-direction'] ?? 'column';
  const gap = px(style.gap ?? style['column-gap'] ?? style['row-gap'] ?? 0);
  const alignItems = style['align-items'] ?? 'stretch';
  const justifyContent = style['justify-content'] ?? 'flex-start';
  const hasText = elementText(node).length > 0;

  if (tagName === 'img') {
    const src = node.attributes?.src ?? '';
    // Percentage sizes resolve against the containing block (px() deliberately keeps them as
    // strings so the caller can decide) — without this an image styled width:100% measured NaN.
    const resolve = (raw, base) => {
      if (typeof raw === 'string' && raw.endsWith('%')) {
        const pct = parseFloat(raw);
        return Number.isFinite(pct) ? Math.round((base * pct) / 100) : base;
      }
      return typeof raw === 'number' && raw > 0 ? raw : base;
    };
    const w = resolve(px(style.width), contentWidth);
    const h = resolve(px(style.height), w);
    // Parent alignItems:center centers a fixed-size image in its (stretched) box, as CSS does.
    const imgX = alignItems === 'center' ? contentX + Math.max(0, (contentWidth - w) / 2) : contentX;
    box.images.push({ x: imgX, y: cursorY, width: w, height: h, src, radius: px(style['border-radius']) });
    box.height = h + padTop + padBottom;
    box.y = cursorY;
    return box;
  }

  const childNodes = (node.childNodes ?? []).filter((c) => c.nodeType === 1);
  // A direct TEXT child with an inline <span> sibling is still one text run set — treat the
  // element as text-ish unless a real block-level element child exists.
  const hasTextChild = (node.childNodes ?? []).some((c) => c.nodeType === 3 && (c.rawText ?? '').trim().length > 0);
  const isSpan = (c) => ((c.tagName ?? '').toLowerCase() === 'span');
  const hasBlockChild = childNodes.some((c) => !isSpan(c)) && !hasTextChild;
  const isTextish = !hasBlockChild && (hasTextChild || (childNodes.length > 0 && childNodes.every(isSpan)));

  if (isTextish) {
    // Text-ish element: wrap runs into lines.
    const runs = [];
    collectRuns(node, {}, runs);
    const lines = wrapRuns(runs, contentWidth);
    const lineHeightFactor = 1.32;
    let maxFontSize = 0;
    for (const line of lines) {
      for (const seg of line) maxFontSize = Math.max(maxFontSize, px(seg.style['font-size']) || 14);
    }
    if (maxFontSize === 0) maxFontSize = 14;
    const blockHeight = lines.length * maxFontSize * lineHeightFactor;
    box.height = blockHeight + padTop + padBottom;
    box.textLines = lines.map((segs, i) => ({
      x: contentX,
      y: box.y + padTop + i * maxFontSize * lineHeightFactor,
      fontSize: maxFontSize,
      align: style['text-align'] ?? 'left',
      width: contentWidth,
      segs
    }));
    box.y = box.y - 0;
    return box;
  }

  if (flexDirection === 'row') {
    // Row layout: resolve flex:1 children after measuring fixed ones.
    const flexChildren = [];
    const fixed = [];
    for (const child of childNodes) {
      const cs = parseStyle(child.attributes?.style);
      (cs.flex === '1' || cs.flexGrow === '1' ? flexChildren : fixed).push(child);
    }
    // Measure fixed children width (single-line approximation).
    let fixedWidth = 0;
    const measured = new Map();
    for (const child of fixed) {
      const cs = parseStyle(child.attributes?.style);
      const tag = (child.tagName ?? '').toLowerCase();
      let w = 0;
      if (tag === 'img' || px(cs.width) > 0) {
        // An explicit width is authoritative (icons, markers, fixed-size art). Measuring it as
        // text was inventing a width and drew square markers as ribbons.
        w = px(cs.width) + px(cs['margin-left']) + px(cs['margin-right']);
      } else {
        const runs = [];
        collectRuns(child, style, runs);
        for (const r of runs) w += textWidth(r.text, px(r.style['font-size']) || 14, (r.style['font-weight'] ?? '400') === '700');
        w += px(cs['padding-left']) + px(cs['padding-right']) + px(cs['margin-left']) + px(cs['margin-right']) + 8;
      }
      measured.set(child, w);
      fixedWidth += w;
    }
    const totalGap = gap * Math.max(0, childNodes.length - 1);
    const flexWidth = Math.max(0, (contentWidth - fixedWidth - totalGap) / Math.max(1, flexChildren.length));
    // RN-faithful row rules (V1 evidence fix):
    //  - `min-width` is a hard floor (RN minWidth is never shrunk past);
    //  - rows only wrap when the style says flex-wrap:wrap — RN's default flexShrink is 0, so a
    //    non-wrapping row overflows rather than silently reflowing (the old unconditional wrap
    //    invented a broken cluster layout that React Native would not draw).
    const canWrap = style['flex-wrap'] === 'wrap';
    let x = contentX;
    let lineY = cursorY;
    let lineMaxH = 0;
    const heights = [];
    for (const child of childNodes) {
      const cs = parseStyle(child.attributes?.style);
      let w = cs.flex === '1' || cs.flexGrow === '1' ? flexWidth : measured.get(child);
      const minW = px(cs['min-width']) || 0;
      if (minW > 0) w = Math.max(w, minW);
      if (cs['flex-shrink'] !== '1' || minW > 0) w = Math.min(Math.max(w, minW), Math.max(w, contentWidth));
      else w = Math.min(w, contentWidth);
      const childMarginLeft = px(cs['margin-left']);
      let wrapped = false;
      if (canWrap && x - contentX + childMarginLeft + w > contentWidth + 1 && x > contentX) {
        wrapped = true;
        x = contentX;
        lineY += lineMaxH + gap;
        lineMaxH = 0;
      }
      void wrapped;
      const childBox = layoutNode(child, { x: x + childMarginLeft, y: lineY, width: w }, style);
      childBox.x = x + childMarginLeft;
      heights.push(childBox.height);
      lineMaxH = Math.max(lineMaxH, childBox.height);
      box.children.push(childBox);
      x += childMarginLeft + w + gap;
    }
    const contentHeight = lineY - cursorY + lineMaxH;
    const anyWrapped = lineY > cursorY;
    // justify-content / align-items handling for the tab bar + header rows.
    if (justifyContent === 'space-between') {
      // Already spread by flex widths; keep order.
    }
    if (alignItems === 'center' && !anyWrapped) {
      for (const childBox of box.children) {
        const centeredY = cursorY + (contentHeight - childBox.height) / 2;
        restack(childBox, childBox.x, centeredY);
        childBox.y = centeredY;
      }
    }
    box.height = contentHeight + padTop + padBottom;
  } else {
    // Column flow.
    const childBoxes = [];
    let y = cursorY;
    for (const child of childNodes) {
      const childBox = layoutNode(child, { x: contentX, y, width: contentWidth }, style);
      childBoxes.push(childBox);
      y += childBox.height + (px(parseStyle(child.attributes?.style)['margin-bottom']) || 0);
      y += gap;
    }
    if (childBoxes.length > 0) y -= gap;
    box.children = childBoxes;
    box.height = (y - box.y) + padTop + padBottom;
    // alignSelf:center children (welcome screen is column+center via alignItems center)
    if (alignItems === 'center') {
      for (const childBox of box.children) {
        const dx = (contentWidth - childBox.width) / 2;
        restack(childBox, childBox.x + dx, childBox.y);
        childBox.x += dx;
      }
    }
  }

  if (style['min-height'] !== undefined) {
    const mh = px(style['min-height']);
    if (box.height < mh) box.height = mh;
  }
  // Explicit RN `height` must win when content gives the box nothing to measure (childless
  // decorative rules/markers) — content taller than an explicit height keeps its height here
  // (overflow is visible, matching RN).
  if (style.height !== undefined && style.height !== 'auto') {
    const eh = px(style.height);
    if (isNum(eh) && eh > 0 && box.height < eh) box.height = eh;
  }
  box.y = cursorY - marginTop;
  box.height += marginTop + marginBottom;
  return box;
}

function restack(box, nx, ny) {
  const dy = ny - box.y, dx = nx - box.x;
  shift(box, dx, dy);
}

function shift(box, dx, dy) {
  box.x += dx; box.y += dy;
  if (box.textLines) {
    for (const line of box.textLines) { line.x += dx; line.y += dy; }
  }
  for (const img of box.images ?? []) { img.x += dx; img.y += dy; }
  for (const child of box.children ?? []) shift(child, dx, dy);
}

/** Wrap styled runs into lines that fit maxWidth. */
function wrapRuns(runs, maxWidth) {
  const lines = [];
  let current = [];
  let currentWidth = 0;
  for (const run of runs) {
    const fontSize = px(run.style['font-size']) || 14;
    const bold = (run.style['font-weight'] ?? '400') === '700' || run.style['font-weight'] === 'bold';
    const words = run.text.split(/(\s+)/).filter((w) => w.length > 0);
    for (const word of words) {
      const w = textWidth(word, fontSize, bold);
      if (currentWidth + w > maxWidth && current.length > 0 && word.trim().length > 0) {
        lines.push(current);
        current = [];
        currentWidth = 0;
        if (/^\s+$/.test(word)) continue;
      }
      current.push({ text: word, style: run.style, width: w, fontSize, bold });
      currentWidth += w;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

/** Paint the box tree into SVG. */
function paint(box, svg) {
  if (box.type === 'none') return;
  const s = box.style;
  const tagName = (box.node?.tagName ?? '').toLowerCase();
  const w = Math.max(0, box.width), h = Math.max(0, box.height);
  const bg = s['background-color'];
  const radius = Math.min(px(s['border-radius']), h / 2, w / 2);
  let fill = '';
  if (bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)') {
    fill = `<rect x="${r(box.x)}" y="${r(box.y)}" width="${r(w)}" height="${r(h)}" rx="${radius}" fill="${bg}"/>`;
  }
  // Borders (all-side and per-side; colour falls back to currentColor as browsers do).
  const bw = px(s['border-width']);
  const bc = s['border-color'] ?? '#141413';
  const bstyle = s['border-style'] ?? 'none';
  const sideW = {
    top: px(s['border-top-width']) || (bstyle !== 'none' ? bw : 0),
    right: px(s['border-right-width']) || (bstyle !== 'none' ? bw : 0),
    bottom: px(s['border-bottom-width']) || (bstyle !== 'none' ? bw : 0),
    left: px(s['border-left-width']) || (bstyle !== 'none' ? bw : 0)
  };
  const sideC = {
    top: s['border-top-color'] ?? bc,
    right: s['border-right-color'] ?? bc,
    bottom: s['border-bottom-color'] ?? bc,
    left: s['border-left-color'] ?? bc
  };
  const borders = tagName === 'img' ? [] : [];
  if (tagName !== 'img' && sideW.top > 0) borders.push(`<line x1="${r(box.x)}" y1="${r(box.y + sideW.top / 2)}" x2="${r(box.x + w)}" y2="${r(box.y + sideW.top / 2)}" stroke="${sideC.top}" stroke-width="${sideW.top}"/>`);
  if (sideW.bottom > 0) borders.push(`<line x1="${r(box.x)}" y1="${r(box.y + h - sideW.bottom / 2)}" x2="${r(box.x + w)}" y2="${r(box.y + h - sideW.bottom / 2)}" stroke="${sideC.bottom}" stroke-width="${sideW.bottom}"/>`);
  if (sideW.left > 0) borders.push(`<line x1="${r(box.x + sideW.left / 2)}" y1="${r(box.y)}" x2="${r(box.x + sideW.left / 2)}" y2="${r(box.y + h)}" stroke="${sideC.left}" stroke-width="${sideW.left}"/>`);
  if (sideW.right > 0) borders.push(`<line x1="${r(box.x + w - sideW.right / 2)}" y1="${r(box.y)}" x2="${r(box.x + w - sideW.right / 2)}" y2="${r(box.y + h)}" stroke="${sideC.right}" stroke-width="${sideW.right}"/>`);

  if (fill && box.node?.tagName) svg.push(`<!-- rect from ${box.node.tagName} ${(box.node.attributes?.class ?? '')} -->`);
  if (tagName !== 'img') svg.push(fill);
  for (const img of box.images ?? []) {
    svg.push(`<image x="${r(img.x)}" y="${r(img.y)}" width="${r(img.width)}" height="${r(img.height)}" href="${img.src}" xlink:href="${img.src}"/>`);
  }
  if (box.textLines) {
    for (const line of box.textLines) {
      const lineW = line.segs.reduce((a, b) => a + b.width, 0);
      let x = line.x;
      if (line.align === 'center') x = line.x + (line.width - lineW) / 2;
      const baseline = line.y + line.fontSize * 1.02;
      const parts = [];
      let cursor = x;
      for (const seg of line.segs) {
        const color = seg.style['color'] ?? '#141413';
        const fs = px(seg.style['font-size']) || line.fontSize;
        const dy = line.fontSize - fs;
        parts.push(
          `<tspan x="${r(cursor)}" y="${r(baseline + dy)}" font-size="${fs}" font-weight="${seg.bold ? 'bold' : 'normal'}" fill="${color}">${escapeXml(seg.text)}</tspan>`
        );
        cursor += seg.width;
      }
      if (parts.length > 0) {
        svg.push(`<text font-family="DejaVu Sans">${parts.join('')}</text>`);
      }
    }
  }
  for (const b of borders) svg.push(b);
  for (const child of box.children ?? []) paint(child, svg);
}

const r = (n) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------------------
const [htmlPath, outPath, widthArg, scaleArg] = process.argv.slice(2);
const width = parseInt(widthArg ?? '412', 10);
const scale = parseInt(scaleArg ?? '2', 10);

const html = readFileSync(htmlPath, 'utf8');
const root = parse(html);
const frame = root.querySelectorAll('div').find((d) => (d.attributes?.class ?? '').includes('frame'))
  ?? root.querySelector('body');

const laidOut = layoutNode(frame, { x: 0, y: 0, width }, {});
let contentHeight = 0;
function measure(box) {
  contentHeight = Math.max(contentHeight, box.y + box.height);
  for (const c of box.children ?? []) measure(c);
}
measure(laidOut);

const svgParts = [];
function countImages(box) {
  let n = (box.images?.length ?? 0);
  for (const c of box.children ?? []) n += countImages(c);
  return n;
}
paint(laidOut, svgParts);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${Math.ceil(contentHeight + 8)}" viewBox="0 0 ${width} ${Math.ceil(contentHeight + 8)}">
<rect width="${width}" height="${Math.ceil(contentHeight + 8)}" fill="#faf9f6"/>
${svgParts.join('\n')}
</svg>`;

if (outPath.endsWith('.svg')) {
  await (await import('node:fs')).writeFileSync(outPath, svg);
  console.log('svg written', outPath);
} else {
  const png = await sharp(Buffer.from(svg), { density: 96 * scale }).png().toBuffer();
  await sharp(png).toFile(outPath);
}
console.log(`rasterized ${outPath} (${width}x${Math.ceil(contentHeight + 8)} @${scale}x)`);
