import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { backActionFor, pushTabHistory, type BackContext } from './android-back.ts';

/**
 * Android hardware Back behaviour (V1 usability remediation).
 *
 * The owner's device report: Back exited the app from in-app screens. These tests pin the
 * decision core (what Back does for each context) and the App wiring that applies it, so the
 * contract holds without a device: nested contexts navigate, root declines to the platform.
 *
 * Evidence kind: pure-logic behaviour tests + render-free source guards for the wiring. A real
 * Android Back keypress on a device is still an owner/device check — stated, not claimed.
 */

const base: BackContext = {
  welcomeVisible: false,
  dialogOpen: false,
  builderOpen: false,
  switcherOpen: false,
  canExitSwitcher: false,
  tabHistory: []
};

describe('android back: decision matrix', () => {
  it('declines at a true root screen so the platform default applies (never swallowed)', () => {
    assert.deepEqual(backActionFor(base), { kind: 'root' });
  });

  it('declines on the welcome gate — it is the launch root with nothing behind it', () => {
    assert.deepEqual(backActionFor({ ...base, welcomeVisible: true }), { kind: 'root' });
    // Even with other contexts set, the welcome gate wins: nothing is rendered behind it.
    assert.deepEqual(
      backActionFor({ ...base, welcomeVisible: true, builderOpen: true, tabHistory: ['overview'] }),
      { kind: 'root' }
    );
  });

  it('closes the nested planner form, before any tab history beneath it', () => {
    assert.deepEqual(backActionFor({ ...base, builderOpen: true }), { kind: 'close_builder' });
    assert.deepEqual(
      backActionFor({ ...base, builderOpen: true, tabHistory: ['overview', 'bookings'] }),
      { kind: 'close_builder' },
      'the form closes before the history pops'
    );
  });

  it('closes an open dialog before anything beneath it (layer wired for future dialogs)', () => {
    assert.deepEqual(backActionFor({ ...base, dialogOpen: true }), { kind: 'close_dialog' });
    assert.deepEqual(
      backActionFor({ ...base, dialogOpen: true, builderOpen: true }),
      { kind: 'close_dialog' },
      'a dialog sits above the form'
    );
  });

  it('returns from the persona switcher to the previous persona when one exists', () => {
    assert.deepEqual(
      backActionFor({ ...base, switcherOpen: true, canExitSwitcher: true }),
      { kind: 'exit_switcher' }
    );
  });

  it('treats the switcher without a previous session as a root (declines)', () => {
    assert.deepEqual(backActionFor({ ...base, switcherOpen: true, canExitSwitcher: false }), {
      kind: 'root'
    });
  });

  it('pops the most recent tab and keeps the rest of the history', () => {
    const action = backActionFor({ ...base, tabHistory: ['overview', 'discover'] });
    assert.deepEqual(action, { kind: 'pop_tab', tabId: 'discover', history: ['overview'] });
    const next = backActionFor({ ...base, tabHistory: action.kind === 'pop_tab' ? action.history : [] });
    assert.deepEqual(next, { kind: 'pop_tab', tabId: 'overview', history: [] });
    assert.deepEqual(backActionFor({ ...base, tabHistory: [] }), { kind: 'root' });
  });

  it('walks role/tab flows in order: builder → previous tabs → root', () => {
    const sequence: BackContext[] = [
      { ...base, builderOpen: true, tabHistory: ['overview', 'discover'] },
      { ...base, tabHistory: ['overview', 'discover'] },
      { ...base, tabHistory: ['overview'] },
      { ...base }
    ];
    const kinds = sequence.map((ctx) => backActionFor(ctx).kind);
    assert.deepEqual(kinds, ['close_builder', 'pop_tab', 'pop_tab', 'root']);
  });

  it('while the switcher is open it sits above whatever is beneath it', () => {
    // The switcher is a full surface drawn over the signed-in app — the builder and tabs are
    // not even rendered beneath it — so Back leaves the switcher first (restoring the prior
    // persona), never "closing" a hidden form.
    assert.deepEqual(
      backActionFor({
        ...base,
        switcherOpen: true,
        canExitSwitcher: true,
        builderOpen: true,
        tabHistory: ['overview']
      }),
      { kind: 'exit_switcher' }
    );
    // A true entry surface with nothing behind it declines, whatever state is left over.
    assert.deepEqual(
      backActionFor({ ...base, switcherOpen: true, canExitSwitcher: false, builderOpen: true }),
      { kind: 'root' }
    );
  });
});

describe('android back: tab history helper', () => {
  it('records the tab being left when the tab actually changes', () => {
    assert.deepEqual(pushTabHistory([], 'overview', 'bookings'), ['overview']);
    assert.deepEqual(pushTabHistory(['overview'], 'bookings', 'jobs'), ['overview', 'bookings']);
  });

  it('tapping the active tab records nothing (no history for staying put)', () => {
    assert.deepEqual(pushTabHistory(['overview'], 'bookings', 'bookings'), ['overview']);
  });

  it('records nothing when there is no current tab yet', () => {
    assert.deepEqual(pushTabHistory([], '', 'overview'), []);
  });
});

