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
).replace('<script src="live.js"></script>', '');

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
  const candidates = [...window.document.querySelectorAll('div[role="button"], button')];
  const target = candidates.find((el) => (el.textContent ?? '').includes(label));
  if (!target) return false;
  target.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
  return true;
}

const bundle = readFileSync(
  fileURLToPath(new URL('./out/live.js', import.meta.url)),
  'utf8'
);

// Execute the bundle in the window context.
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

const clicked = clickByText('Explore the preview');
check('CTA clickable', clicked);
await sleep(120);

check('workspace event renders after CTA', text().includes('Fri, 18 Dec, 2026'));
check('no fixture IDs as content', !text().includes('demo_client_1') && !text().includes('DEMO-BK-101'));
check('status in product language', text().includes('Crew assigned — prep under way'));
check('overview tab present', text().includes('Overview'));

check('switch role clickable', clickByText('Switch role'));
await sleep(120);
check('persona switcher renders', text().includes('Explore the pilot as'));
check('persona rows render', text().includes('Priya Sharma') && text().includes('Meera Joshi'));

const vendorClicked = clickByText('Meera Joshi');
check('vendor persona clickable', vendorClicked);
await sleep(120);
check('vendor workspace renders', text().includes('Active as Meera Joshi'));
check('vendor sees hidden-venue disclosure', text().includes('exact client venue hidden from vendor'));

check('switch back clickable', clickByText('Switch role'));
await sleep(100);
const hostClicked = clickByText('Priya Sharma');
check('host persona clickable', hostClicked);
await sleep(120);
check('host workspace again', text().includes('Active as Priya Sharma'));

check('caterers tab navigates', clickByText('Caterers'));
await sleep(120);
check('discover renders', text().includes('Verified Pilot Caterers'));

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length > 0) process.exit(1);
