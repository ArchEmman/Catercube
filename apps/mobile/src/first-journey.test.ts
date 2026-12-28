import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  createInitialDemoBookings,
  DEMO_PRINCIPALS,
  type BookingStatus
} from '@catercube/core';
import {
  defaultDemoPrincipal,
  displayNextStep,
  eventOverviewModel,
  humanStatus,
  nextStepGuidance,
  FIRST_RUN_ACK,
  FIRST_RUN_BODY,
  FIRST_RUN_HEADLINE,
  FIRST_RUN_SMALLPRINT,
  PREVIEW_MARKER
} from './first-journey.ts';

/**
 * S29 polish — the event-first first journey.
 *
 * The pilot's first screen must be a working event, not a sandbox identity chooser, and internal
 * fixture IDs must never appear as ordinary product content. These tests pin the derived model to
 * existing fixture facts (no invented dishes, prices, or claims) and the App wiring to the
 * event-first contract — the same render-free source-guard style the other suites use.
 */

const ALL_STATUSES: readonly BookingStatus[] = [
  'DRAFT',
  'REQUESTED',
  'VENDOR_ACCEPTED',
  'VENDOR_REJECTED',
  'OPERATIONS_ASSIGNED',
  'PICKUP_COMPLETED',
  'ARRIVED_AT_VENUE',
  'SERVING_STARTED',
  'EQUIPMENT_RETURNED',
  'CLOSED',
  'CANCELLED'
];

describe('first journey: default demo session', () => {
  it('starts as the event host (client), the journey evaluators are asked to walk', () => {
    const host = defaultDemoPrincipal();
    assert.equal(host.role, 'client');
    assert.ok(DEMO_PRINCIPALS.includes(host), 'the default principal is a real fixture principal');
  });
});

describe('first journey: status language', () => {
  it('every booking status maps to non-empty product language (exhaustive)', () => {
    for (const status of ALL_STATUSES) {
      const label = humanStatus(status);
      assert.ok(label.length > 0, `${status} needs product copy`);
    }
  });

  it('the seeded booking status reads as crew-assigned prep, not a raw enum', () => {
    const booking = createInitialDemoBookings()[0]!;
    assert.equal(booking.status, 'OPERATIONS_ASSIGNED');
    assert.notEqual(humanStatus(booking.status), 'OPERATIONS_ASSIGNED');
    assert.match(humanStatus(booking.status), /Crew assigned/);
  });
});

describe('first journey: the event overview model is fixture-faithful', () => {
  const booking = createInitialDemoBookings()[0]!;
  const model = eventOverviewModel(booking);

  it('renders no internal fixture IDs anywhere in the model (list keys stay keys)', () => {
    // MenuHighlight.key exists only so React lists can key rows; it is excluded here because the
    // source guard below pins `.key` away from rendered text.
    const serialized = JSON.stringify({
      ...model,
      menuHighlights: model.menuHighlights.map((item) => ({
        name: item.name,
        category: item.category,
        allergenNote: item.allergenNote
      }))
    });
    for (const forbidden of [
      'DEMO-BK-101',
      'demo_client_1',
      'demo_vendor_spice',
      'demo_vendor_coastal',
      'demo_fw_1',
      'demo_sup_1',
      'item_paneer_tikka',
      'item_avial_stew',
      'item_dal_makhani',
      'item_elaneer_payasam'
    ]) {
      assert.ok(!serialized.includes(forbidden), `fixture id must not surface as product content: ${forbidden}`);
    }
  });

  it('shows the event facts exactly as the fixture states them', () => {
    assert.match(model.dateLabel, /18 Dec[^\d]*2026/);
    assert.match(model.dateLabel, /6:30 pm IST/);
    assert.match(model.dateLabel, /IST/);
    assert.equal(model.guestCount, 80);
    assert.equal(model.venue, 'Hall B, Indiranagar Club Courtyard (Synthetic Venue)');
    assert.equal(model.catererName, 'Dakshin Hearth Kitchens (Synthetic Fixture)');
    assert.match(model.statusLabel, /Crew assigned/);
  });

  it('lists the booked menu items, in the order the host chose them', () => {
    const fixtureNames = [
      'Charcoal Paneer Tikka Skewers',
      'Heirloom Vegetable Avial & Appam',
      'Slow-Simmered Black Dal & Saffron Pulao',
      'Tender Coconut Payasam (Nut-Free Option)'
    ];
    assert.equal(model.menuHighlights.length, fixtureNames.length);
    model.menuHighlights.forEach((item, index) => {
      assert.equal(item.name, fixtureNames[index]);
    });
    assert.match(model.menuHighlights[0]!.allergenNote, /Dairy/);
  });

  it('keeps the quote honest: snapshot total, per-item lines absent, configured-rate notice intact', () => {
    assert.match(model.totalEstimateLabel, /₹/);
    assert.match(model.totalEstimateLabel, /Total Estimate/);
    assert.ok(model.rateNotice !== null && model.rateNotice.length > 0);
    assert.equal(model.rateNotice, booking.quoteSnapshot.isConfiguredRateNotice);
  });

  it('carries the allergy and dietary brief verbatim, including the host notes', () => {
    assert.equal(model.allergensLabel, 'Peanuts, Tree Nuts');
    assert.equal(model.dietaryLabel, 'Jain-friendly counter (20 guests)');
    assert.match(model.hostNotesLabel, /nut-free/i);
    assert.equal(model.vendorAckLabel, 'Caterer confirmed the allergy brief');
    assert.equal(model.fieldReadLabel, 'Field team has not read the brief yet');
  });

  it('summarises the dispatched equipment with the fixture counts', () => {
    assert.match(model.equipmentLine, /8 chafing dishes/);
    assert.match(model.equipmentLine, /100 plates/);
    assert.match(model.equipmentLine, /16 serving utensils/);
  });
});

