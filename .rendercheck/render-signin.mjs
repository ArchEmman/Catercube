/**
 * Render evidence for the D-012 sign-in screens.
 *
 * Uses react-native-web + react-dom/server, so the *real* components produce real DOM. This proves
 * structure, accessible names/roles, and that states render differently — it does NOT prove native
 * iOS/Android layout, gestures, safe areas, or dynamic type behaviour. No browser or emulator exists
 * in this sandbox; that gap is stated in the output and in the session records.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { writeFileSync, mkdirSync } from 'node:fs';

// Map react-native -> react-native-web for the component under test.
import { register } from 'node:module';
register('./rn-alias.mjs', import.meta.url);

const { PhoneEntry, CodeEntry, AuthUnavailable, RestoringSession, SessionEndedNotice, SignedInPendingRole } =
  await import('../apps/mobile/src/signin-screens.tsx');
const { initialSignInState, initialSessionPhase } = await import('../apps/mobile/src/signin-flow.ts');

const out = new URL('./out/', import.meta.url);
mkdirSync(out, { recursive: true });

/** Minimal document wrapper so each state can be opened and inspected at phone widths. */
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

const states = [
  ['01-phone-empty', 'Phone entry · empty', PhoneEntry, { state: initialSignInState(), onPhoneChange() {}, onSend() {} }],
  ['02-phone-valid', 'Phone entry · valid number', PhoneEntry, {
    state: { ...initialSignInState(), phoneInput: '98765 43210' }, onPhoneChange() {}, onSend() {}
  }],
  ['03-phone-error', 'Phone entry · rate limited', PhoneEntry, {
    state: { ...initialSignInState(), phoneInput: '9876543210', error: 'rate_limited' }, onPhoneChange() {}, onSend() {}
  }],
  ['04-phone-busy', 'Phone entry · sending', PhoneEntry, {
    state: { ...initialSignInState(), phoneInput: '9876543210', busy: true }, onPhoneChange() {}, onSend() {}
  }],
  ['05-code-empty', 'Code entry · empty', CodeEntry, {
    state: { step: 'code', phoneInput: '9876543210', pendingPhone: '+919876543210', codeInput: '', busy: false,
             storageFailure: null, error: null, sendsForPendingPhone: 1 },
    onCodeChange() {}, onVerify() {}, onResend() {}, onEditPhone() {}
  }],
  ['06-code-partial', 'Code entry · partial', CodeEntry, {
    state: { step: 'code', phoneInput: '9876543210', pendingPhone: '+919876543210', codeInput: '482', busy: false,
             storageFailure: null, error: null, sendsForPendingPhone: 1 },
    onCodeChange() {}, onVerify() {}, onResend() {}, onEditPhone() {}
  }],
  ['07-code-invalid', 'Code entry · wrong code', CodeEntry, {
    state: { step: 'code', phoneInput: '9876543210', pendingPhone: '+919876543210', codeInput: '111111', busy: false,
             storageFailure: null, error: 'invalid_code', sendsForPendingPhone: 1 },
    onCodeChange() {}, onVerify() {}, onResend() {}, onEditPhone() {}
  }],
  ['08-code-expired', 'Code entry · expired code', CodeEntry, {
    state: { step: 'code', phoneInput: '9876543210', pendingPhone: '+919876543210', codeInput: '', busy: false,
             storageFailure: null, error: 'expired_code', sendsForPendingPhone: 1 },
    onCodeChange() {}, onVerify() {}, onResend() {}, onEditPhone() {}
  }],
  ['09-storage-failure', 'Phone entry · session not stored', PhoneEntry, {
    state: { ...initialSignInState(), phoneInput: '9876543210', storageFailure: 'too_large' },
    onPhoneChange() {}, onSend() {}
  }],
  ['10-auth-unavailable', 'Sign-in not configured', AuthUnavailable, {}],
  ['11-restoring', 'Restoring session', RestoringSession, {}],
  ['12-session-expired', 'Session ended · expired', SessionEndedNotice, { notice: 'expired' }],
  ['13-session-revoked', 'Session ended · revoked', SessionEndedNotice, { notice: 'revoked' }],
  ['14-signed-in-pending-role', 'Signed in · role pending server', SignedInPendingRole, {
    subject: 'a1b2c3d4-0000-4000-8000-123456789abc', onSignOut() {}
  }]
];

const manifest = [];
for (const [id, title, Component, props] of states) {
  const html = page(title, renderToStaticMarkup(React.createElement(Component, props)));
  writeFileSync(new URL(`${id}.html`, out), html);
  manifest.push({ id, title, bytes: html.length });
}

writeFileSync(new URL('index.html', out), page('CaterCube · D-012 render evidence',
  `<ul style="font:14px/1.7 system-ui;color:#141413;padding-left:18px">${manifest
    .map((m) => `<li><a href="./${m.id}.html">${m.title}</a></li>`).join('')}</ul>
   <p style="font:12px/1.6 system-ui;color:#92400e">Rendered with react-native-web + react-dom/server.
   Proves structure, accessible names and state differences only. Native layout, gestures, safe areas and
   dynamic type are untested — no emulator or device in this sandbox.</p>`));

console.log(JSON.stringify({ rendered: manifest.length, states: manifest.map((m) => m.id) }, null, 1));
