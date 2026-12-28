/**
 * Headless smoke test for the LIVE preview bundle (out/live.js).
 *
 * Boots the real bundle in jsdom, waits for the welcome screen, CLICKS "Explore the preview",
 * asserts the event workspace renders, clicks a tab and the Switch-role control — the same taps
 * the owner will make on the Arena preview. No emulator exists here, so this is the boot-and-
 * navigate proof for the browser preview; it does not assert pixels.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const html = readFileSync(
  fileURLToPath(new URL('./out/live.html', import.meta.url)),
  'utf8'
).replace(/<script src="live\.js(\?v=[^"]*)?"><\/script>/, '');

const dom = new JSDOM(html, {
  url: 'http://localhost:8080/live.html',
  pretendToBeVisual: true,
  runScripts: 'outside-only'
});

const { window } = dom;

// Minimal browser APIs RNW relies on that jsdom lacks.
window.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
window.matchMedia ??= (query) => ({
  matches: false, media: query, onchange: null,
  addListener() {}, removeListener() {},
  addEventListener() {}, removeEventListener() {}, dispatchEvent() {}
});
window.scrollTo ??= () => {};
window.HTMLElement.prototype.scrollBy ??= () => {};
window.HTMLElement.prototype.scrollTo ??= () => {};
window.requestAnimationFrame ??= (cb) => setTimeout(() => cb(Date.now()), 0);
window.cancelAnimationFrame ??= (id) => clearTimeout(id);

function text() {
  return window.document.body.textContent ?? '';
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function clickByText(label) {
  const candidates = [
    ...window.document.querySelectorAll(
      'div[role="button"], button, div[role="radio"], div[role="checkbox"], div[role="tab"]'
    )
  ];
  const target = candidates.find((el) => (el.textContent ?? '').includes(label));
  if (!target) return false;
  target.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
  return true;
}

/** Click the first pressable whose aria-label starts with the given prefix (builder radios etc.). */
function clickByLabelPrefix(prefix) {
  const el = [...window.document.querySelectorAll('[aria-label]')].find((n) =>
    (n.getAttribute('aria-label') ?? '').startsWith(prefix)
  );
  if (!el) return false;
  el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
  return true;
}

/** Drive a RNW TextInput (textarea) through React's controlled-value pipeline. */
function typeIntoLabel(label, value) {
  const el = [...window.document.querySelectorAll('[aria-label]')].find(
    (n) => n.getAttribute('aria-label') === label
  );
  if (!el) return false;
  const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement : window.HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(proto.prototype, 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new window.Event('input', { bubbles: true }));
  return true;
}

/** Drive the first TextInput whose aria-label starts with the given prefix. */
function typeIntoLabelPrefix(prefix, value) {
  const el = [...window.document.querySelectorAll('[aria-label]')].find((n) =>
    (n.getAttribute('aria-label') ?? '').startsWith(prefix)
  );
  if (!el) return false;
  const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement : window.HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(proto.prototype, 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new window.Event('input', { bubbles: true }));
  return true;
}

/** Tick every "I have read this" safety acknowledgement chip currently on screen. */
function acknowledgeSafetyChips() {
  let clicks = 0;
  for (const el of [...window.document.querySelectorAll('div[role="checkbox"]')]) {
    if ((el.textContent ?? '').includes('I have read this') &&
        el.getAttribute('aria-checked') !== 'true') {
      el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
      clicks += 1;
    }
  }
  return clicks;
}

const bundle = readFileSync(
  fileURLToPath(new URL('./out/live.js', import.meta.url)),
  'utf8'
);

// Execute the bundle in the window context. react-native-web's Animated reads `global` when an
// animation is torn down; browsers have no such global, so the page shim (see build-live.mjs) and
// this harness both provide it.
dom.window.global = dom.window;
dom.window.eval(bundle);

await sleep(150);

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

check('boot: no thrown error screen', !text().includes('not configured'), 'demo gate resolves');
check('welcome headline renders', text().includes('A working preview of CaterCube'));
check('welcome CTA renders', text().includes('Explore the preview'));
check('honest small print renders', text().includes('No sign-in in this pilot build'));
check('journey strip renders on the first screen', text().includes('One event, start to finish') && text().includes('Safety review'));

const clicked = clickByText('Explore the preview');
check('CTA clickable', clicked);
await sleep(120);

