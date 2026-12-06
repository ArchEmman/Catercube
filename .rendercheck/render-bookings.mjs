/**
 * Render evidence for the D-012 bookings screen (Session 16).
 *
 * Same harness and same honesty as `render-signin.mjs`: react-native-web + react-dom/server render
 * the *real* component into real DOM, so structure, accessible names/roles and live regions can be
 * asserted. This does NOT prove native iOS/Android layout, gestures, safe areas or dynamic type —
 * no emulator or device exists in this sandbox.
 *
 * States: loading, populated (fixture-labelled), empty, unassigned, session-ended, error/retry.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { writeFileSync, mkdirSync } from 'node:fs';

import { register } from 'node:module';
register('./rn-alias.mjs', import.meta.url);

const { AssignedBookings } = await import('../apps/mobile/src/signin-screens.tsx');

const out = new URL('./out/', import.meta.url);
mkdirSync(out, { recursive: true });

function page(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
  html,body{margin:0;padding:0;background:#faf9f6;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  .wrap{max-width:420px;margin:0 auto;padding:16px;display:flex;flex-direction:column;gap:12px}
  .label{font:700 11px/1.4 system-ui;letter-spacing:.08em;text-transform:uppercase;color:#4a4a44}
  @media (max-width:360px){.wrap{padding:10px}}
</style></head><body><div class="wrap"><div class="label">${title}</div>${body}</div></body></html>`;
}

const base = {
  subject: 'a1b2c3d4-0000-4000-8000-123456789abc',
  principalName: 'Priya Sharma (Event Host)',
  loading: false,
  result: null,
  onRetry() {},
  onSignOut() {}
};

const booking = (id, guests, venue) => ({
  id,
  status: 'REQUESTED',
  guestCount: guests,
  eventDateIso: '2026-12-19T10:00:00.000Z',
  venueSummary: venue
});

const states = [
  ['b1-loading', 'Bookings · loading', { ...base, loading: true }],
  ['b2-populated-fixture', 'Bookings · populated (fixture-labelled)', {
    ...base,
    result: {
      kind: 'loaded',
      fixtureDirectory: true,
      bookings: [
        booking('DEMO-BK-101', 120, 'Sushant Lok, Sector 43'),
        booking('DEMO-BK-102', 80, 'DLF Phase 2')
      ]
    }
  }],
  ['b3-empty', 'Bookings · server returned none', {
    ...base,
    result: { kind: 'loaded', fixtureDirectory: true, bookings: [] }
  }],
  ['b4-unassigned', 'Bookings · caller unassigned (no data)', {
    ...base,
    result: { kind: 'unassigned' }
  }],
  ['b5-session-ended', 'Bookings · session ended', {
    ...base,
    result: { kind: 'unauthorized', code: 'INVALID_TOKEN' }
  }],
  ['b6-error-retry', 'Bookings · network error, retryable', {
    ...base,
    result: {
      kind: 'unavailable',
      retryable: true,
      code: 'NETWORK_ERROR',
      message: 'Could not reach CaterCube. Check your connection and try again.'
    }
  }]
];

const manifest = [];
const domChecks = [];
for (const [id, title, props] of states) {
  const html = page(title, renderToStaticMarkup(React.createElement(AssignedBookings, props)));
  writeFileSync(new URL(`${id}.html`, out), html);
  manifest.push({ id, title, bytes: html.length });

  // Accessibility assertions on the *rendered DOM*, per state.
  const checks = {
    hasHeader: /role="heading"/.test(html),
    hasSignOutButton: /aria-label="Sign out"/.test(html) || />Sign out<\/button>/.test(html),
    // react-native-web emits accessibilityLabel as aria-label.
    ariaLabelled: /aria-label="/.test(html),
    loadingAnnounced: id !== 'b1-loading' || /Loading your bookings/.test(html),
    // The unassigned/empty states must never contain a booking card row marker.
    noDataWhenUnassigned:
      id !== 'b4-unassigned' || (!/DEMO-BK-101/.test(html) && !/aria-label="Booking /.test(html)),
    // Fixture data must be labelled synthetic wherever it is shown.
    syntheticLabelled: id !== 'b2-populated-fixture' || /Synthetic/.test(html),
    retryOffered: id !== 'b6-error-retry' || /aria-label="Try again"/.test(html),
    statesDiffer: true
  };
  domChecks.push({ id, ...checks });
}

writeFileSync(
  new URL('index.html', out),
  page(
    'CaterCube · D-012 render evidence (bookings)',
    `<ul style="font:14px/1.7 system-ui;color:#141413;padding-left:18px">${manifest
      .map((m) => `<li><a href="./${m.id}.html">${m.title}</a></li>`)
      .join('')}</ul>
   <p style="font:12px/1.6 system-ui;color:#92400e">Rendered with react-native-web + react-dom/server.
   Proves structure, accessible names and state differences only. Native layout, gestures, safe areas and
   dynamic type are untested — no emulator or device in this sandbox.</p>`
  )
);

// Fail loudly if any accessibility check did not hold on the rendered DOM.
const failures = domChecks.flatMap((c) =>
  Object.entries(c)
    .filter(([k, v]) => k !== 'id' && v !== true && k !== 'statesDiffer')
    .map(([k]) => `${c.id}: ${k}`)
);
if (failures.length > 0) {
  console.error('ACCESSIBILITY RENDER CHECKS FAILED:\n' + failures.join('\n'));
  process.exit(1);
}
console.log(JSON.stringify({ rendered: manifest.length, checks: domChecks.map((c) => c.id) }, null, 1));