describe('first journey: disclosure copy', () => {
  it('the persistent marker is short, quiet, and states both demo facts', () => {
    assert.equal(PREVIEW_MARKER, 'Preview build — demo data on this device');
  });

  it('the first-run explanation is unmistakable about simulation and sign-in', () => {
    assert.ok(FIRST_RUN_HEADLINE.length > 0);
    assert.match(FIRST_RUN_BODY, /simulated/i);
    assert.match(FIRST_RUN_BODY, /no real sign-in/i);
    assert.equal(FIRST_RUN_ACK, 'Explore the preview');
    assert.match(FIRST_RUN_SMALLPRINT, /demo event host/);
  });
});

describe('first journey: product-journey presentation (visual redesign)', () => {
  const screens = readFileSync(
    fileURLToPath(new URL('./first-journey-screens.tsx', import.meta.url)),
    'utf8'
  );
  /* Session 43: the rail became ONE shared component (motif.tsx) used by the overview, the
     tracking card and the harness pages, so the state cues and the screen-reader sentence now
     live there. The intent of these assertions is unchanged. */
  const motif = readFileSync(fileURLToPath(new URL('./motif.tsx', import.meta.url)), 'utf8');

  it('the welcome screen shows the four-stage journey alongside the pinned disclosure copy', () => {
    assert.match(screens, /export function JourneyStrip/);
    assert.match(screens, /One event, start to finish/);
    assert.match(screens, /simulated — nothing leaves this device/);
    // The strip is presentational: no press targets inside it.
    const strip = screens.slice(screens.indexOf('export function JourneyStrip'), screens.indexOf('export function StageRibbon'));
    assert.doesNotMatch(strip, /Pressable/, 'the journey strip must not add interactive elements');
  });

  it('stage progress derives from the record (every stored booking is post-send)', () => {
    const fixture = createInitialDemoBookings()[0];
    assert.ok(fixture);
    const model = eventOverviewModel(fixture!);
    assert.equal(model.journeyStageIndex, 3, 'stages 01-03 complete, 04 Track current');
    assert.match(screens, /export function StageRibbon/);
    assert.match(screens, /<StageRail stageIndex=\{stageIndex\} tone=\{tone\} \/>/);
    assert.match(motif, /export function StageRail/);
    // Non-colour cue for the current stage (bold label + haloed mark + the word "Now"), plus a
    // full screen-reader sentence naming every stage and its state.
    assert.match(motif, /railLabelNow/);
    assert.match(motif, /Journey: \$\{summary\}/);
    // One icon per stage, from the installed family.
    assert.match(motif, /icon: 'calendar'/);
    assert.match(motif, /icon: 'shield'/);
    assert.match(motif, /icon: 'send'/);
    assert.match(motif, /icon: 'route'/);
  });
});