check('workspace event renders after CTA', text().includes('Fri, 18 Dec, 2026'));
check('no fixture IDs as content', !text().includes('demo_client_1') && !text().includes('DEMO-BK-101'));
check('status in product language', text().includes('Crew assigned — prep under way'));
check('overview tab present', text().includes('Overview'));
check(
  'stage ribbon marks Track as current',
  Boolean(
    window.document.querySelector(
      '[aria-label^="Journey: Plan done, Safety done, Send done, Track now"]'
    )
  )
);
check(
  'overview carries no food photography (owner rule, restored in session 38)',
  [...window.document.querySelectorAll('img')].filter((n) => (n.getAttribute('src') ?? '').startsWith('data:image/jpeg')).length === 0
);
// Session 41 copy: "3 of 4 stages done" on the glass progress panel.
const overviewText = text();
check(
  'overview still names the event, its headcount and its progress',
  overviewText.includes('Progress') &&
    /of 4 (stages )?done/.test(overviewText) &&
    overviewText.includes('Hall B') &&
    overviewText.includes('80')
);

// — Single-hue warm system (Session 42, ember palette). Literals track tokens.ts: chrome #1b1310,
//   brand #b23f14. They move with the palette, never on their own. —
const chromeEls = [...window.document.querySelectorAll('div')].filter(
  (n) => window.getComputedStyle(n).backgroundColor === 'rgb(27, 19, 16)'
);
check('header chrome is the espresso field (ember palette)', chromeEls.length >= 1, `found ${chromeEls.length}`);
check('app bar names the active role', text().includes('Event host') && text().includes('Priya Sharma'));
check(
  'no uppercase eyebrow labels anywhere',
  ![...window.document.querySelectorAll('div,span')].some(
    (n) => window.getComputedStyle(n).textTransform === 'uppercase' && (n.textContent ?? '').trim().length > 0
  )
);
check(
  'no middot or bullet metadata rows in visible copy',
  !/·|•/.test(window.document.body.innerText ?? ''),
  (window.document.body.innerText ?? '').match(/.{0,20}[·•].{0,20}/)?.[0] ?? ''
);
const sectionEl = [...window.document.querySelectorAll('div,span')].find(
  (n) => (n.textContent ?? '').trim() === 'On the table'
);
const sectionFont = sectionEl ? window.getComputedStyle(sectionEl).fontFamily : '';
check('section titles set in Newsreader (bundled serif)', sectionFont.includes('Newsreader'), sectionFont.slice(0, 60));
const activeTab = [...window.document.querySelectorAll('[role="tab"],div')].find(
  (n) => n.getAttribute('role') === 'tab' && (n.textContent ?? '').trim() === 'Overview'
);
const activeTabLabel = activeTab
  ? [...activeTab.querySelectorAll('div,span')].find((n) => (n.textContent ?? '').trim() === 'Overview')
  : null;
const activeTabColor = activeTabLabel ? window.getComputedStyle(activeTabLabel).color : '';
check('active tab label wears the one brand hue', activeTabColor === 'rgb(178, 63, 20)', activeTabColor);
check(
  'tab bar shows three host destinations',
  [...window.document.querySelectorAll('[role="tab"]')].length === 3,
  String([...window.document.querySelectorAll('[role="tab"]')].length)
);
check(
  'no decorative amber rule on the welcome screen',
  ![...window.document.querySelectorAll('div')].some(
    (n) => window.getComputedStyle(n).backgroundColor === 'rgb(232, 163, 61)'
  )
);

check('switch role clickable', clickByLabelPrefix('Switch role'));
await sleep(120);
check('persona switcher renders', text().includes('Explore the pilot as'));
check('persona rows render', text().includes('Priya Sharma') && text().includes('Meera Joshi'));
check('persona tasks orient the choice', text().includes('Plans events and reviews the menu') && text().includes('accepts orders'));

const vendorClicked = clickByText('Meera Joshi');
check('vendor persona clickable', vendorClicked);
await sleep(120);
check('vendor workspace renders', text().includes('Partner caterer') && text().includes('Meera Joshi'));
check('vendor sees hidden-venue disclosure', text().includes('exact client venue stays hidden from the caterer'));

check('switch back clickable', clickByLabelPrefix('Switch role'));
await sleep(100);
const hostClicked = clickByText('Priya Sharma');
check('host persona clickable', hostClicked);
await sleep(120);
check('host workspace again', text().includes('Event host') && text().includes('Priya Sharma'));

