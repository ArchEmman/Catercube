/**
 * Android hardware Back as an in-app navigation decision (V1 usability remediation).
 *
 * The owner's device report: pressing Back on in-app screens exited the app unexpectedly. This
 * module is the pure decision core — given the current UI context, what Back should do — so the
 * behaviour is unit-testable without a device, and `App.tsx` only wires the result to state.
 *
 * Priority (first match wins):
 *  1. `welcomeVisible` — the one-time welcome is the launch root; Back declines (platform default:
 *     the app backgrounds/exits, exactly Android behaviour on a root screen).
 *  2. `dialogOpen` — close the open dialog. No V1 surface is a dialog today; the layer exists so a
 *     future dialog closes before anything beneath it moves (wired and tested, currently always
 *     false — stated honestly, not a claim that dialogs exist).
 *  3. `switcherOpen` — the persona switcher is a full-surface layer drawn over the signed-in app
 *     (the builder is not even rendered beneath it), so Back leaves the switcher first, returning
 *     to the previous persona when one was left to open it; with no previous session (a true
 *     entry surface) Back declines like any root.
 *  4. `builderOpen` — the nested event-planner form closes first, back to the tab it sits on.
 *     The draft is intentionally preserved by the caller (Back is not a destructive action).
 *  5. `tabHistory` — pop the previous tab (role/tab flows: Back walks the tabs you visited).
 *  6. otherwise `root` — decline, so the platform default applies at a root screen.
 *
 * `root` is returned as an action kind rather than a boolean so the caller's contract is explicit
 * and the root-screen behaviour is pinned by tests: the handler must return `false` there and
 * never swallow the event.
 */

export interface BackContext {
  /** The one-time welcome gate is showing (nothing behind it to return to). */
  readonly welcomeVisible: boolean;
  /** A modal/dialog layer is open (no V1 surface sets this; the layer is wired for future use). */
  readonly dialogOpen: boolean;
  /** The nested event-planner form is open on the current tab. */
  readonly builderOpen: boolean;
  /** The persona switcher surface is showing (the demo principal was cleared to open it). */
  readonly switcherOpen: boolean;
  /** A previous persona exists to return to from the switcher. */
  readonly canExitSwitcher: boolean;
  /** Tabs visited before the current one, oldest first; Back pops the last entry. */
  readonly tabHistory: readonly string[];
}

export type BackAction =
  | { readonly kind: 'close_dialog' }
  | { readonly kind: 'close_builder' }
  | { readonly kind: 'exit_switcher' }
  | { readonly kind: 'pop_tab'; readonly tabId: string; readonly history: readonly string[] }
  /** Decline: the platform default applies (app backgrounds/exits at a true root screen). */
  | { readonly kind: 'root' };

/** Decide what hardware Back does for the given context. Pure; no side effects. */
export function backActionFor(context: BackContext): BackAction {
  if (context.welcomeVisible) return { kind: 'root' };
  if (context.dialogOpen) return { kind: 'close_dialog' };
  if (context.switcherOpen) {
    return context.canExitSwitcher ? { kind: 'exit_switcher' } : { kind: 'root' };
  }
  if (context.builderOpen) return { kind: 'close_builder' };
  const last = context.tabHistory[context.tabHistory.length - 1];
  if (last !== undefined) {
    return { kind: 'pop_tab', tabId: last, history: context.tabHistory.slice(0, -1) };
  }
  return { kind: 'root' };
}

/**
 * Record a tab change in the back history. Tapping the tab you are already on is a no-op (no
 * history entry for staying put), and an empty `fromTabId` (no tab yet) records nothing.
 * The history only ever holds tabs from the CURRENT role — callers clear it on a persona switch.
 */
export function pushTabHistory(
  history: readonly string[],
  fromTabId: string,
  toTabId: string
): readonly string[] {
  if (!fromTabId || fromTabId === toTabId) return history;
  return [...history, fromTabId];
}
