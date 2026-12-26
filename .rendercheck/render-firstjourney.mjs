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
import { readFileSync as __readAsset } from 'node:fs';
const __asset = (rel, mime) =>
  `data:${mime};base64,${__readAsset(new URL(rel, import.meta.url)).toString('base64')}`;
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

const App = (await import('../apps/mobile/App.tsx')).default;
const { EventOverviewCard, PreviewChip } = await import(
  '../apps/mobile/src/first-journey-screens.tsx'
);
const { eventOverviewModel } = await import('../apps/mobile/src/first-journey.ts');
const { createInitialDemoBookings, DEMO_PRINCIPALS } = await import('@catercube/core');
const {
  createEmptyDraft,
  selectVendor,
  setSpecialRequest,
  addCustomAllergyEntry,
  addCustomDietaryEntry,
  builderSafetyReview,
  submitEventRequest
} = await import('../apps/mobile/src/event-builder.ts');
const { DEMO_VENDORS } = await import('@catercube/core');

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

// 0. Native splash appearance, from the real app.json splash config (backgroundColor #0d0d0b +
//    catercube-logo.png, resizeMode contain): what Android shows while the bundle loads. This is
//    the configured appearance rendered from the same asset + colour — not a device screenshot.
const logoPng = readFileSync(
  fileURLToPath(new URL('../apps/mobile/assets/brand/catercube-logo.png', import.meta.url))
);
const splashBody = `<div style=\"background:#0d0d0b;height:100vh;display:flex;align-items:center;justify-content:center\"><img src=\"data:image/png;base64,${logoPng.toString('base64')}\" alt=\"CaterCube logo\" style=\"max-width:70%;max-height:40%\"/></div>`;
writeFileSync(
  new URL('./out/firstjourney-splash.html', import.meta.url),
  page(
    'CaterCube pilot · loading screen (native splash, configured appearance)',
    'Native loading screen from the app.json splash config (backgroundColor #0d0d0b + catercube-logo.png, contain). Android shows this while the app loads, before the welcome below. Rendered here from the same config values — not a device screenshot.',
    splashBody
  )
);
console.log('rendered .rendercheck/out/firstjourney-splash.html');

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

// 2b. The planner open on Overview (V1 remediation, render seam): the prominent Plan an event
//     action in its open state — Close planner returns to the event card with the draft kept.
write(
  'firstjourney-planner-open.html',
  'CaterCube pilot · event planner open on Overview',
  'Real App render with the planner open on the Overview tab (render seam): the step flow sits where Plan an event was tapped, and Close planner returns to the event card + action — closing or Android Back keeps the draft.',
  React.createElement(App, { initialFirstRunSeen: true, initialBuilderOpen: true })
);