check('caterers tab navigates', clickByText('Caterers'));
await sleep(120);
check('discover renders truthful catalogue heading', text().includes('Pilot caterers'));
check(
  'no invented verification claim on synthetic fixtures',
  !/VERIFIED_PILOT_PARTNER|Verified pilot partner|rating|review count|bookings this month/i.test(
    window.document.body.innerText ?? ''
  ) &&
    text().includes('Simulated approval state') &&
    text().includes('no real verification, rating, booking or fulfillment')
);
check(
  'vendor identity emblems render on the caterers tab',
  [...window.document.querySelectorAll('img')].filter((n) => (n.getAttribute('src') ?? '').startsWith('data:image/png')).length >= 2
);
check('caterers orientation hint renders', text().includes('Planning starts on Overview'));
check('no planner on the caterers tab', !text().includes('Choose the caterer'));

// V1 remediation: the prominent Plan an event action lives on Overview.
check('overview tab navigates', clickByText('Overview'));
await sleep(120);
check('plan-event action renders', text().includes('Plan a new event'));
check('start-planning action clickable', clickByText('Plan an event'));
await sleep(120);

// — Event builder: the S29 slice, end to end in the real bundle —
check('builder step 1 renders', text().includes('Choose the caterer'));
check('caterer radio clickable', clickByLabelPrefix('Choose '));
await sleep(120);
check('builder dish step renders', text().includes('Pick the dishes'));
check(
  'dish-selection step carries the food imagery (where it earns its space)',
  [...window.document.querySelectorAll('img')].filter((n) => (n.getAttribute('src') ?? '').startsWith('data:image/jpeg')).length >= 4
);
// Guest count: precision (type the exact number) + speed (±1 small, ±10 secondary).
const guestField = [...window.document.querySelectorAll('[aria-label]')].find((n) =>
  (n.getAttribute('aria-label') ?? '').startsWith('Guest count, ')
);
check('guest count field invites exact entry', Boolean(guestField));
check('guest ±10 quick adjust works', clickByLabelPrefix('Increase guest count by 10'));
await sleep(60);
const guestFieldAfterStep = [...window.document.querySelectorAll('[aria-label]')].find((n) =>
  (n.getAttribute('aria-label') ?? '').startsWith('Guest count, ')
);
check(
  'guest +10 moved 80 → 90',
  (guestFieldAfterStep?.getAttribute('aria-label') ?? '').startsWith('Guest count, 90')
);
check('guest ±1 nudge works', clickByLabelPrefix('Decrease guest count by 1'));
await sleep(60);
const guestFieldAfterNudge = [...window.document.querySelectorAll('[aria-label]')].find((n) =>
  (n.getAttribute('aria-label') ?? '').startsWith('Guest count, ')
);
check(
  'guest −1 moved 90 → 89',
  (guestFieldAfterNudge?.getAttribute('aria-label') ?? '').startsWith('Guest count, 89')
);
check('builder safety step renders', text().includes('Allergies and dietary needs'));
check('builder quote step renders', text().includes('Total estimate'));
check('dish selectable', clickByLabelPrefix('Select '));
await sleep(80);
// V2-A: choose a declared customization option on the selected dish; it must reach the record
// through the core seam and surface on the caterer's order card.
check('customization options render', text().includes('Options for'));
check('customization chip clickable', clickByLabelPrefix('Jain (no onion/garlic)'));
await sleep(80);
// V1 findings round 2: selected state without decorative checkmarks — fill/border/typography
// carry the selection, while the checked state stays announced to assistive tech.
check(
  'no decorative checkmarks on selectable controls',
  ![...window.document.querySelectorAll('[role="checkbox"],[role="radio"]')].some((el) =>
    (el.textContent ?? '').includes('✓')
  )
);
check(
  'selected state still announced to assistive tech',
  [...window.document.querySelectorAll('[role="checkbox"]')].some(
    (el) => el.getAttribute('aria-checked') === 'true'
  )
);
// V1 findings round 2: per-dish free-text request (e.g. "no garnish") as its own field.
check(
  'special request input renders',
  typeIntoLabelPrefix('Special request for ', 'no peanuts')
);
await sleep(80);
// V1 findings round 2: the Send button is never silently disabled — an attempt REVEALS errors.
check('send clickable before the plan is complete', clickByLabelPrefix('Send the booking request'));
await sleep(180);
check('error summary revealed on send attempt', text().includes('before sending'));
check(
  'summary names the venue and terms problems',
  text().includes('Venue:') && text().includes('Pilot terms:')
);
check('venue requirement stated beside the field', text().includes('6 to 240 characters'));
check(
  'focus moved to the first invalid field (venue)',
  (window.document.activeElement?.getAttribute('aria-label') ?? '') === 'Venue description'
);
check('venue input found', typeIntoLabel('Venue description', 'Community hall, 3rd cross, Indiranagar (synthetic)'));
await sleep(80);
check(
  'venue error clears when the field is corrected',
  !text().includes('Describe the venue so the crew can plan pickup and setup')
);
check('terms chip clickable', clickByText('I accept the pilot booking terms'));
await sleep(80);
check(
  'terms error clears when corrected',
  !text().includes('Accept the current booking terms to submit a request')
);
// V1 findings round 2: default allergen choices stay, custom user-reported entries add alongside.
check('allergy gate toggles on', clickByText('Guests with allergies expected'));
await sleep(60);
// Custom-only allergy: the known-allergen chips render, but the host selects NONE — they must
// be able to submit with just their own reported entry (blocker 1).
check(
  'known allergen chips render without requiring a selection',
  [...window.document.querySelectorAll('[aria-label]')].some(
    (n) => n.getAttribute('aria-label') === 'Shellfish'
  )
);
check(
  'custom allergy entry adds',
  typeIntoLabelPrefix('Add your own allergy entry', 'kiwi — guest-reported') &&
    clickByLabelPrefix('Add allergy entry')
);
await sleep(80);
check(
  'custom allergy entry shown as host words',
  text().includes('kiwi — guest-reported (your words)') && text().includes('User-reported: your own words')
);
check(
  'host sees the unverified-report warning before send',
  text().includes('NOT automatically matched against the menu') &&
    text().includes('No allergen-free guarantee is implied')
);
check(
  'host sees the dish-request allergen warning before send',
  text().includes('A dish special request mentions Peanuts') &&
    text().includes('not a safety declaration')
);
check(
  'custom dietary entry adds',
  typeIntoLabelPrefix('Add your own dietary entry', 'low-sodium') &&
    clickByLabelPrefix('Add dietary entry')
);
await sleep(80);
check('custom dietary entry shown as host words', text().includes('low-sodium (your words)'));
// The safety review re-renders as the draft changes; tick whatever it demands.
for (let i = 0; i < 5; i += 1) {
  acknowledgeSafetyChips();
  await sleep(60);
}
check('send action clickable', clickByLabelPrefix('Send the booking request to the caterer'));
await sleep(180);
check(
  'no leftover field errors after a successful send',
  !text().includes('items before sending') && !text().includes('item before sending')
);
check('banner states the simulation', text().includes('simulated only; nobody was contacted'));
check('banner stays honest about the caterer', text().includes('The caterer decides next'));
check('post-send route hint names Requests and the timeline', text().includes('first card under Requests') || text().includes('under My Events'));
check('builder closed after send', !text().includes('Quote (estimate, not a bill)'));
check(
  'host card shows the pending special request as not agreed',
  text().includes('Dish special requests') &&
    text().includes('no peanuts') &&
    text().includes('not agreed until they confirm')
);

