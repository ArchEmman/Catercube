/**
 * Render evidence for the S30 event-builder slice (host planning flow).
 *
 * Renders the REAL builder components (`PlanEventCard`, `EventTimeline`) with react-native-web +
 * react-dom/server — the same JSX the owner will tap through on the LIVE preview. Three honest
 * states: the empty builder start, a filled draft with menu/allergens/quote/safety review, and the
 * client-facing request timeline at four lifecycle points. No mockups, no invented dishes or
 * prices: every label, rate, and flag comes from `@catercube/core` fixtures and the rule engine.
 *
 * Same honesty as the other render scripts: this proves structure, copy, ordering and accessible
 * names — it does NOT prove native Android layout, gestures, or dynamic type. No emulator exists
 * in this sandbox; that gap is stated in the captions.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Demo-mode wiring (mirrors the pilot profile) so any App-level import resolves to demo_only.
process.env.EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED = 'true';
delete process.env.EXPO_PUBLIC_SUPABASE_AUTH_ENABLED;
delete process.env.EXPO_PUBLIC_SUPABASE_URL;
delete process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
delete process.env.EXPO_PUBLIC_DEPLOYMENT;
globalThis.__DEV__ = true;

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

const { PlanEventCard, EventTimeline, OpsDispatchCard, EquipmentReturnCard, EquipmentDiscrepancyReviewCard, OrderedMenuCard } = await import(
  '../apps/mobile/src/event-builder-screens.tsx'
);
const {
  createEmptyDraft,
  selectVendor,
  addCustomAllergyEntry,
  addCustomDietaryEntry,
  builderQuote,
  logEquipmentReturn,
  setSpecialRequest,
  simulateOpsDispatch,
  submitEventRequest,
  toggleCustomization
} = await import('../apps/mobile/src/event-builder.ts');
const {
  acknowledgeVendorAllergyBrief,
  confirmFieldSafetyBriefRead,
  DEMO_PRINCIPALS,
  DEMO_VENDORS,
  transitionBookingStatus
} = await import('@catercube/core');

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

function write(name, title, caption, element, maxWidth = 420) {
  const html = page(title, caption, renderToStaticMarkup(element), maxWidth);
  writeFileSync(new URL(name, out), html);
  console.log(`wrote out/${name}`);
}

const noop = () => {};
const noopPatch = () => {};

// 1 · Builder start state — step 1 only, with the honest hint that a caterer must be chosen first.
const startDraft = createEmptyDraft();
write(
  'eventbuilder-start.html',
  'Event builder · start',
  'The builder as it opens on the Overview tab after Plan an event (also reachable from the My Events empty state): choose a verified caterer first. Every field is local to this device — the pilot-sandbox rule, not a demo shortcut: the real product would submit to the server, this build cannot, and the copy says so.',
  React.createElement(PlanEventCard, {
    draft: startDraft,
    vendors: DEMO_VENDORS,
    onDraft: noopPatch,
    onSubmit: noop,
    onClose: noop,
    submitting: false
  })
);

// 2 · A filled draft — vendor chosen, two dishes, allergy chips selected, terms accepted.
const filledDraft = (() => {
  const vendor = DEMO_VENDORS[0];
  let draft = selectVendor(createEmptyDraft(), vendor.id);
  draft = {
    ...draft,
    selectedItemIds: vendor.menuItems.slice(0, 2).map((i) => i.id),
    venueSummary: 'Community hall, 3rd cross, Indiranagar (synthetic)',
    hasAllergies: true,
    allergens: ['Peanuts'],
    dietaryPreferences: ['Pure Vegetarian'],
    freeTextNotes: 'Strict nut-free preparation; separate serving spoons.',
    acceptedTerms: true
  };
  const firstDish = vendor.menuItems[0];
  if (firstDish && firstDish.customizationOptions.length > 0) {
    draft = toggleCustomization(draft, firstDish.id, firstDish.customizationOptions[0]);
  }
  return draft;
})();
write(
  'eventbuilder-draft.html',
  'Event builder · filled draft',
  'A mid-flight plan against the first verified caterer: dishes with per-plate prices and declared allergens from the caterer menu, guest and day steppers inside the vendor range, the allergen lexicon (free text alone is not enough), the safety review, and the recomputed estimate with the pilot-sandbox rate notice. The send action stays enabled at every step: pressing it runs the real validation and reveals what is missing (see the errors page); a passing send stores the request locally as REQUESTED and contacts nobody.',
  React.createElement(PlanEventCard, {
    draft: filledDraft,
    vendors: DEMO_VENDORS,
    onDraft: noopPatch,
    onSubmit: noop,
    onClose: noop,
    submitting: false
  })
);

// 3 · Client-facing timeline at four lifecycle points — the core's own transition order.
write(
  'eventbuilder-timeline.html',
  'Request timeline · lifecycle states',
  'The timeline a host sees on each booking card, derived from the core transition table — not a new state machine: REQUESTED awaits the caterer; after acceptance the crew steps unlock; a completed event reads every stage done; a declined request collapses to one honest terminal line with no faked progress.',
  React.createElement(
    'div',
    null,
    ...['REQUESTED', 'VENDOR_ACCEPTED', 'CLOSED', 'VENDOR_REJECTED'].map((status) =>
      React.createElement(
        'div',
        {
          key: status,
          style: {
            background: '#ffffff',
            border: '1px solid #e4e0d6',
            borderRadius: 16,
            padding: 16,
            marginBottom: 12
          }
        },
        React.createElement(
          'div',
          { style: { fontSize: 14, fontWeight: 700, color: '#1c1c1a', marginBottom: 8 } },
          status
        ),
        React.createElement(EventTimeline, { status })
      )
    )
  )
);

// Sanity: the filled draft's estimate must come from the engine, not the page.
const quote = builderQuote(filledDraft, DEMO_VENDORS);
console.log('filled-draft engine estimate (paise):', quote?.clientTotalPaise);

// 4 · Journey completion: the builder-created event reaches VENDOR_ACCEPTED through the real core
// calls; the host then sees the honestly-labelled simulated dispatch card.
function acceptBuilderBooking() {
  const created = submitEventRequest(filledDraft, DEMO_PRINCIPALS.find((p) => p.role === 'client'), [], DEMO_VENDORS, '2026-12-04T06:30:00.000Z');
  if (!created.ok) throw new Error(`fixture chain failed: ${created.error ?? ''}`);
  const vendorPrincipal = DEMO_PRINCIPALS.find((p) => p.vendorId === created.booking.vendorId);
  const acked = acknowledgeVendorAllergyBrief(created.booking, vendorPrincipal, '2026-12-04T06:30:00.000Z', 'render evidence: vendor acknowledged');
  if (!acked.ok) throw new Error('render evidence ack failed');
  const accepted = transitionBookingStatus(acked.booking, 'VENDOR_ACCEPTED', vendorPrincipal, '2026-12-04T06:30:00.000Z', 'render evidence: vendor accepted');
  if (!accepted.ok) throw new Error('render evidence accept failed');
  return { booking: accepted.booking, accepted };
}
const accepted = acceptBuilderBooking().accepted;

write(
  'eventbuilder-dispatch.html',
  'Journey completion · simulated ops dispatch',
  'After the caterer accepts, the host card shows exactly what the simulated dispatch will assign — supervisor, crew, vehicle, and the guest-derived equipment plan — before the tap. Core authorization is untouched (field-team assignment stays ops-only in the real product); the tap runs the real core transition with the fixture ops-lead actor and a simulation note in the audit trail. The crew then continues through pickup, arrival, brief read, serving, equipment return, and the supervisor closeout, and the host timeline reads every stage done.',
  React.createElement(
    'div',
    null,
    React.createElement(OpsDispatchCard, {
      booking: accepted.booking,
      principals: DEMO_PRINCIPALS,
      onDispatch: () => {}
    }),
    React.createElement(
      'div',
      {
        style: {
          background: '#ffffff',
          border: '1px solid #e4e0d6',
          borderRadius: 16,
          padding: 16,
          marginTop: 12
        }
      },
      React.createElement(EventTimeline, { status: 'OPERATIONS_ASSIGNED' })
    )
  )
);
console.log('dispatch evidence: vendor-accepted booking', accepted.booking.id.length > 0 ? '(record built through the real chain)' : '');

// 5 · Equipment reconciliation: the crew's return form (mid-edit: one plate missing, one dish
// damaged) and the supervisor's review card for the logged discrepancy — records built through the
// real core chain.
const servingRecord = (() => {
  const supervisor = DEMO_PRINCIPALS.find((p) => p.role === 'supervisor');
  const fieldWorker = DEMO_PRINCIPALS.find((p) => p.role === 'field_worker');
  const chain = acceptBuilderBooking();
  const dispatched = simulateOpsDispatch(chain.booking, DEMO_PRINCIPALS, '2026-12-04T06:30:00.000Z');
  if (!dispatched.ok) throw new Error('render evidence dispatch failed');
  let rec = dispatched.booking;
  for (const toStatus of ['PICKUP_COMPLETED', 'ARRIVED_AT_VENUE']) {
    const step = transitionBookingStatus(rec, toStatus, fieldWorker, '2026-12-04T06:30:00.000Z', 'render evidence: stage');
    if (!step.ok) throw new Error('render evidence stage failed');
    rec = step.booking;
  }
  const brief = confirmFieldSafetyBriefRead(rec, fieldWorker, '2026-12-04T06:30:00.000Z', 'render evidence: brief read');
  if (!brief.ok) throw new Error('render evidence brief failed');
  rec = brief.booking;
  const serving = transitionBookingStatus(rec, 'SERVING_STARTED', fieldWorker, '2026-12-04T06:30:00.000Z', 'render evidence: serving');
  if (!serving.ok) throw new Error('render evidence serving failed');
  void supervisor;
  return serving.booking;
})();

const defaults = {
  chafingDishes: servingRecord.equipment.chafingDishesSent,
  plates: servingRecord.equipment.platesSent,
  servingUtensils: servingRecord.equipment.servingUtensilsSent
};
const fieldWorker = DEMO_PRINCIPALS.find((p) => p.role === 'field_worker');
const discrepant = logEquipmentReturn(servingRecord, fieldWorker, '2026-12-04T06:30:00.000Z', {
  returned: { ...defaults, plates: defaults.plates - 1 },
  damaged: { chafingDishes: 1, plates: 0, servingUtensils: 0 },
  note: 'One plate left at the venue wash area; one dish lid cracked.'
});
if (!discrepant.ok) throw new Error('render evidence return failed');

write(
  'eventbuilder-reconciliation.html',
  'Equipment reconciliation · crew return + supervisor review',
  'The crew return form (top) starts from everything-accounted-for; the crew lowers a returned count or raises a damaged count with steppers and the discrepancy preview updates live (that interaction is smoke-proved — this static page shows the resting state). The log button stays unavailable until a note explains what happened. Below: the assigned supervisor reviews the logged discrepancy — sent/returned/missing/damaged per item plus the crew note — before signing off the closeout through the existing supervisor rule; the review lands in the audit trail. Demo-only: no stock update, charge, or replacement is implied.',
  React.createElement(
    'div',
    null,
    React.createElement('div', { style: { fontSize: 13, fontWeight: 700, color: '#4a4a44', margin: '8px 0' } }, 'Crew · logging the return'),
    React.createElement(EquipmentReturnCard, {
      booking: servingRecord,
      onLog: () => {}
    }),
    React.createElement('div', { style: { fontSize: 13, fontWeight: 700, color: '#4a4a44', margin: '16px 0 8px' } }, 'Supervisor · reviewing the logged discrepancy'),
    React.createElement(EquipmentDiscrepancyReviewCard, {
      booking: discrepant.booking,
      onSignOff: () => {}
    })
  )
);
console.log('reconciliation evidence: discrepancy', discrepant.ok ? 'recorded through the real chain' : 'FAILED');

// 6 · V2-A: the caterer's customized order — dishes + host choices resolved from the least-
// privilege projection of the vendor-accepted builder-created record.
const orderedVendor = DEMO_VENDORS.find((v) => v.id === accepted.booking.vendorId);
write(
  'eventbuilder-customization.html',
  'V2-A · menu customization — host choices reach the caterer',
  'Top: the builder with a declared customization option chosen on the first dish (per-dish toggle chips; the engine, not the UI, validates every option against the dish\'s declared list). Bottom: the caterer\'s order card — ordered dishes with per-plate prices and the host\'s customization choices, resolved from the least-privilege projection (selectedMenuItemIds + selectedCustomizations) against the declared vendor catalog. The choices ride the real core seam (menuSelections[].customizations) onto the booking record.',
  React.createElement(
    'div',
    null,
    React.createElement(PlanEventCard, {
      draft: filledDraft,
      vendors: DEMO_VENDORS,
      onDraft: noopPatch,
      onSubmit: noop,
      onClose: noop,
      submitting: false
    }),
    React.createElement('div', { style: { fontSize: 13, fontWeight: 700, color: '#4a4a44', margin: '16px 0 8px' } }, 'Caterer · the customized order'),
    orderedVendor
      ? React.createElement(OrderedMenuCard, {
          orderedItemIds: accepted.booking.selectedMenuItemIds,
          selectedCustomizations: accepted.booking.selectedCustomizations,
          vendor: orderedVendor
        })
      : null
  )
);
console.log('customization evidence: record carries', Object.keys(accepted.booking.selectedCustomizations ?? {}).length, 'customized dish(es)');

// 7 · V1 findings round 2 — a failed send attempt: the visible error summary, the venue
// requirement beside the field, and inline errors. Send is enabled; the attempt reveals.
const errorDraft = (() => {
  const vendor = DEMO_VENDORS[0];
  let draft = selectVendor(createEmptyDraft(), vendor.id);
  draft = {
    ...draft,
    selectedItemIds: [vendor.menuItems[0].id],
    // venue empty and terms unchecked on purpose — the two errors this page shows.
    venueSummary: '',
    acceptedTerms: false
  };
  return draft;
})();
write(
  'eventbuilder-errors.html',
  'Event builder · failed send reveals errors',
  'Pressing Send with an incomplete plan RUNS the real core validation: every problem appears at once in a visible, announced error summary above the button (venue and terms here), inline beside each field, and the form focuses and scrolls to the first invalid field — the venue input. The venue requirement (6 to 240 characters, with an example the engine accepts) sits beside the field before any attempt. Nothing is silently disabled: the button only waits while a send is actually in progress.',
  React.createElement(PlanEventCard, {
    draft: errorDraft,
    vendors: DEMO_VENDORS,
    onDraft: noopPatch,
    onSubmit: noop,
    onClose: noop,
    submitting: false,
    fieldErrors: {
      venueSummary: 'Describe the venue so the crew can plan pickup and setup.',
      acceptedTermsVersion:
        'Accept the current booking terms to submit a request. Terms may have changed since the page loaded.'
    },
    validationNonce: 1,
    onFieldErrorsChange: noop
  })
);

// 8 · V1 findings round 2 — per-dish special request + user-reported allergy/dietary entries.
const customDraft = (() => {
  let draft = { ...filledDraft };
  const firstDish = DEMO_VENDORS[0].menuItems[0];
  draft = setSpecialRequest(draft, firstDish.id, 'no garnish');
  draft = addCustomAllergyEntry(draft, 'kiwi — guest-reported');
  draft = addCustomDietaryEntry(draft, 'low-sodium');
  return draft;
})();
write(
  'eventbuilder-custom.html',
  'Event builder · special requests and user-reported entries',
  'Three distinct channels, never mixed: the caterer\u2019s declared option chips (agreed choices), a per-dish SPECIAL REQUEST in the host\u2019s own words (a request the caterer must confirm \u2014 it says so under the field and never touches price or declared options), and USER-REPORTED allergy/dietary entries added alongside the recognized lists (dashed chips marked \u201cyour entry\u201d, with the honest note: not verified, not an allergen-free guarantee, no automatic menu-safety check). The recognized allergen lexicon stays the only channel the safety engine treats as a declaration.',
  React.createElement(PlanEventCard, {
    draft: customDraft,
    vendors: DEMO_VENDORS,
    onDraft: noopPatch,
    onSubmit: noop,
    onClose: noop,
    submitting: false
  })
);