// 3. The host Overview-tab card on its own, with the persistent marker.
const overview = eventOverviewModel(createInitialDemoBookings()[0]);
write(
  'firstjourney-overview-tab.html',
  'CaterCube pilot · host Overview tab card',
  'Real EventOverviewCard + PreviewChip with the fixture-derived model. This is the tab content rendered inside the workspace frame on page 2.',
  React.createElement(
    'div',
    { style: { backgroundColor: '#eef1f3', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', minHeight: '100vh' } },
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

// ---------------------------------------------------------------------------
// Evidence index (generated so the out/ folder is fully reproducible from scripts).
// ---------------------------------------------------------------------------
const INDEX_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>CaterCube pilot · round-4 render evidence</title>
<style>
  html,body{margin:0;padding:0;background:#e8e4da;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  h1{font-size:16px;color:#141413;margin:20px 16px 4px}
  p.note{font-size:12px;color:#4a4a44;margin:0 16px 16px;line-height:1.5;max-width:560px}
  a.card{display:block;margin:0 16px 12px;padding:12px 14px;background:#ffffff;border:1px solid #dfd9cd;border-radius:12px;text-decoration:none;color:#141413}
  a.card b{display:block;font-size:14px}
  a.card span{display:block;font-size:12px;color:#4a4a44;margin-top:2px;line-height:1.4}
</style></head><body>
<h1>CaterCube pilot — round 4 render evidence (the real App, inline-styled HTML)</h1>
<p class="note">Every page below is the real component JSX server-rendered with inline styles from
the project's own tokens — no mockups, no AI-generated images. Tap a card to open that screen.
PNG copies sit beside each page if you ever need a single image.</p>
<a class="card" href="live.html"><b>★ LIVE — tap through the real app in your browser</b>
<span>The actual app components running on react-native-web: welcome → Explore the preview → the event workspace → tabs → Switch role → personas → vendor/supervisor views. Same code as the APK (entrance animation plays on the device; the browser preview shows the resting screens).</span></a>
<a class="card" href="firstjourney-splash.html"><b>0 · Loading screen (native splash)</b>
<span>What Android shows while the app loads: dark brand background, centered logo — straight from the app.json splash config. It appears for a moment, then the welcome takes over.</span></a>
<a class="card" href="firstjourney-launch.html"><b>1 · Fresh launch — welcome step</b>
<span>The full-screen welcome right after the splash: what is simulated, what is off, one "Explore the preview" action. The honest stand-in for sign-in (this pilot build has no real accounts).</span></a>
<a class="card" href="firstjourney-workspace.html"><b>2 · Event workspace (after the welcome)</b>
<span>Brand header (Android status-bar inset) → "Preview · Demo data" chip → persona bar → the synthetic event: menu + allergens, quote ₹1,10,330 + rate notice, allergy brief, equipment → host tabs with Overview first, plus the prominent Plan an event action.</span></a>
<a class="card" href="firstjourney-planner-open.html"><b>2b · Event planner open on Overview</b>
<span>Plan an event opened on the Overview tab: the full step flow with a Close planner control — closing (or Android Back) returns to the event card and keeps the draft.</span></a>
<a class="card" href="firstjourney-persona-switcher.html"><b>3 · Persona switcher (after "Switch role")</b>
<span>The event stays on screen; demo personas collapse into a compact secondary "Explore the pilot as" list, each group stating what that persona does. No fixture IDs anywhere.</span></a>
<a class="card" href="firstjourney-vendor-view.html"><b>4 · Partner caterer view</b>
<span>Role-scoped Orders tab: same event, human status labels, least-privilege projection (exact client venue hidden from the vendor), vendor action buttons.</span></a>
<a class="card" href="firstjourney-supervisor-view.html"><b>5 · Field supervisor view</b>
<span>Assigned Jobs: "80 Guests · Hall B", safety-brief acknowledgements, pickup/safety-read actions.</span></a>
<a class="card" href="firstjourney-overview-tab.html"><b>6 · Host Overview tab card</b>
<span>The event workspace card + the quiet preview chip, as the tab renders inside the app frame.</span></a>
<a class="card" href="firstjourney-vendor-requests.html"><b>7 · Caterer view of special requests + user-reported entries</b>
<span>V1 findings round 2: the REAL App as the vendor persona for a request built through the real core chain — safety brief carrying user-reported allergy/dietary entries BEFORE the acknowledgement control, ordered dishes, and the per-dish special request with confirm-or-decline wording; exact client venue still hidden.</span></a>
<a class="card" href="firstjourney-host-requests.html"><b>8 · Host view of their own pending special request</b>
<span>The same request as the host sees it on My Events: the brief with user-reported entries and the dish special request marked not agreed until the caterer confirms — the card the post-send route hint points to.</span></a>
</body></html>`;
writeFileSync(new URL('./out/index.html', import.meta.url), INDEX_HTML);
console.log('rendered .rendercheck/out/index.html');

// — V1 findings round 2: the caterer's view of a request carrying per-dish special requests and
// user-reported allergy/dietary entries — built through the REAL core chain, then rendered in the
// REAL App as the vendor persona (brief visible BEFORE the acknowledgement button).
const vendorRequestBooking = (() => {
  const vendor = DEMO_VENDORS[0];
  const client = DEMO_PRINCIPALS.find((p) => p.role === 'client');
  let draft = selectVendor(createEmptyDraft(), vendor.id);
  draft = {
    ...draft,
    selectedItemIds: [vendor.menuItems[0].id],
    venueSummary: 'Community hall, 3rd cross, Indiranagar (synthetic)',
    hasAllergies: true,
    allergens: ['Peanuts'],
    dietaryPreferences: ['Pure Vegetarian'],
    acceptedTerms: true
  };
  draft = setSpecialRequest(draft, vendor.menuItems[0].id, 'no garnish');
  draft = addCustomAllergyEntry(draft, 'kiwi — guest-reported');
  draft = addCustomDietaryEntry(draft, 'low-sodium');
  const review = builderSafetyReview(draft, DEMO_VENDORS);
  draft = { ...draft, acknowledgedFlagIds: review.acknowledgementFlagIds };
  const result = submitEventRequest(
    draft,
    client,
    [],
    DEMO_VENDORS,
    '2026-12-04T06:30:00.000Z'
  );
  if (!result.ok) throw new Error(`vendor-request fixture failed: ${result.error ?? ''}`);
  return result.booking;
})();
const vendorRequestPrincipal = DEMO_PRINCIPALS.find((p) => p.role === 'vendor');
write(
  'firstjourney-host-requests.html',
  'Real App render · host view of their own special request',
  'The host\u2019s own booking card for the same request: the safety brief with the user-reported entries, and the dish special request shown as pending \u2014 not agreed until the caterer confirms. This is the card the route-hint banner points to after send.',
  React.createElement(App, {
    initialFirstRunSeen: true,
    initialDemoPrincipal: DEMO_PRINCIPALS.find((p) => p.role === 'client'),
    initialTabId: 'bookings',
    initialBookings: [vendorRequestBooking]
  })
);
write(
  'firstjourney-vendor-requests.html',
  'Real App render · caterer view of special requests and user-reported entries',
  'The same request card the caterer sees, rendered from the REAL App as the vendor persona: the safety brief carries the user-reported allergy and dietary entries (clearly labelled, with the no-guarantee / no-automatic-check note) BEFORE the acknowledgement control, the ordered-menu card lists the declared choices, and the per-dish special request appears with the confirm-or-decline wording. Least privilege is unchanged: the exact client venue stays hidden from the vendor.',
  React.createElement(App, {
    initialFirstRunSeen: true,
    initialDemoPrincipal: vendorRequestPrincipal,
    initialTabId: 'incoming',
    initialBookings: [vendorRequestBooking]
  })
);
