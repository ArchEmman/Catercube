import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Static guards for the sign-in wiring in `App.tsx`.
 *
 * There is no React Native renderer and no emulator here, so a "renders correctly" test is not
 * available. What *can* be verified is structure: that the two authentication surfaces are separate
 * branches, that neither can fall through to the other, and that the flags are read from the right
 * places. These guards are deliberately brittle — if the branch structure is refactored, a human must
 * consciously re-establish the guarantee and update this file.
 */

const appSource = readFileSync(fileURLToPath(new URL('../App.tsx', import.meta.url)), 'utf8');

/** Strips comments so a guard cannot be satisfied by prose describing the code. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n');
}

const code = stripComments(appSource);

describe('the two sign-in surfaces are separate branches', () => {
  it('renders the provider sign-in only in `enabled` mode', () => {
    assert.match(
      code,
      /auth\.mode\.kind === 'enabled' \?/,
      'the provider surface must be gated on the enabled mode'
    );
    assert.match(code, /<EmailEntry/, 'email entry must be rendered');
    assert.match(code, /<CodeEntry/, 'code entry must be rendered');
  });

  it('renders the demo chooser only in the demo mode branch', () => {
    // The demo persona switcher (inside the event-first entry surface) is the final `else` of a
    // chain whose earlier arms are provider and not-configured. Assert the not_configured arm
    // exists *before* the switcher.
    const notConfiguredAt = code.indexOf("auth.mode.kind === 'not_configured'");
    const chooserAt = code.indexOf('Explore the pilot as');
    assert.ok(notConfiguredAt > 0, 'the unavailable screen must be a distinct branch');
    assert.ok(chooserAt > notConfiguredAt, 'the demo chooser must come after the unavailable branch');
  });

  it('never offers the demo chooser as a fallback for a provider failure', () => {
    // A provider failure must land on the sign-in form (enabled branch), not on the chooser.
    // Anything like `|| !principal` or a try/catch that sets a demo principal would be a downgrade.
    assert.doesNotMatch(code, /provider\s*\?\?/, 'no nullish fallback around the provider');
    assert.doesNotMatch(
      code,
      /catch[\s\S]{0,200}(selectPrincipal|setPrincipal)/,
      'no error path may select a demo identity'
    );
  });

  it('shows the unavailable screen instead of any sign-in method when nothing is configured', () => {
    assert.match(code, /<AuthUnavailable/);
  });

  it('does not render the chooser while a session is being restored', () => {
    // `RestoringSession` must be the first arm inside enabled mode, before any sign-in form.
    const restoringAt = code.indexOf('<RestoringSession');
    const emailAt = code.indexOf('<EmailEntry');
    assert.ok(restoringAt > 0 && restoringAt < emailAt, 'restore must resolve before sign-in UI');
  });
});

describe('the real session surface never invents a role', () => {
  it('signed-in users get the pending-role screen, not the demo chooser', () => {
    assert.match(code, /<SignedInPendingRole/);
  });

  it('the pending-role subject is passed from the shell, not hardcoded', () => {
    assert.match(code, /subject=\{sessionPhase\.subject\}/);
    assert.doesNotMatch(
      code,
      /subject=["'][^"']+["']/,
      'the subject must come from the verified session, never a literal'
    );
  });

  it('the demo principal and the real session are never both set from one action', () => {
    // Signing in through the email flow must not call selectPrincipal.
    const enabledBranch = code.slice(
      code.indexOf("auth.mode.kind === 'enabled' ?"),
      code.indexOf("auth.mode.kind === 'not_configured'")
    );
    assert.ok(enabledBranch.length > 0, 'the enabled branch must be locatable');
    assert.doesNotMatch(
      enabledBranch,
      /selectPrincipal/,
      'the provider branch must never select a synthetic principal'
    );
  });
});

describe('environment and lifecycle wiring', () => {
  it('reads the provider flag through the runtime, not ad hoc in the component', () => {
    assert.match(code, /createMobileAuthRuntime\(/);
    assert.doesNotMatch(
      code,
      /EXPO_PUBLIC_SUPABASE_AUTH_ENABLED\s*===?\s*'true'/,
      'flag evaluation must live in one place (signin-runtime), not in the component'
    );
  });

  it('passes the real client factory, so the SDK is built only behind the gate', () => {
    assert.match(code, /clientFactory:\s*createSupabaseClientFactory/);
  });

  it('restores the session exactly once on launch', () => {
    assert.match(code, /shell\.restore\(\)/);
    const restoreCalls = (code.match(/shell\.restore\(\)/g) ?? []).length;
    assert.equal(restoreCalls, 1, 'a second restore call would race the first');
  });

  it('signing out revokes through the shell and resets the sign-in form', () => {
    const signOut = /function signOut\(\)\s*\{([\s\S]*?)\n  \}/.exec(code);
    assert.ok(signOut, 'signOut() must exist');
    const body = signOut![1]!;
    assert.match(body, /shell\.signOut\(\)/, 'a real session must be revoked, not just forgotten');
    assert.match(body, /setSignIn\(initialSignInState\(\)\)/, 'the form must not keep the old number');
    assert.match(body, /setSessionPhase\(\{ kind: 'signed_out'/);
  });
});

describe('accessibility and touch targets in the sign-in UI', () => {
  const screens = stripComments(
    readFileSync(fileURLToPath(new URL('./signin-screens.tsx', import.meta.url)), 'utf8')
  );

  it('every text input has an accessibilityLabel and a hint', () => {
    const inputs = screens.match(/<TextInput[\s\S]*?\/>/g) ?? [];
    assert.ok(inputs.length >= 2, 'email and code fields must both exist');
    for (const input of inputs) {
      assert.match(input, /accessibilityLabel=/, 'an input without a label is unusable with a screen reader');
    }
    const hints = (screens.match(/accessibilityHint=/g) ?? []).length;
    assert.ok(hints >= 2, 'both inputs should explain what they expect');
  });

  it('errors are announced as alerts, not just coloured', () => {
    assert.match(screens, /accessibilityRole="alert"/);
  });

  it('busy state is conveyed as text as well as a spinner', () => {
    // A spinner alone is invisible to a screen reader and to a user who cannot see motion.
    assert.match(screens, /Sending code…/);
    assert.match(screens, /Verifying…/);
    assert.match(screens, /accessibilityState=\{\{ disabled: !view\.canSend, busy: state\.busy \}\}/);
  });

  it('uses the shared token for minimum touch targets', () => {
    assert.match(screens, /minHeight: tokens\.touchTargetMin/);
    assert.doesNotMatch(screens, /position:\s*'absolute'/, 'no overlay may cover a control');
  });

  it('does not depend on colour alone for the error state', () => {
    // The error text itself carries the meaning; the colour is reinforcement.
    assert.match(screens, /InlineError/);
    assert.match(screens, /errorText/);
  });

  it('long text cannot clip: no fixed widths on the sign-in surfaces', () => {
    // The screens must survive 320px and a 200% text-size setting. A numeric width anywhere in the
    // sign-in layout is the usual cause of clipped buttons on small phones.
    assert.doesNotMatch(screens, /\bwidth:\s*\d+/, 'no numeric widths in the sign-in screens');
    assert.doesNotMatch(screens, /\bmaxWidth:/, 'no max width that would fight large text');
    // The email input keeps flex sizing so long addresses wrap rather than overflow; the code
    // field caps its length so a paste cannot overflow it.
    assert.match(screens, /input: \{[^}]*flex: 1/, 'the email input must be the flexible child');
    assert.match(screens, /maxLength=\{OTP_LENGTH\}/, 'the code field must cap its length');
  });

  it('the code field declares an OTP content type so the OS can autofill it', () => {
    assert.match(screens, /textContentType="oneTimeCode"/);
    assert.match(screens, /autoComplete="one-time-code"/);
  });

  it('the email field is an email field (keyboard, content type, no autocapitalisation)', () => {
    assert.match(screens, /keyboardType="email-address"/);
    assert.match(screens, /textContentType="emailAddress"/);
    assert.match(screens, /autoComplete="email"/);
    assert.match(screens, /autoCapitalize="none"/, 'addresses are lowercased before they are sent');
    assert.doesNotMatch(screens, /keyboardType="phone-pad"/, 'no phone keyboard may survive the migration');
    assert.doesNotMatch(screens, /\+91/, 'no country prefix may survive the migration');
  });
});
