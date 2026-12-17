import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Static guards for identity/session hygiene on the sign-in screen.
 *
 * The mobile app has no React Native test renderer available in this sandbox, so instead of
 * pretending to render-verify, these tests assert the properties that caused (or would cause) real
 * defects. They are deliberately source-level and brittle-by-design: if the session reset is
 * refactored, a human must consciously re-establish the guarantee.
 */
const appPath = fileURLToPath(new URL('../App.tsx', import.meta.url));
const source = readFileSync(appPath, 'utf8');

describe('sign-out / switch-role hygiene', () => {
  it('resets every identity-scoped piece of UI state, not just the principal', () => {
    const signOut = /function signOut\(\)\s*\{([\s\S]*?)\n  \}/.exec(source);
    assert.ok(signOut, 'a single signOut() must own the session teardown');
    const body = signOut![1]!;

    // Regression: clearing only `principal` left the previous session's banners and tab selection
    // in state, so the sign-in screen could show a stale error from the identity that just left.
    for (const call of [
      'setPrincipal(null)',
      'setActiveTabId(\'\')',
      'setBannerMessage(null)',
      'setErrorMessage(null)'
    ]) {
      assert.ok(body.includes(call), `signOut() must call ${call}`);
    }
  });

  it('the Switch role control calls signOut rather than setting principal inline', () => {
    assert.match(
      source,
      /onPress=\{signOut\}/,
      'Switch role must go through the single teardown path'
    );
    assert.doesNotMatch(
      source,
      /onPress=\{\(\) => setPrincipal\(null\)\}/,
      'sign-out must not bypass the shared teardown'
    );
  });

  it('signing in resets the tab to the first destination of the NEW role', () => {
    const select = /function selectPrincipal\(next: Principal\)\s*\{([\s\S]*?)\n  \}/.exec(source);
    assert.ok(select);
    const body = select![1]!;
    // Reusing the previous role's tab id would show a destination the new role should not have.
    // V1 remediation: the APP destinations (host → Overview, caterer → Orders, crew/supervisor →
    // Assigned Jobs) are the same list the tab bar renders — one source of truth.
    assert.ok(body.includes('getAppDestinationsForRole(next.role)'));
    assert.ok(body.includes("setActiveTabId(tabs[0]?.id ?? '')"));
    assert.ok(body.includes('setBannerMessage(null)'));
    assert.ok(body.includes('setErrorMessage(null)'));
    // A persona switch is a context break for Back: no tab history and no pending switcher return
    // may survive into the new persona.
    assert.ok(body.includes('setTabHistory([])'));
    assert.ok(body.includes('setSwitcherReturn(null)'));
  });

  it('only mobile roles are offered; the admin identity stays out of the mobile app', () => {
    assert.match(
      source,
      /DEMO_PRINCIPALS\.filter\(\(p\) => p\.role !== 'admin'\)/,
      'the chooser must filter out admin'
    );
  });

  it('the sandbox / synthetic-principals warning is still rendered', () => {
    // Scope requirement: the notice may be shortened but must not disappear.
    assert.match(source, /Sandbox only/);
    assert.match(source, /synthetic/i);
    assert.match(source, /no live sign-in/i);
  });

  it('does not introduce app-owned floating overlays that could obscure content', () => {
    // The right-edge controls in the owner's screenshot are Android/Chrome system overlays.
    // Keeping the app free of absolute positioning means the app can never be the cause of
    // content or touch targets being obscured.
    assert.doesNotMatch(source, /position:\s*'absolute'/);
    assert.doesNotMatch(source, /\bzIndex:/);
    assert.doesNotMatch(source, /\belevation:/);
  });

  it('has no animation, so nothing can violate reduced-motion preferences', () => {
    // If motion is ever added, it must read the OS reduce-motion setting; this guard forces that
    // conversation instead of silently shipping ungoverned animation.
    assert.doesNotMatch(source, /\bAnimated\b/);
    assert.doesNotMatch(source, /LayoutAnimation/);
  });
});