describe('first journey: welcome reduced-motion guard (V1 delivery)', () => {
  const screensSource = readFileSync(
    fileURLToPath(new URL('./first-journey-screens.tsx', import.meta.url)),
    'utf8'
  );

  it('motion is blocked until the platform preference is KNOWN (no assume-allowed race)', () => {
    assert.match(
      screensSource,
      /useState<MotionPreferenceState>\('unknown'\)/,
      'initial state must be unknown, which blocks motion'
    );
    assert.match(
      screensSource,
      /motionState === 'full'/,
      'the entrance must run only in the known-allowed state'
    );
    assert.match(screensSource, /createReducedMotionTracker\(/, 'must track via the race-free tracker');
    assert.match(
      screensSource,
      /accessibilityReducedMotionSource\(AccessibilityInfo\)/,
      'must use the real platform source'
    );
    assert.doesNotMatch(
      screensSource,
      /isReduceMotionEnabled\(\)\s*\.\s*then/,
      'the component must not hand-roll the old racy promise chain'
    );
    // The resting state stays useful: values start at their final state so no-motion users and
    // static evidence renders see the complete screen.
    assert.match(
      screensSource,
      /Animated\.Value\(1\)\)\.current[\s\S]*Animated\.Value\(1\)\)\.current/,
      'both animated values start at their resting state'
    );
    assert.match(screensSource, /new Animated\.Value\(1\)\)\.current/);
  });
});

describe('first journey: App wiring guards (render-free source checks)', () => {
  const appSource = readFileSync(fileURLToPath(new URL('../App.tsx', import.meta.url)), 'utf8');
  const code = appSource
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n');

  it('the demo session starts as the event host, not on an empty chooser', () => {
    assert.match(code, /defaultDemoPrincipal\(\)/);
  });

  it('the event workspace renders both at entry and as the host Overview tab', () => {
    assert.match(code, /<EventOverviewCard model=\{firstEventOverview\}/);
    assert.match(code, /currentTabId === 'overview'/);
  });

  it('the welcome screen gates the demo branch as a full screen, ahead of all app chrome', () => {
    assert.match(code, /<WelcomeScreen onAck=\{\(\) => setFirstRunSeen\(true\)\} \/>/);
    // Full-screen early return: welcome is drawn before the header/tab chrome exists.
    const gateAt = code.indexOf("auth.mode.kind === 'demo_only' && !firstRunSeen");
    const headerAt = code.indexOf('<View style={[styles.header, styles.headerWithInset]}>');
    assert.ok(gateAt > 0, 'the welcome gate must exist');
    assert.ok(headerAt > gateAt, 'welcome must return before the header renders');
    // It is demo-branch-only: the provider arm must appear before the gate in the chain-less order.
    assert.match(code, /auth\.mode\.kind === 'enabled' \?/, 'provider surface unchanged');
  });

  it('the welcome screen shows the brand mark and the honest small print (screens source)', () => {
    const screens = readFileSync(
      fileURLToPath(new URL('./first-journey-screens.tsx', import.meta.url)),
      'utf8'
    );
    assert.match(screens, /catercube-icon\.png/, 'the welcome screen carries the square brand mark (app-tile idiom)');
    assert.doesNotMatch(screens, /catercube-logo\.png/, 'the portrait logo slab never appears stretched on ivory');
    assert.match(screens, /welcomeStyles\.smallPrint/, 'the honest continuation note is rendered');
    assert.doesNotMatch(screens, /Sign in|password|OTP/, 'no fake sign-in affordances');
  });

  it('the quiet preview marker is present on demo surfaces', () => {
    assert.match(code, /<PreviewChip \/>/);
    assert.match(code, /auth\.mode\.kind === 'demo_only' \? <PreviewChip \/> : null/);
  });

  it('no fixture ID is printed as product content in JSX text', () => {
    // `key={p.id}` is a React list key, not rendered content; rendered text children are banned.
    assert.doesNotMatch(code, />\s*\{p\.id\}/, 'identity rows must not print fixture IDs');
    assert.doesNotMatch(code, />\s*\{item\.key\}\s*<\/Text>/, 'menu keys must stay keys');
    assert.doesNotMatch(code, /identityId/, 'the fixture-ID style must be gone');
    assert.doesNotMatch(code, /\{b\.id\} · /, 'booking cards must not lead with the booking ID');
  });

  it('the header pads for the Android status bar (collision fix)', () => {
    assert.match(code, /headerWithInset/);
    assert.match(code, /RNStatusBar\.currentHeight/);
  });

  it('the tab bar keeps controls away from the screen edge (clip fix)', () => {
    const tabBar = /tabBar: \{[^}]*\}/.exec(code)?.[0] ?? '';
    assert.match(tabBar, /paddingBottom/);
    assert.doesNotMatch(appSource, /position:\s*'absolute'/, 'no app-owned overlays may appear');
  });

  it('the status pill uses product language, not the raw enum', () => {
    assert.match(code, /\{humanStatus\(b\.status\)\}/);
    assert.doesNotMatch(code, /<Text style=\{styles\.pillDarkText\}>\{b\.status\}<\/Text>/);
  });
});

