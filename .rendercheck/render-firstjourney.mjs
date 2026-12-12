/**
 * Render evidence for the S29 event-first first journey (pilot polish round 4).
 *
 * Renders the REAL `App` component with react-native-web + react-dom/server, so what the owner
 * reviews is the same JSX that ships: the brand header with the Android status-bar inset, the quiet
 * preview marker, the one-time first-run explanation, the event workspace built from fixture facts,
 * and the secondary demo-persona switcher (no fixture IDs as product content). A second page shows
 * the host Overview-tab card exactly as the workspace renders it.
 *
 * Same honesty as the other render scripts: this proves structure, copy, ordering and accessible
 * names — it does NOT prove native Android layout, status-bar behaviour on a device, gestures, or
 * dynamic type. No emulator exists in this sandbox; that gap is stated in the records.
 *
 * Demo-mode wiring (mirrors the pilot profile): `EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED=true` and
 * `__DEV__` — the sandbox gate then allows demo identities; no provider env is set, so the runtime
 * resolves to `demo_only` and renders the demo entry, never the provider sign-in.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Sandbox environment for the render: development build + explicit demo-identity opt-in.
process.env.EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED = 'true';
delete process.env.EXPO_PUBLIC_SUPABASE_AUTH_ENABLED;
delete process.env.EXPO_PUBLIC_SUPABASE_URL;
delete process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
delete process.env.EXPO_PUBLIC_DEPLOYMENT;
globalThis.__DEV__ = true;

// App.tsx's single Metro asset require is routed here (see rn-alias.mjs) and inlined as a data URL
// so the brand icon is visible in the render.
const iconPng = readFileSync(
  fileURLToPath(new URL('../apps/mobile/assets/brand/catercube-icon.png', import.meta.url))
);
globalThis.__rnRequire = () => ({
  uri: `data:image/png;base64,${iconPng.toString('base64')}`
});

import { register } from 'node:module';
register('./rn-alias.mjs', import.meta.url);

const App = (await import('../apps/mobile/App.tsx')).default;
const { EventOverviewCard, PreviewChip } = await import(
  '../apps/mobile/src/first-journey-screens.tsx'
);
const { eventOverviewModel } = await import('../apps/mobile/src/first-journey.ts');
const { createInitialDemoBookings, DEMO_PRINCIPALS } = await import('@catercube/core');

const out = new URL('./out/', import.meta.url);
mkdirSync(out, { recursive: true });

/** Phone-width document wrapper so each page can be inspected like a device screenshot. */
function page(title, caption, body, maxWidth = 420) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
  html,body{margin:0;padding:0;background:#e8e4da;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  .frame{max-width:${maxWidth}px;margin:24px auto;padding:0}
  .caption{max-width:${maxWidth}px;margin:12px auto 0;font:600 12px/1.5 system-ui;color:#4a4a44;padding:0 4px}
  @media (max-width:460px){.frame{margin:0}.caption{padding:8px 4px}}
</style></head><body>
<div class="caption">${caption}</div>
<div class="frame">${body}</div>
</body></html>`;
}

function write(name, title, caption, element, maxWidth) {
  const html = page(title, caption, renderToStaticMarkup(element), maxWidth);
  writeFileSync(new URL(`./out/${name}`, import.meta.url), html);
  console.log(`rendered .rendercheck/out/${name} (${html.length} bytes)`);
}

// 1. Fresh launch: the full-screen welcome step (honest stand-in for sign-in — the build has no
//    real accounts), which the native branded splash precedes on the device.
write(
  'firstjourney-launch.html',
  'CaterCube pilot · fresh launch — welcome step',
  'Real App render · branded splash (native, not renderable here) → this welcome screen → the event workspace. Structure/copy evidence only, not native device layout.',
  React.createElement(App)
);

// 2. The host's first screen after the welcome: brand header (with the Android status-bar inset
//    padding), quiet preview chip, active-persona bar, and the event workspace (Overview first).
write(
  'firstjourney-workspace.html',
  'CaterCube pilot · event workspace (after the welcome)',
  'Real App render · brand header + preview chip + persona bar + the synthetic event + host tabs with Overview first.',
  React.createElement(App, { initialFirstRunSeen: true })
);

// 3. The host Overview-tab card on its own, with the persistent marker.
const overview = eventOverviewModel(createInitialDemoBookings()[0]);
write(
  'firstjourney-overview-tab.html',
  'CaterCube pilot · host Overview tab card',
  'Real EventOverviewCard + PreviewChip with the fixture-derived model. This is the tab content rendered inside the workspace frame on page 2.',
  React.createElement(
    'div',
    { style: { backgroundColor: '#faf9f6', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', minHeight: '100vh' } },
    React.createElement(PreviewChip),
    React.createElement(EventOverviewCard, { model: overview })
  )
);

// 4. The entry surface via the render seam (`initialDemoPrincipal={null}`): what the owner sees
//    after tapping "Switch role" — the event remains on screen, the demo personas collapse into a
//    compact secondary switcher, and no fixture ID is printed as product content.
write(
  'firstjourney-persona-switcher.html',
  'CaterCube pilot · persona switcher (after "Switch role")',
  'Real App render with the entry surface: event workspace + compact persona switcher. Production launches on page 1; this surface appears on demand.',
  React.createElement(App, { initialFirstRunSeen: true, initialDemoPrincipal: null })
);

// 5. The partner caterer's first screen (role-scoped, same treatment): the Orders tab leads with
//    event facts and a human status label instead of the DEMO-BK-101 booking ID and raw enum.
const vendorPrincipal = DEMO_PRINCIPALS.find((p) => p.role === 'vendor');
write(
  'firstjourney-vendor-view.html',
  'CaterCube pilot · partner caterer (after switching role)',
  'Real App render starting as the vendor persona: Orders tab with the same event, human status, and the least-privilege projection (exact client venue hidden).',
  React.createElement(App, { initialFirstRunSeen: true, initialDemoPrincipal: vendorPrincipal })
);

// 6. The field supervisor's first screen: Assigned Jobs with the same event-fact-first cards.
const supervisorPrincipal = DEMO_PRINCIPALS.find((p) => p.role === 'supervisor');
write(
  'firstjourney-supervisor-view.html',
  'CaterCube pilot · field supervisor (after switching role)',
  'Real App render starting as the supervisor persona: Assigned Jobs tab with the same event, human status, and safety-brief acknowledgements.',
  React.createElement(App, { initialFirstRunSeen: true, initialDemoPrincipal: supervisorPrincipal })
);