describe('android back: App wiring guards (render-free source checks)', () => {
  const appSource = readFileSync(fileURLToPath(new URL('../App.tsx', import.meta.url)), 'utf8');
  const code = appSource
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n');

  it('subscribes to the Android hardware back event, guarded to the platform', () => {
    assert.match(code, /BackHandler\.addEventListener\('hardwareBackPress'/);
    assert.match(
      code,
      /Platform\.OS !== 'android'/,
      'registration must be Android-only (react-native-web warns on web; browsers have history)'
    );
    const remove = /return \(\) => subscription\.remove\(\);/.exec(code);
    assert.ok(remove, 'the subscription must be disposed on unmount');
  });

  it('the handler applies every decision the pure module can return', () => {
    assert.match(code, /case 'close_builder':\s*\n\s*closeBuilder\(\);/);
    assert.match(code, /case 'exit_switcher':\s*\n\s*restoreSwitcher\(\);/);
    assert.match(code, /case 'pop_tab':\s*\n\s*setTabHistory\(action\.history\);/);
    assert.match(code, /setActiveTabId\(action\.tabId\);/);
    assert.match(code, /case 'close_dialog':/);
  });

  it('returns false at root so the platform default applies — the event is never swallowed', () => {
    const rootCase = /case 'root':\s*\n\s*default:\s*\n\s*return false;/.exec(code);
    assert.ok(rootCase, 'root must decline (return false), never exit programmatically');
    assert.doesNotMatch(code, /BackHandler\.exitApp/, 'no programmatic app exit anywhere');
  });

  it('feeds the live context into the decision (welcome, form, switcher, history)', () => {
    assert.match(code, /welcomeVisible: !firstRunSeen/);
    assert.match(code, /builderOpen,/);
    assert.match(code, /switcherOpen: auth\.mode\.kind === 'demo_only' && principal === null/);
    assert.match(code, /canExitSwitcher: switcherReturn !== null/);
    assert.match(code, /tabHistory$/m);
    // No dialog exists in V1 — the layer is honestly wired, not claimed present.
    assert.match(code, /dialogOpen: false/);
  });

  it('switching role remembers the session to return to; Back restores it exactly', () => {
    const signOut = /function signOut\(\)\s*\{([\s\S]*?)\n  \}/.exec(code);
    assert.ok(signOut, 'signOut must own the switcher entry');
    assert.match(
      signOut![1]!,
      /setSwitcherReturn\(\{ principal, tabId: currentTabId \}\)/,
      'the prior persona + tab must be remembered for Back'
    );
    const restore = /function restoreSwitcher\(\)\s*\{([\s\S]*?)\n  \}/.exec(code);
    assert.ok(restore, 'a restore path must exist');
    assert.match(restore![1]!, /setPrincipal\(saved\.principal\)/);
    assert.match(restore![1]!, /setActiveTabId\(saved\.tabId\)/);
    assert.match(restore![1]!, /setSwitcherReturn\(null\)/);
  });

  it('tab presses record history, close a planner left open, and ignore the active tab', () => {
    const selectTab = /function selectTab\(tabId: string\)\s*\{([\s\S]*?)\n  \}/.exec(code);
    assert.ok(selectTab, 'selectTab must own tab changes');
    const body = selectTab![1]!;
    assert.match(body, /if \(tabId === currentTabId\) return;/);
    assert.match(body, /pushTabHistory\(prev, currentTabId, tabId\)/);
    assert.match(body, /if \(builderOpen\) setBuilderOpen\(false\)/);
    assert.match(body, /setActiveTabId\(tabId\)/);
    // The tab bar routes through it, not straight to state.
    assert.match(code, /onPress=\{\(\) => selectTab\(tab\.id\)\}/);
  });

  it('the planner closes without destroying the draft (Back is not destructive)', () => {
    const close = /function closeBuilder\(\)\s*\{([\s\S]*?)\n  \}/.exec(code);
    assert.ok(close);
    const body = close![1]!;
    assert.match(body, /setBuilderOpen\(false\)/);
    assert.doesNotMatch(
      body,
      /setBuilderDraft/,
      'closing the planner must not reset the draft — only a send or persona switch does'
    );
  });

  it('the same synthetic event survives persona switches (nothing clears the bookings)', () => {
    // The shared demo bookings are only ever replaced by a send or a mutation — never by a
    // role switch — so every persona keeps walking the SAME synthetic event.
    const signOut = /function signOut\(\)\s*\{([\s\S]*?)\n  \}/.exec(code);
    const select = /function selectPrincipal\(next: Principal\)\s*\{([\s\S]*?)\n  \}/.exec(code);
    const restore = /function restoreSwitcher\(\)\s*\{([\s\S]*?)\n  \}/.exec(code);
    for (const [name, body] of [
      ['signOut', signOut?.[1]],
      ['selectPrincipal', select?.[1]],
      ['restoreSwitcher', restore?.[1]]
    ] as const) {
      assert.ok(body, `${name} must exist`);
      assert.ok(
        !body!.includes('setBookings('),
        `${name} must not clear or replace the shared bookings`
      );
    }
  });
});