describe('task-oriented persona switching (V1 usability remediation)', () => {
  const appSource = readFileSync(fileURLToPath(new URL('../App.tsx', import.meta.url)), 'utf8');
  const code = appSource
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n');

  it('the persona chooser explains what each persona does before the evaluator picks', () => {
    // The owner could not tell which role to use: every group now states its task line.
    assert.match(code, /<Text style=\{styles\.identityGroupTask\}>\{group\.task\}<\/Text>/);
    assert.match(code, /identityGroupTask:/, 'the task line needs a visible style');
  });

  it('each persona row is an explicit switch with a complete accessible name', () => {
    assert.match(
      code,
      /accessibilityLabel=\{`Switch to the \$\{group\.label\} demo persona: \$\{shortName\(p\.name\)\}`\}/
    );
    assert.match(code, /accessibilityHint="Switches the demo session to this persona"/);
  });

  it('switching routes through the shared destinations helper (landing = tab bar tabs[0])', () => {
    // selectPrincipal → getAppDestinationsForRole: the same list the tab bar renders, so the
    // post-switch landing can never drift from the visible tabs (pinned in signin-hygiene too).
    assert.match(code, /const tabs = getAppDestinationsForRole\(next\.role\)/);
    assert.match(code, /onPress=\{\(\) => selectPrincipal\(p\)\}/);
  });

  it('the entry surface keeps its orientation copy (same event, sandbox-only)', () => {
    assert.match(code, /Explore the pilot as/);
    assert.match(code, /starts as the event host/);
    assert.match(code, /Sandbox only — no live sign-in/);
  });
});

describe('displayNextStep (Overview "Next step" presentation)', () => {
  it('drops the model prefix and starts the sentence with a capital', () => {
    assert.equal(
      displayNextStep('What happens next: record the simulated CaterCube dispatch.'),
      'Record the simulated CaterCube dispatch.'
    );
  });

  it('leaves already-short guidance alone and never empties the line', () => {
    assert.equal(displayNextStep('Pick a caterer'), 'Pick a caterer');
    assert.equal(displayNextStep(''), '');
  });
});