// — The vendor side reacts to the same local record (no network): ack → accept —
check('switch role clickable again', clickByLabelPrefix('Switch role'));
await sleep(100);
check('vendor persona clickable again', clickByText('Meera Joshi'));
await sleep(120);
check(
  'vendor sees user-reported entries before acknowledging',
  text().includes('Allergens on site') &&
    text().includes('Reported by guests (host') &&
    text().includes('kiwi — guest-reported')
);
check(
  'brief disclaims any guarantee before ack',
  text().includes('not an allergen-free guarantee') &&
    text().includes('no automatic menu-safety check')
);
check(
  'caterer sees the host unverified-report acknowledgement before acking',
  text().includes('Host acknowledgement on file (before sending): user-reported allergies are unverified')
);
check(
  'caterer sees the host dish-request acknowledgement before acking',
  text().includes('Host acknowledgement on file (before sending): a dish special request mentions an allergen')
);
check('vendor ack clickable', clickByLabelPrefix('Acknowledge Allergy Brief'));
await sleep(120);
check('vendor accept clickable', clickByLabelPrefix('Accept Catering Order'));
await sleep(150);
check('vendor accept shows in product language', text().includes('Accepted by the caterer'));
check('caterer order card renders dishes', text().includes('Ordered dishes'));
check('caterer sees the host customization choice', text().includes('Host choices: Jain (no onion/garlic)'));
check(
  'caterer sees the special request awaiting confirmation',
  text().includes('Dish special requests') &&
    text().includes('no peanuts') &&
    text().includes('confirm or decline before treating it as agreed')
);

