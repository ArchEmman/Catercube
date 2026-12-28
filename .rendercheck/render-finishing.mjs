/**
 * Evidence render for the finishing pass (session 43).
 *
 * Server-renders the REAL App shell (not a mock) for the host tabs this pass touches — Overview,
 * Caterers (fixtures + receipt), Requests (tracking summary + timeline) — and the planner.
 * Same honesty as the rest of the harness: this proves structure, copy, DOM order and computed
 * colours at a given width. It does NOT prove native iOS/Android layout, gestures, safe areas,
 * dynamic type or screen-reader behaviour; no device exists in this sandbox.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.env.EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED = 'true';
delete process.env.EXPO_PUBLIC_SUPABASE_AUTH_ENABLED;
delete process.env.EXPO_PUBLIC_SUPABASE_URL;
delete process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
delete process.env.EXPO_PUBLIC_DEPLOYMENT;
globalThis.__DEV__ = true;

const __asset = (rel, mime) =>
  `data:${mime};base64,${readFileSync(new URL(rel, import.meta.url)).toString('base64')}`;
const __transparent =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
globalThis.__rnRequire = (id) => {
  const s = String(id);
  if (s.includes('paneer-tikka')) return { uri: __asset('../apps/mobile/assets/menu/paneer-tikka.jpg', 'image/jpeg') };
  if (s.includes('avial-appam')) return { uri: __asset('../apps/mobile/assets/menu/avial-appam.jpg', 'image/jpeg') };
  if (s.includes('dal-pulao')) return { uri: __asset('../apps/mobile/assets/menu/dal-pulao.jpg', 'image/jpeg') };
  if (s.includes('coconut-payasam')) return { uri: __asset('../apps/mobile/assets/menu/coconut-payasam.jpg', 'image/jpeg') };
  if (s.includes('dakshin-hearth')) return { uri: __asset('../apps/mobile/assets/vendor/dakshin-hearth.png', 'image/png') };
  if (s.includes('konkan-leaf')) return { uri: __asset('../apps/mobile/assets/vendor/konkan-leaf.png', 'image/png') };
  if (s.includes('catercube-icon')) return { uri: __asset('../apps/mobile/assets/brand/catercube-icon.png', 'image/png') };
  return { uri: __transparent };
};

import { register } from 'node:module';
register('./rn-alias.mjs', import.meta.url);

const { default: App } = await import('../apps/mobile/App.tsx');

const out = new URL('./out/', import.meta.url);
mkdirSync(out, { recursive: true });

function page(title, body, maxWidth = 420) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
  html,body{margin:0;padding:0;background:#f2ece4}
  .frame{max-width:${maxWidth}px;margin:0 auto}
</style></head><body><div class="frame">${body}</div></body></html>`;
}

const screens = [
  ['fin-overview', 'Overview', { initialTabId: 'overview' }],
  ['fin-caterers', 'Caterers', { initialTabId: 'discover' }],
  ['fin-requests', 'Requests', { initialTabId: 'bookings' }],
  ['fin-planner', 'Planner', { initialTabId: 'overview', initialBuilderOpen: true }]
];

const suffix =
  (process.env.CATERCUBE_SCREEN_MOTIF === 'off' ? '-nomotif' : '') +
  (process.env.CATERCUBE_RECEIPT_VARIANT === 'band' ? '-band' : '');
for (const [baseId, title, props] of screens) {
  const id = `${baseId}${suffix}`;
  const html = page(
    `CaterCube · ${title}`,
    renderToStaticMarkup(React.createElement(App, { initialFirstRunSeen: true, ...props }))
  );
  writeFileSync(new URL(`${id}.html`, out), html);
  console.log('wrote', id, html.length);
}