describe('state-specific what-happens-next guidance (independent-audit friction findings)', () => {
  const APP = readFileSync(fileURLToPath(new URL('../App.tsx', import.meta.url)), 'utf8');
  const SCREENS = readFileSync(
    fileURLToPath(new URL('./first-journey-screens.tsx', import.meta.url)),
    'utf8'
  );

  it('after caterer acceptance the host is told to record the simulated dispatch before the crew can proceed', () => {
    const line = nextStepGuidance('VENDOR_ACCEPTED', 'client');
    assert.ok(line, 'the accepted state must guide the host');
    assert.match(line!, /record the simulated CaterCube dispatch/);
    assert.match(line!, /crew cannot start until that dispatch is recorded/);
    // The reminder must reach the host on the Overview card too (where a switch lands them):
    // the model derives it from the booking's own status, whatever that status is.
    const fixture = createInitialDemoBookings()[0];
    assert.ok(fixture, 'the demo journey starts with a fixture booking');
    const model = eventOverviewModel(fixture);
    assert.equal(model.nextStep, nextStepGuidance(fixture.status, 'client'));
    assert.match(SCREENS, /model\.nextStep \?/);
    assert.match(
      SCREENS,
      /<View style=\{overviewStyles\.nextStep\}>[\s\S]*?style=\{overviewStyles\.nextStepText\}>\{displayNextStep\(model\.nextStep\)\}<\/Text>/
    );
    // And on every host booking card.
    assert.match(APP, /nextStepGuidance\(b\.status, principal\.role\)/);
  });

  it('crew field/return tasks are distinguished from the supervisor review/closeout', () => {
    for (const status of [
      'OPERATIONS_ASSIGNED',
      'PICKUP_COMPLETED',
      'ARRIVED_AT_VENUE',
      'SERVING_STARTED',
      'EQUIPMENT_RETURNED'
    ] as const) {
      const crew = nextStepGuidance(status, 'field_worker');
      const sup = nextStepGuidance(status, 'supervisor');
      assert.ok(crew, `crew needs guidance at ${status}`);
      assert.ok(sup, `supervisor needs guidance at ${status}`);
      assert.notEqual(crew, sup, `crew and supervisor must not share the same line at ${status}`);
    }
    // Crew owns field stages + the return; its terminal line hands off to the supervisor.
    assert.match(nextStepGuidance('OPERATIONS_ASSIGNED', 'field_worker')!, /record pickup and utensil load/);
    assert.match(nextStepGuidance('SERVING_STARTED', 'field_worker')!, /record the equipment return/);
    const done = nextStepGuidance('EQUIPMENT_RETURNED', 'field_worker')!;
    assert.match(done, /field tasks are done/);
    assert.match(done, /supervisor/);
    // Supervisor owns review + closeout, and is told whose move it is at every stage.
    for (const status of ['OPERATIONS_ASSIGNED', 'SERVING_STARTED', 'EQUIPMENT_RETURNED'] as const) {
      assert.match(nextStepGuidance(status, 'supervisor')!, /Who acts next/);
    }
    assert.match(nextStepGuidance('EQUIPMENT_RETURNED', 'supervisor')!, /sign off the closeout/);
    assert.match(nextStepGuidance('SERVING_STARTED', 'supervisor')!, /crew records the equipment return/);
  });

  it('the vendor chain names the host as the next mover after acceptance', () => {
    assert.match(
      nextStepGuidance('VENDOR_ACCEPTED', 'vendor')!,
      /host records the simulated CaterCube dispatch/
    );
  });

  it('terminal states carry no pending-action guidance', () => {
    for (const status of ['DRAFT', 'VENDOR_REJECTED', 'CLOSED', 'CANCELLED'] as const) {
      for (const role of ['client', 'vendor', 'field_worker', 'supervisor'] as const) {
        assert.equal(nextStepGuidance(status, role), null, `${status}/${role} must be silent`);
      }
    }
  });

  it('every guidance line stays inside the demo/safety boundary', () => {
    for (const status of ALL_STATUSES) {
      for (const role of ['client', 'vendor', 'field_worker', 'supervisor'] as const) {
        const line = nextStepGuidance(status, role);
        if (!line) continue;
        assert.ok(line.length > 20, `${status}/${role} needs a real sentence`);
        assert.doesNotMatch(line, /demo_client|DEMO-BK|demo_vendor/, 'no fixture IDs');
        assert.doesNotMatch(line, /guarantee|refund|paid|payment/i, 'no payment/safety promises');
      }
    }
  });

  it('the logged-out entry preview suppresses the next-step line', () => {
    // The entry card has no timeline or stage controls; the line would promise a surface
    // that is not on screen until a persona is signed in.
    assert.match(APP, /firstEventOverview\.nextStep == null/);
    assert.match(APP, /\{ \.\.\.firstEventOverview, nextStep: null \}/);
  });

  it('field-stage actions carry deliberate accessible names and hints', () => {
    const expect: ReadonlyArray<readonly [string, string]> = [
      ['Record pickup and utensil load', 'venue arrival is the next stage'],
      ['Record venue arrival', 'confirm the safety brief next'],
      ['Confirm safety brief read', 'allergen separation brief was read before serving'],
      ['Start guest serving', 'equipment return comes next']
    ];
    for (const [label, hintFragment] of expect) {
      assert.ok(APP.includes(`accessibilityLabel="${label}"`), `missing label: ${label}`);
      const hint = new RegExp(
        `accessibilityLabel="${label}"[\\s\\S]{0,200}?accessibilityHint="([^"]*)"`
      ).exec(APP);
      assert.ok(hint, `missing hint after label: ${label}`);
      assert.match(hint![1]!, new RegExp(hintFragment), `hint for ${label} must explain the next step`);
    }
    // Every stage button keeps its role.
    for (const visible of [
      'Record Pickup &amp; Utensil Load',
      'Record Venue Arrival',
      'Confirm Safety Brief Read',
      'Start Guest Serving'
    ]) {
      assert.ok(APP.includes(visible), `visible text changed: ${visible}`);
    }
  });
});