// — Journey completion: the SAME builder-created event continues through ops dispatch, the
//   field supervisor's stages, and the closeout, then reads CLOSED on the host's timeline —
check('switch role opens switcher for dispatch', clickByLabelPrefix('Switch role'));
await sleep(100);
check('switch to host for dispatch', clickByText('Priya Sharma'));
await sleep(120);
check('host sees the dispatch next-step on Overview after acceptance', text().includes('record the simulated CaterCube dispatch'));
check('requests tab navigates', clickByText('Requests'));
await sleep(120);
check('dispatch section renders', text().includes('Field team dispatch'));
check('crew named before the tap', text().includes('Rohan Kulkarni') && text().includes('Karthik Rao'));
check('dispatch control clickable', clickByText('Simulate ops dispatch (demo)'));
await sleep(150);
check('dispatch banner states simulation', text().includes('Simulated dispatch recorded'));
check('switch role opens switcher for crew', clickByLabelPrefix('Switch role'));
await sleep(100);
check('switch to supervisor', clickByText('Rohan Kulkarni'));
await sleep(120);
check('supervisor sees the dispatched event', text().includes('Record Pickup & Utensil Load'));
check('supervisor guidance names who acts next at the field stages', text().includes('Who acts next'));
check('pickup recorded', clickByText('Record Pickup & Utensil Load'));
await sleep(120);
check('venue arrival clickable', clickByText('Record Venue Arrival'));
await sleep(120);
check('brief read confirmation clickable', clickByText('Confirm Safety Brief Read'));
await sleep(120);
check('serving clickable', clickByText('Start Guest Serving'));
await sleep(120);

// — Equipment reconciliation (S30 round 8): the crew logs a short, damaged return; the
//   supervisor must review it before the closeout —
check('return form renders', text().includes('Record equipment return'));
check('counts start at sent values', text().includes('All items accounted for so far.'));
check('one plate fewer returned', clickByLabelPrefix('One fewer plates returned'));
check('one chafing dish damaged', clickByLabelPrefix('One more chafing dishes damaged'));
await sleep(80);
check('discrepancy preview shows', text().includes('1 missing and 1 damaged'));
check('log disabled without a note', clickByLabelPrefix('Describe the missing or damaged items'));
await sleep(80);
check('disabled record did nothing', text().includes('Record equipment return (demo)'));
check('crew note typed', typeIntoLabel('What happened to the missing or damaged items', 'One plate left at the venue wash area; one dish lid cracked.'));
await sleep(80);
check('return logged', clickByLabelPrefix('Record the equipment return (demo)'));
await sleep(150);
check('return banner states recording', text().includes('Equipment return recorded'));
check('supervisor review card renders', text().includes('Equipment discrepancy review'));
check('review shows the missing count', text().includes('1 missing'));
check('review shows the damaged count', text().includes('1 damaged'));
check('review shows the crew note', text().includes('One plate left at the venue wash area'));
check('review states demo-only', text().includes('no stock update, charge, or replacement is implied'));
check('supervisor sign-off clickable', clickByLabelPrefix('Acknowledge the equipment discrepancy'));
await sleep(150);
check('sign-off banner records the review', text().includes('the discrepancy review is recorded'));
check('switch back to host for the timeline', clickByLabelPrefix('Switch role'));
await sleep(100);
check('host persona clickable', clickByText('Priya Sharma'));
await sleep(120);
check('requests shows the completed event', clickByText('Requests'));
await sleep(120);
check('host card pill reads event completed', text().includes('Event completed'));
const firstTimeline = window.document.querySelector('[aria-label^="Request timeline"]');
check(
  'builder event timeline fully done (CLOSED)',
  (firstTimeline?.getAttribute('aria-label') ?? '').includes('Event completed (done)')
);
check('no fixture ids after the full journey', !text().includes('demo_client_1'));

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length > 0) process.exit(1);
