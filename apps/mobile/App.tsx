import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Image,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  StatusBar as RNStatusBar,
  Text,
  View
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  acknowledgeVendorAllergyBrief,
  calculateQuoteSnapshot,
  confirmFieldSafetyBriefRead,
  createInitialDemoBookings,
  DEMO_PRINCIPALS,
  DEMO_VENDORS,
  formatInrFromPaise,
  PILOT_SANDBOX_QUOTE_CONFIG,
  projectBookingForPrincipal,
  transitionBookingStatus,
  type BookingRecord,
  type BookingStatus,
  type Principal,
  type Role
} from '@catercube/core';
import {
  groupPrincipalsForDisplay,
  identitySubtitle,
  roleLabel,
  shortName
} from './src/identities';
import {
  defaultDemoPrincipal,
  eventOverviewModel,
  formatEventDate,
  humanStatus,
  nextStepGuidance,
  statusToneFor
} from './src/first-journey';
import { eventTimelineModel } from './src/event-builder';
import { EventOverviewCard, PreviewChip, WelcomeScreen } from './src/first-journey-screens';
import { EstimateReceipt } from './src/estimate-receipt';
import { ScatterBand, StageRail } from './src/motif';
import {
  EquipmentDiscrepancyReviewCard,
  EquipmentReturnCard,
  EventTimeline,
  OpsDispatchCard,
  OrderedMenuCard,
  PlanEventActionCard,
  PlanEventCard,
  SpecialRequestsCard
} from './src/event-builder-screens';
import {
  createEmptyDraft,
  demoDispatchPlan,
  equipmentReconciliationModel,
  logEquipmentReturn,
  selectVendor,
  simulateOpsDispatch,
  submitEventRequest,
  type EventBuilderDraft
} from './src/event-builder';
import { getAppDestinationsForRole } from './src/navigation';
import { backActionFor, pushTabHistory } from './src/android-back';
import { tokens } from './src/tokens';
import { Icon, type IconName } from './src/icon';
import { GuestCountControl } from './src/guest-count-control';
import { NoticeBanner } from './src/notice-banner';
import { vendorEmblemFor } from './src/vendor-identities';
import { useBrandFonts } from './src/font-loader';
import {
  readFirstRunSeen,
  readSurface,
  reviewControlsAvailable,
  writeFirstRunSeen,
  writeSurface
} from './src/review-shell';
import {
  initialSessionPhase,
  initialSignInState,
  type SessionPhase,
  type SignInEvent,
  type SignInState
} from './src/signin-flow';
import {
  AuthUnavailable,
  CodeEntry,
  EmailEntry,
  RestoringSession,
  SessionEndedNotice,
  SignedInPendingRole,
  AssignedBookings
} from './src/signin-screens';
import { createMobileAuthRuntime, type MobileAuthRuntime } from './src/signin-runtime';
import type {
  BookingActionOutcome,
  BookingActionPayload,
  BookingsResult,
  WhoAmIResult
} from './src/api-client';
import {
  writeFlowOutcome,
  type OutcomeTone
} from './src/booking-action-flow';
import { createSupabaseClientFactory } from './src/supabase-client-factory';

// Mobile app targets Client, Vendor, Field Crew, and Supervisor roles.
const MOBILE_PRINCIPALS = DEMO_PRINCIPALS.filter((p) => p.role !== 'admin');

/**
 * Build the auth runtime once for the lifetime of the app.
 *
 * `process.env` values are inlined by the bundler at build time, so reading them here is equivalent
 * to reading them at module scope but keeps the construction off the import path — a factory that
 * throws must not prevent the app from rendering its "not configured" screen.
 */
function useAuthRuntime(): MobileAuthRuntime {
  return useMemo(
    () =>
      createMobileAuthRuntime({
        env: {
          EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
          EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
          EXPO_PUBLIC_SUPABASE_AUTH_ENABLED: process.env.EXPO_PUBLIC_SUPABASE_AUTH_ENABLED,
          EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED: process.env.EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED,
          EXPO_PUBLIC_DEPLOYMENT: process.env.EXPO_PUBLIC_DEPLOYMENT
        },
        // The real SDK client. Constructed only if the provider gate above allows it.
        clientFactory: createSupabaseClientFactory,
        isDevelopmentBuild: __DEV__
      }),
    []
  );
}

/**
 * Optional render seam for preview/evidence renders only. Production renders `App` bare and the
 * session starts on the event workspace as the event host; a render harness may pass `null` to
 * capture the entry surface (first-run explanation + persona switcher) without tapping through.
 */
export interface AppProps {
  readonly initialDemoPrincipal?: Principal | null;
  /** Render seam: capture post-welcome surfaces without tapping through (evidence renders only). */
  readonly initialFirstRunSeen?: boolean;
  /** Render seam: start on a specific tab (evidence renders only; production starts on `tabs[0]`). */
  readonly initialTabId?: string;
  /** Render seam: start with the planner open on Overview (evidence renders only). */
  readonly initialBuilderOpen?: boolean;
  /**
   * Render seam: start from a specific bookings list (evidence renders only) — used to render
   * real App cards for records built through the actual core chain (e.g. a request carrying
   * special requests and user-reported entries). Production always starts from the demo fixtures.
   */
  readonly initialBookings?: readonly BookingRecord[];
}

export default function App({
  initialDemoPrincipal,
  initialFirstRunSeen,
  initialTabId,
  initialBuilderOpen,
  initialBookings
}: AppProps = {}) {
  const auth = useAuthRuntime();
  // Brand fonts (Newsreader + IBM Plex Sans) for the review shell and native alike. Text renders
  // once the real faces are registered; until then the canvas shows, never a system-font layout.
  const fontsReady = useBrandFonts();
  /**
   * S29 polish — the demo session starts as the event host on the event workspace, so the first
   * screen is a working event, not an identity chooser. The persona switcher remains reachable as
   * a secondary control (header sign-out returns to it); it grants nothing but local state, exactly
   * as before.
   */
  const restoredSurface = readSurface(); // web review shell only; null on native/node
  const [principal, setPrincipal] = useState<Principal | null>(() => {
    if (initialDemoPrincipal !== undefined) return initialDemoPrincipal;
    if (restoredSurface && restoredSurface.principalId === null) return null; // back to the switcher
    const storedId = restoredSurface?.principalId;
    const stored = storedId ? MOBILE_PRINCIPALS.find((p) => p.id === storedId) : undefined;
    return stored ?? defaultDemoPrincipal();
  });
  /**
   * Welcome gate (S29 polish): one full-screen explanation per launch — the honest stand-in for
   * sign-in, since this build has no real accounts. After it, the app behaves like a product:
   * straight into the event workspace as the demo host, switcher secondary in the header.
   */
  const [firstRunSeen, setFirstRunSeenState] = useState<boolean>(
    initialFirstRunSeen ?? readFirstRunSeen()
  );
  const setFirstRunSeen = (seen: boolean): void => {
    setFirstRunSeenState(seen);
    if (seen) writeFirstRunSeen();
  };
  const [bookings, setBookings] = useState<readonly BookingRecord[]>(() =>
    initialBookings ?? createInitialDemoBookings()
  );
  /**
   * S29 event-builder slice — the host plans a synthetic event locally (product-brief §3 steps
   * 2–6) through the real core rule engine (`createBookingRequest`). Local state only; no network.
   */
  const [builderOpen, setBuilderOpen] = useState<boolean>(initialBuilderOpen ?? false);
  const [builderDraft, setBuilderDraft] = useState<EventBuilderDraft>(createEmptyDraft());
  const [builderSubmitting, setBuilderSubmitting] = useState<boolean>(false);
  const [builderError, setBuilderError] = useState<string | null>(null);
  const [builderFieldErrors, setBuilderFieldErrors] = useState<
    Readonly<Record<string, string>> | null
  >(null);
  /** Increments on each failed send so the planner can focus/scroll to the first invalid field. */
  const [builderValidationNonce, setBuilderValidationNonce] = useState<number>(0);
  /** The content ScrollView — the planner scrolls sections into view after a failed send. */
  const scrollRef = useRef<React.ElementRef<typeof ScrollView> | null>(null);
  const [activeTabId, setActiveTabId] = useState<string>(
    initialTabId ?? restoredSurface?.tabId ?? ''
  );
  /**
   * Android Back context (V1 usability remediation): tabs visited before the current one within
   * the current role, and the session left behind when the persona switcher was opened — so Back
   * walks back through role/tab flows and out of the switcher instead of exiting the app.
   * Both are cleared whenever the persona itself changes.
   */
  const [tabHistory, setTabHistory] = useState<readonly string[]>([]);
  const [switcherReturn, setSwitcherReturn] = useState<{ principal: Principal; tabId: string } | null>(
    null
  );
  // Review-shell persistence: remember persona + tab across direction reloads (web demo only).
  useEffect(() => {
    if (auth.mode.kind !== 'demo_only' || !reviewControlsAvailable()) return;
    writeSurface(principal?.id ?? null, activeTabId);
  }, [auth.mode.kind, principal, activeTabId]);
  const [guestCount, setGuestCount] = useState<number>(60);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const dismissBanner = useCallback(() => setBannerMessage(null), []);
  const dismissError = useCallback(() => setErrorMessage(null), []);

  /**
   * Two independent sources of "who is this?".
   *
   * `sessionPhase` tracks the real provider session (restore → signed in / signed out).
   * `principal` tracks the sandbox demo identity. They are never both set: `resolveSignInMode()`
   * decides which surface exists, and the demo chooser is only rendered in `demo_only` mode.
   */
  const [sessionPhase, setSessionPhase] = useState<SessionPhase>(initialSessionPhase);
  const [signIn, setSignIn] = useState<SignInState>(initialSignInState);
  /**
   * The server's answer about this session. `null` means "not asked yet".
   *
   * The app never derives a role locally: this comes from /api/v1/auth/me, which resolves the
   * provider subject through a server-side directory. If it is missing, we show pending-role.
   */
  const [whoAmI, setWhoAmI] = useState<WhoAmIResult | null>(null);
  const [resolving, setResolving] = useState<boolean>(false);
  /**
   * The caller's scoped bookings from GET /api/v1/bookings (Session 15), fetched only after /me
   * reports an assigned principal. Rendered exactly as the server returned it — never synthesized
   * or widened. `null` means "not fetched yet".
   */
  const [apiBookings, setApiBookings] = useState<BookingsResult | null>(null);
  const [bookingsLoading, setBookingsLoading] = useState<boolean>(false);
  /**
   * Session 21 — the guided write to `POST /api/v1/bookings/[id]/actions`.
   *
   * Single-flight: `actionInFlight` disables every write affordance until the outcome AND the
   * post-outcome refresh have completed — the acknowledgement has no server-side duplicate guard,
   * so an accidental repeat must be impossible from this surface. There is no auto-retry anywhere.
   * The banner is set only after the refresh, and is phrased around what the server now says.
   */
  const [actionInFlight, setActionInFlight] = useState<boolean>(false);
  const [actionOutcome, setActionOutcome] = useState<{
    bookingId: string;
    tone: OutcomeTone;
    message: string;
  } | null>(null);
  const phaseRef = useRef<SessionPhase>(sessionPhase);
  phaseRef.current = sessionPhase;

  // Restore once on launch. In demo/disabled modes there is no shell, so there is nothing to restore.
  useEffect(() => {
    let cancelled = false;
    const shell = auth.shell;
    if (!shell) {
      setSessionPhase({ kind: 'signed_out', notice: null });
      return;
    }
    void shell.restore().then((phase) => {
      // Guard against a late resolution after unmount (Expo fast refresh in development).
      if (!cancelled) setSessionPhase(phase);
    });
    return () => {
      cancelled = true;
    };
  }, [auth.shell]);

  /**
   * Ask the server who this session is.
   *
   * Runs on every entry into signed_in, including a restored session, so a role change or a
   * suspension takes effect on the next launch. A null result (no API configured) leaves the screen
   * on pending-role; it never substitutes a demo identity.
   */
  const resolvePrincipal = useCallback(async () => {
    const shell = auth.shell;
    if (!shell) return;
    setResolving(true);
    try {
      const result = await shell.resolvePrincipal();
      setWhoAmI(result);
      setSessionPhase((prev) =>
        prev.kind === 'signed_in'
          ? {
              ...prev,
              server:
                result === null
                  ? 'unknown'
                  : result.kind === 'assigned'
                    ? 'assigned'
                    : result.kind
            }
          : prev
      );
    } finally {
      setResolving(false);
    }
  }, [auth.shell]);

  const serverState = sessionPhase.kind === 'signed_in' ? sessionPhase.server : null;
  useEffect(() => {
    if (serverState !== 'unknown') return;
    void resolvePrincipal();
  }, [serverState, resolvePrincipal]);

  /**
   * Load the caller's bookings once the server has assigned them a principal.
   *
   * Deliberately gated on `whoAmI`: an unassigned caller never triggers a bookings request at all,
   * and a retry re-runs through the same shell method, which reads the stored session itself — no
   * token is ever passed around the UI layer.
   */
  const loadBookings = useCallback(async () => {
    const shell = auth.shell;
    if (!shell) return;
    setBookingsLoading(true);
    try {
      const result = await shell.fetchBookings();
      setApiBookings(result);
    } finally {
      setBookingsLoading(false);
    }
  }, [auth.shell]);

  /**
   * Submit one guided booking action.
   *
   * Sequence for EVERY outcome: write → refetch the list from the server → only then set the
   * banner. Nothing optimistic is ever claimed: a success is phrased around the refreshed status
   * the server returned, an ambiguous failure says the result is unknown and shows the refreshed
   * state, and a denial shows the server's own text. `unauthorized` switches the screen to the
   * existing session-ended surface (the same answer the reads produce) — there is no fallback to
   * cookies or demo identities anywhere on this path.
   */
  const submitAction = useCallback(
    async (bookingId: string, payload: BookingActionPayload) => {
      const shell = auth.shell;
      if (!shell || actionInFlight) return;
      setActionInFlight(true);
      setActionOutcome(null);
      try {
        const outcome: BookingActionOutcome | null = await shell.submitBookingAction(bookingId, payload);
        if (!outcome) {
          setActionOutcome({
            bookingId,
            tone: 'error',
            message: 'The CaterCube API is not configured on this build.'
          });
          return;
        }

        // Refresh state after every outcome — the source of truth for what is (or is not) recorded.
        let refreshedStatus: string | null = null;
        let refreshFailed = false;
        if (outcome.kind === 'unauthorized') {
          // The credential was refused and nothing was written. Mirror the read path's handling:
          // the bookings result becomes `unauthorized`, which renders the session-ended surface.
          setApiBookings({ kind: 'unauthorized', code: outcome.code });
        } else {
          try {
            const refreshed = await shell.fetchBookings();
            setApiBookings(refreshed);
            refreshedStatus =
              refreshed?.kind === 'loaded'
                ? (refreshed.bookings.find((b) => b.id === bookingId)?.status ?? null)
                : null;
            if (refreshed === null || refreshed.kind === 'unavailable') refreshFailed = true;
          } catch {
            refreshFailed = true;
          }
          const flow = writeFlowOutcome(outcome, refreshedStatus, refreshFailed);
          setActionOutcome({ bookingId, tone: flow.tone, message: flow.message });
        }
      } finally {
        setActionInFlight(false);
      }
    },
    [actionInFlight, auth.shell]
  );

  const assigned = whoAmI?.kind === 'assigned' ? whoAmI : null;
  useEffect(() => {
    if (!assigned) return;
    void loadBookings();
    // Re-fetch only when the assigned principal identity changes (sign-out/in or re-resolve).
  }, [assigned?.principal.id, loadBookings]);

  /**
   * Run one sign-in event through the shell.
   *
   * The shell owns the reducer and the provider effects, so the component never decides what a
   * failed send means or whether a stored session counts as signed in.
   */
  const handleSignIn = useCallback(
    async (state: SignInState, event: SignInEvent) => {
      const shell = auth.shell;
      if (!shell) return;
      const result = await shell.handle(state, event);
      setSignIn(result.state);
      if (result.signedIn && result.subject) {
        setWhoAmI(null);
        setApiBookings(null);
        setActionInFlight(false);
        setActionOutcome(null);
        setSessionPhase({
          kind: 'signed_in',
          subject: result.subject,
          refreshing: false,
          // Triggers the resolve effect above; we do not guess a role in the meantime.
          server: 'unknown'
        });
      }
    },
    [auth.shell]
  );

  const destinations = useMemo(() => {
    if (!principal) return [];
    // Event-first navigation (S29 polish): the host's first tab is the event itself, ahead of
    // discovery. Role separation and the 3–5 destination contract are untouched. One source of
    // truth with the tab a persona lands on after a role switch (V1 remediation) — see
    // `getAppDestinationsForRole` in navigation.ts.
    return getAppDestinationsForRole(principal.role);
  }, [principal]);

  const currentTabId = activeTabId || destinations[0]?.id || '';

  /**
   * Android hardware Back (V1 usability remediation).
   *
   * The decision lives in `backActionFor` (pure, unit-tested); this effect only applies it:
   * nested form → close (draft kept), persona switcher → return to the previous persona,
   * tabs → pop the previous tab, root → decline so the platform default applies (the app
   * backgrounds/exits at a true root, which is expected Android behaviour — Back must never
   * exit from an in-app context). Registered on Android only: react-native-web warns that
   * BackHandler is unsupported on web, and the browser has its own history.
   */
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      const action = backActionFor({
        welcomeVisible: !firstRunSeen,
        // No modal/dialog surface exists in the V1 build; the layer is wired (and tested) so a
        // future dialog would close first. Stated honestly: always false in this pilot.
        dialogOpen: false,
        builderOpen,
        switcherOpen: auth.mode.kind === 'demo_only' && principal === null,
        canExitSwitcher: switcherReturn !== null,
        tabHistory
      });
      switch (action.kind) {
        case 'close_dialog':
          return true;
        case 'close_builder':
          closeBuilder();
          return true;
        case 'exit_switcher':
          restoreSwitcher();
          return true;
        case 'pop_tab':
          setTabHistory(action.history);
          setActiveTabId(action.tabId);
          return true;
        case 'root':
        default:
          return false;
      }
    });
    return () => subscription.remove();
  }, [auth.mode.kind, firstRunSeen, principal, builderOpen, switcherReturn, tabHistory]);

  const scopedBookings = useMemo(() => {
    if (!principal) return [];
    return bookings
      .map((b) => projectBookingForPrincipal(principal, b))
      .filter((b): b is NonNullable<typeof b> => b !== null);
  }, [bookings, principal]);

  const verifiedVendors = useMemo(
    () => DEMO_VENDORS.filter((v) => v.verificationStatus === 'VERIFIED_PILOT_PARTNER'),
    []
  );

  /** The caterer catalog attached to the signed-in persona (vendor personas only), for My Kitchen. */
  const vendorCatalog = useMemo(() => {
    if (!principal?.vendorId) return null;
    return DEMO_VENDORS.find((v) => v.id === principal.vendorId) ?? null;
  }, [principal]);

  const sampleQuote = useMemo(
    () =>
      calculateQuoteSnapshot(
        { menuSubtotalPaise: guestCount * 95000, guestCount },
        PILOT_SANDBOX_QUOTE_CONFIG
      ),
    [guestCount]
  );

  /**
   * The event workspace model for the host's first screen (S29 polish). Derived purely from the
   * synthetic booking fixture and the vendor catalog it references — no invented facts. The
   * preview entry and the signed-in Overview tab render the same model.
   */
  const firstBooking = bookings[0];
  const firstEventOverview = useMemo(
    () => (firstBooking ? eventOverviewModel(firstBooking) : null),
    [firstBooking]
  );

  /**
   * Sign out / switch role.
   *
   * Clearing `principal` alone is not enough: it leaves the previous session's tab selection and
   * its success/error banners in component state, so the sign-in screen could show a stale
   * "action blocked" message from the identity that just left. Every identity-scoped piece of UI
   * state is reset together here, so no residue of the prior session survives the switch.
   *
   * This is presentational session hygiene only. It grants or revokes no permission — role
   * authorization is enforced by `core` and, on the server, by the API layer.
   */
  function signOut() {
    // Ending a real provider session is asynchronous (revoke, then clear). The UI is reset
    // immediately so the user is never left on a screen showing another person's event, and the
    // credentials are removed whether or not the revoke succeeds — `SecureSessionManager` owns that.
    const shell = auth.shell;
    if (shell) {
      setSessionPhase({ kind: 'signed_out', notice: 'signed_out' });
      void shell.signOut();
    }
    // In the demo build "Switch role" opens the persona switcher, not a real sign-out: remember
    // where the user was so hardware Back from the switcher returns to this exact persona and tab
    // instead of exiting the app (V1 usability remediation).
    if (auth.mode.kind === 'demo_only' && principal) {
      setSwitcherReturn({ principal, tabId: currentTabId });
    }
    setPrincipal(null);
    setActiveTabId('');
    setTabHistory([]);
    setBannerMessage(null);
    setErrorMessage(null);
    // Sign-in form and quote-preview input both belong to the previous session.
    setSignIn(initialSignInState());
    setWhoAmI(null);
    setApiBookings(null);
    setBookingsLoading(false);
    setResolving(false);
    setActionInFlight(false);
    setActionOutcome(null);
    setGuestCount(60);
  }

  /**
   * Restore the persona left behind when the switcher was opened (hardware Back). The builder
   * was NOT reset when the switcher opened, so returning lands on the exact prior context —
   * including a planner that was open. Tabs come back exactly as they were left; the back
   * history starts fresh (the switcher is a context break).
   */
  function restoreSwitcher() {
    const saved = switcherReturn;
    if (!saved) return;
    setSwitcherReturn(null);
    setPrincipal(saved.principal);
    setActiveTabId(saved.tabId);
    setBannerMessage(null);
    setErrorMessage(null);
  }

  function selectPrincipal(next: Principal) {
    setPrincipal(next);
    // Land on the role's PRIMARY work area — the same `tabs[0]` the tab bar renders: the host
    // on Overview (the Plan an event action lives there), the caterer on Orders, crew and
    // supervisor on Assigned Jobs (V1 usability remediation).
    const tabs = getAppDestinationsForRole(next.role);
    setActiveTabId(tabs[0]?.id ?? '');
    setTabHistory([]);
    setSwitcherReturn(null);
    setBannerMessage(null);
    setErrorMessage(null);
    // The builder belongs to the host's session; a persona switch must not inherit a half-built
    // event from the previous persona.
    setBuilderOpen(false);
    setBuilderDraft(createEmptyDraft());
    setBuilderSubmitting(false);
    setBuilderError(null);
    setBuilderFieldErrors(null);
  }

  /** Tab press: record the tab we came from (so Back can return), close a planner left open on
   *  the old tab (the draft is kept), and only then switch. Tapping the active tab is a no-op. */
  function selectTab(tabId: string) {
    if (tabId === currentTabId) return;
    setTabHistory((prev) => pushTabHistory(prev, currentTabId, tabId));
    if (builderOpen) setBuilderOpen(false);
    setActiveTabId(tabId);
  }

  /** Open the step-by-step planner on the current surface. The draft survives close/reopen and
   *  Back — only a successful send or a persona switch starts a fresh one. */
  function openBuilder() {
    setBuilderError(null);
    setBuilderFieldErrors(null);
    setBuilderOpen(true);
  }

  /** Close the planner without sending (the Close button and Android Back both land here). */
  function closeBuilder() {
    setBuilderOpen(false);
    setBuilderError(null);
    setBuilderFieldErrors(null);
  }

  /** One draft-patch path for every surface that renders the planner: choosing a different
   *  caterer resets the dishes/choices that belonged to the old one (via `selectVendor`). */
  function patchBuilderDraft(patch: Partial<EventBuilderDraft>) {
    // Any edit clears the previous attempt's top-level error (per-field errors are cleared
    // precisely, field by field, inside PlanEventCard's handleDraft).
    setBuilderError(null);
    setBuilderDraft((prev) =>
      patch.vendorId != null && patch.vendorId !== prev.vendorId
        ? selectVendor(prev, patch.vendorId)
        : { ...prev, ...patch }
    );
  }

  /**
   * S29 event builder — the host's local "send request" action.
   *
   * Validation and materialization happen entirely in `@catercube/core` (`createBookingRequest`):
   * the same rules as the server route — 48-hour floor, verified vendor, on-menu dishes, allergen
   * lexicon, safety-conflict acknowledgement, terms version, recomputed quote. On success the new
   * REQUESTED booking is prepended to the local demo bookings; on failure the core's field errors
   * render inline. No network anywhere, and no claim that anyone was contacted.
   */
  function submitLocalEventRequest() {
    if (!principal) return;
    setBuilderSubmitting(true);
    setBuilderError(null);
    setBuilderFieldErrors(null);
    const result = submitEventRequest(
      builderDraft,
      principal,
      bookings,
      DEMO_VENDORS,
      new Date().toISOString()
    );
    setBuilderSubmitting(false);
    if (!result.ok || !result.booking) {
      setBuilderError(result.error ?? 'The request did not pass validation.');
      setBuilderFieldErrors(result.fieldErrors ?? null);
      setBuilderValidationNonce((n) => n + 1);
      setBannerMessage(null);
      return;
    }
    const created = result.booking;
    setBookings((prev) => [created, ...prev]);
    setBuilderOpen(false);
    setBuilderDraft(createEmptyDraft());
    setBuilderFieldErrors(null);
    // Make the route back obvious (V1 remediation): land on My Events where the new request is
    // the first card with its timeline, record where we came from so Back returns there, and
    // point at it in the banner. The disclosure wording is unchanged — only a sentence is added.
    setTabHistory((prev) => pushTabHistory(prev, currentTabId, 'bookings'));
    setActiveTabId('bookings');
    setBannerMessage(
      'Request saved on this device as REQUESTED — simulated only; nobody was contacted. The caterer decides next in this preview. Find it as the first card under Requests, with its stage tracker.'
    );
  }

  function applyMutation(bookingId: string, fn: (b: BookingRecord) => { ok: boolean; error?: string; booking?: BookingRecord }, successMsg: string) {
    setErrorMessage(null);
    setBannerMessage(null);
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) {
      setErrorMessage(`Booking ${bookingId} not found.`);
      return;
    }
    const res = fn(target);
    if (!res.ok || !res.booking) {
      setErrorMessage(res.error ?? 'Action blocked by safety/authorization policy.');
      return;
    }
    setBookings((prev) => prev.map((item) => (item.id === bookingId ? res.booking! : item)));
    setBannerMessage(successMsg);
  }

  // Welcome gate (S29 polish, demo branch only): a true full-screen branded step before any app
  // chrome — the honest equivalent of sign-in for a build with no real accounts. The provider and
  // not-configured modes return earlier in the render chain below and are never gated by this.
  if (!fontsReady) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <View style={styles.fontGate} />
      </SafeAreaView>
    );
  }

  if (auth.mode.kind === 'demo_only' && !firstRunSeen) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <WelcomeScreen onAck={() => setFirstRunSeen(true)} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />

      {/* App bar. The ROLE is the title — a first-time viewer can tell in three seconds which
          side of the event they are looking at — the persona is the caption, and the cube mark
          stays the brand anchor on the approved near-black chrome. */}
      <View style={[styles.header, styles.headerWithInset]}>
        <Image
          source={require('./assets/brand/catercube-icon.png')}
          accessibilityLabel="CaterCube"
          style={styles.brandIcon}
        />
        <View style={styles.headerText}>
          <Text style={styles.headerRole} numberOfLines={1}>
            {principal ? roleLabel(principal.role) : 'CaterCube'}
          </Text>
          <Text style={styles.headerPersona} numberOfLines={1}>
            {principal ? shortName(principal.name) : 'Sandbox pilot'}
          </Text>
        </View>
        {principal ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Switch role. Currently viewing as ${principal.name}`}
            accessibilityHint="Returns to the entry screen with the demo persona switcher"
            onPress={signOut}
            style={({ pressed }) => [styles.switchBtn, pressed && styles.switchBtnPressed]}
          >
            <Text style={styles.switchBtnText}>Switch</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Quiet, persistent disclosure marker for every demo surface (S29 polish). One small chip
          replaces the repeating full-width sandbox walls; the unmistakable one-time first-run
          explanation and honest copy carry the rest. */}
      {auth.mode.kind === 'demo_only' ? <PreviewChip /> : null}

      {/* Feedback sits ABOVE the scroll area (V1 remediation): after an action the confirmation
          or error must be visible without scrolling back to the top of the list. */}
      {errorMessage ? (
        <NoticeBanner
          tone="error"
          title="Action not completed"
          message={errorMessage}
          onDismiss={dismissError}
        />
      ) : null}

      {bannerMessage ? (
        <NoticeBanner
          tone="success"
          title="Saved on this device"
          message={bannerMessage}
          onDismiss={dismissBanner}
        />
      ) : null}

      <ScrollView
        ref={scrollRef}
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
      >
        {auth.mode.kind === 'enabled' ? (
          /*
           * Real provider mode. Exactly one of these renders, and none of them can reach the demo
           * chooser below: the two surfaces are separate branches of this ternary, not a fallback
           * chain, so a provider failure cannot decay into a synthetic identity.
           */
          sessionPhase.kind === 'restoring' ? (
            <RestoringSession />
          ) : sessionPhase.kind === 'signed_in' && whoAmI?.kind === 'assigned' ? (
            /*
             * The server assigned this session a principal: show the bookings it returned for that
             * principal and nothing else. There is no path from here to the demo chooser. The one
             * write affordance (Session 21) goes to the bearer-protected actions route with the
             * server as the only authority; the demo surface below remains a separate branch.
             */
            <AssignedBookings
              subject={sessionPhase.subject}
              principalName={whoAmI.principal.name}
              role={whoAmI.principal.role}
              loading={bookingsLoading}
              refreshing={bookingsLoading || actionInFlight}
              result={apiBookings}
              actionInFlight={actionInFlight}
              actionOutcome={actionOutcome}
              onSubmitAction={(bookingId, payload) => void submitAction(bookingId, payload)}
              onRetry={() => void loadBookings()}
              onSignOut={signOut}
            />
          ) : sessionPhase.kind === 'signed_in' ? (
            <SignedInPendingRole
              subject={sessionPhase.subject}
              onSignOut={signOut}
              resolving={resolving}
              outcome={whoAmI}
              onRetry={() => void resolvePrincipal()}
            />
          ) : (
            <>
              {sessionPhase.notice ? <SessionEndedNotice notice={sessionPhase.notice} /> : null}
              {signIn.step === 'email' ? (
                <EmailEntry
                  state={signIn}
                  onEmailChange={(value) => {
                    setSignIn((prev) => ({ ...prev, emailInput: value, error: null }));
                  }}
                  onSend={() => void handleSignIn(signIn, { type: 'send_requested' })}
                />
              ) : (
                <CodeEntry
                  state={signIn}
                  onCodeChange={(value) => {
                    setSignIn((prev) => ({
                      ...prev,
                      codeInput: value.replace(/\D/g, '').slice(0, 6),
                      error: null
                    }));
                  }}
                  onVerify={() => void handleSignIn(signIn, { type: 'verify_requested' })}
                  onResend={() => void handleSignIn(signIn, { type: 'send_requested' })}
                  onEditEmail={() => setSignIn((prev) => ({ ...prev, step: 'email', pendingEmail: null, codeInput: '', sendsForPendingEmail: 0, error: null }))}
                />
              )}
            </>
          )
        ) : auth.mode.kind === 'not_configured' ? (
          <AuthUnavailable />
        ) : !principal ? (
          /*
           * Event-first entry (S29 polish). The first screen is the synthetic event itself — the
           * same workspace model the signed-in Overview tab renders — with a one-time first-run
           * explanation ahead of it. The demo personas collapse into a clearly-labelled secondary
           * switcher below, and no fixture ID is printed as product content anywhere on this
           * surface. The disclosure stays unmistakable: first-run card, persistent preview chip,
           * and the compact sandbox line in the switcher.
           */
          <>
            {firstEventOverview ? (
              <EventOverviewCard
                model={
                  // Entry preview: suppress the next-step line — the timeline and stage
                  // controls it refers to only exist once a persona is signed in.
                  firstEventOverview.nextStep == null
                    ? firstEventOverview
                    : { ...firstEventOverview, nextStep: null }
                }
              />
            ) : null}

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Explore the pilot as</Text>
              <Text style={styles.bodySecondary}>
                This session starts as the event host. Open another role to step into the same
                synthetic event from its side. Sandbox only — no live sign-in. Every persona is
                fixed demo data; payments, call recording and continuous GPS stay off in this
                pilot build.
              </Text>

              {groupPrincipalsForDisplay(MOBILE_PRINCIPALS).map(({ group, members }) => (
                <View key={group.role} style={styles.identityGroup}>
                  <Text style={styles.identityGroupLabel}>{group.label}</Text>
                  {/* Task orientation (V1 remediation): say what stepping into this persona DOES
                      before the evaluator picks — the owner could not tell which role to use. */}
                  <Text style={styles.identityGroupTask}>{group.task}</Text>
                  <View style={styles.identityGroupList}>
                    {members.map((p, index) => {
                      const subtitle = identitySubtitle(p, group.label);
                      return (
                        <Pressable
                          key={p.id}
                          accessibilityRole="button"
                          accessibilityLabel={`Switch to the ${group.label} demo persona: ${shortName(p.name)}`}
                          accessibilityHint="Switches the demo session to this persona"
                          onPress={() => selectPrincipal(p)}
                          style={({ pressed }) => [
                            styles.identityRow,
                            index === 0 && styles.identityRowFirst,
                            pressed && styles.identityRowPressed
                          ]}
                        >
                          <View style={styles.identityTextCol}>
                            <Text style={styles.identityName} numberOfLines={1}>
                              {shortName(p.name)}
                            </Text>
                            {subtitle ? (
                              <Text style={styles.identityMeta} numberOfLines={1}>
                                {subtitle}
                              </Text>
                            ) : null}
                          </View>
                          {/* Decorative affordance: hidden from screen readers on both platforms,
                              because the accessible name already describes the action. */}
                                                      <Icon
                              name="chevron"
                              size={16}
                              color={tokens.colors.textSecondary}
                            />
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
          </>
        ) : (
          <>
            {/* Event-first workspace (S29 polish): the host's first tab IS the event — now with
                the prominent Plan an event action (V1 remediation). While the planner is open it
                takes over this surface; Close/Back returns here with the draft kept. */}
            {principal.role === 'client' && currentTabId === 'overview' ? (
              builderOpen ? (
                <PlanEventCard
                  draft={builderDraft}
                  vendors={verifiedVendors}
                  onDraft={patchBuilderDraft}
                  onSubmit={submitLocalEventRequest}
                  onClose={closeBuilder}
                  submitting={builderSubmitting}
                  error={builderError}
                  fieldErrors={builderFieldErrors}
                  validationNonce={builderValidationNonce}
                  onFieldErrorsChange={setBuilderFieldErrors}
                  scrollRef={scrollRef}
                />
              ) : (
                <>
                  {firstEventOverview ? <EventOverviewCard model={firstEventOverview} /> : null}
                  <PlanEventActionCard onOpen={openBuilder} />
                  {/* The retired "Safety & Support" tab lived here: the same honest limits, at the
                      foot of the event workspace instead of competing for a tab. */}
                  <View style={styles.limitsBlock}>
                    <Text style={styles.limitsTitle}>Pilot limits and privacy</Text>
                    <Text style={styles.limitsText}>
                      Masked calling, SMS or WhatsApp OTP and live payment capture stay disabled
                      until India provider contracts (D-007) and commercial terms (D-006) are
                      approved.
                    </Text>
                    <Text style={styles.limitsText}>
                      Stage checklists and equipment counts work in this build. Call recording,
                      event video and continuous client-visible GPS remain off (R-003).
                    </Text>
                  </View>
                </>
              )
            ) : null}

            {/* Client: browse verified caterers + estimate a quote. Planning lives on Overview
                (V1 remediation) — this tab stays focused on browsing caterers. */}
            {principal.role === 'client' && currentTabId === 'discover' ? (
              <View style={{ gap: tokens.spacing.lg }}>
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Pilot caterers</Text>
                  <Text style={styles.bodySecondary}>
                    Two synthetic fixtures stand in for real kitchens. Each shows what it declares
                    and how far its demo approval has got. Nothing here is a real verification,
                    rating or booking.
                  </Text>
                  {verifiedVendors.map((v) => {
                    const emblem = vendorEmblemFor(v.id) ?? vendorEmblemFor(v.displayName);
                    return (
                      <View key={v.id} style={styles.vendorRow}>
                        {emblem ? (
                          <Image
                            source={emblem.source}
                            accessibilityLabel={emblem.label}
                            style={styles.vendorEmblem}
                          />
                        ) : null}
                        <View style={styles.vendorIdentity}>
                          {/* Name first, then fit, then the one honest state. No rating, badge,
                              verified tick, booking count or availability anywhere on this card. */}
                          <Text style={styles.fixtureLabel}>Demo fixture</Text>
                          <Text style={styles.cardHeading}>{v.displayName}</Text>
                          <Text style={styles.bodySecondary}>{v.cuisines.join(', ')}</Text>
                          <View style={styles.vendorFacts}>
                            <Text style={styles.vendorFact}>
                              Serves {v.minGuests}–{v.maxGuests} guests
                            </Text>
                            <Text style={styles.vendorFact}>{v.leadTimeHours} h lead time</Text>
                          </View>
                          <View style={styles.demoBadge}>
                            <Icon
                              name="shield"
                              size={13}
                              strokeWidth={1.8}
                              color={tokens.colors.textSecondary}
                            />
                            <Text style={styles.demoBadgeText}>Simulated approval state</Text>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                  <Text style={styles.disclosureLine}>
                    Synthetic demo fixture · no real verification, rating, booking or fulfillment.
                  </Text>
                  <Text style={styles.bodySecondary}>
                    Planning starts on Overview: choose the caterer there, pick dishes, set guests
                    and venue, review the safety brief, then send the simulated request.
                  </Text>
                </View>

                <EstimateReceipt
                  guestCount={guestCount}
                  min={30}
                  max={250}
                  onGuestCountChange={setGuestCount}
                  lines={[
                    {
                      label: 'Menu subtotal',
                      amount: formatInrFromPaise(sampleQuote.menuSubtotalPaise)
                    },
                    {
                      label: 'Pickup and logistics',
                      amount: formatInrFromPaise(sampleQuote.logisticsPaise)
                    },
                    {
                      label: 'Serving team',
                      amount: formatInrFromPaise(sampleQuote.servingTeamPaise)
                    },
                    {
                      label: 'Plates and chafing equipment',
                      amount: formatInrFromPaise(sampleQuote.equipmentPaise)
                    },
                    {
                      label: 'Configurable tax estimate',
                      amount: formatInrFromPaise(sampleQuote.taxPaise)
                    }
                  ]}
                  totalLabel="Total estimate"
                  total={formatInrFromPaise(sampleQuote.clientTotalPaise)}
                  caveat={sampleQuote.isConfiguredRateNotice}
                />
              </View>
            ) : null}

            {/* Bookings / Orders / Jobs View (Scoped by Principal) */}
            {(currentTabId === 'bookings' ||
              currentTabId === 'incoming' ||
              currentTabId === 'jobs') && (
              <View style={{ gap: tokens.spacing.md }}>
                {builderOpen ? (
                  /* The planner opened from My Events' empty state renders here (V1 remediation);
                     Close/Back returns to the same tab with the draft kept. */
                  <PlanEventCard
                    draft={builderDraft}
                    vendors={verifiedVendors}
                    onDraft={patchBuilderDraft}
                    onSubmit={submitLocalEventRequest}
                    onClose={closeBuilder}
                    submitting={builderSubmitting}
                    error={builderError}
                    fieldErrors={builderFieldErrors}
                    validationNonce={builderValidationNonce}
                    onFieldErrorsChange={setBuilderFieldErrors}
                    scrollRef={scrollRef}
                  />
                ) : scopedBookings.length === 0 ? (
                  principal.role === 'client' ? (
                    /* Host empty state carries the same Plan an event action as Overview, so the
                       next step is obvious from either host surface (V1 remediation). */
                    <PlanEventActionCard
                      heading="No events yet"
                      body="Plan an event and this tab will show its request and timeline here. Least-privilege authorization still hides events not owned by you."
                      onOpen={openBuilder}
                    />
                  ) : (
                    <View style={styles.card}>
                      <Text style={styles.sectionTitle}>No Assigned Events</Text>
                      <Text style={styles.bodySecondary}>
                        Least-privilege authorization hides bookings not owned by or assigned to you.
                      </Text>
                    </View>
                  )
                ) : (
                  scopedBookings.map((b) => (
                    <View key={b.id} style={styles.card}>
                      {/* Every event card opens with the same ink stub: the one number, the place,
                          the state. It is what makes a job scannable from across a kitchen. */}
                      <View style={styles.inkStub}>
                        <View style={styles.inkStubInner}>
                          {/* Two aligned facts, each with its own meaning-bearing icon: the party,
                              then the place. Icons are decorative here — the words name both. */}
                          <View style={styles.inkStubFactRow}>
                            <Icon
                              name="calendar"
                              size={15}
                              strokeWidth={1.8}
                              color={tokens.colors.brandBright}
                            />
                            <Text style={styles.inkStubFigure} numberOfLines={2}>
                              {formatEventDate(b.eventDateIso)}
                            </Text>
                          </View>
                          <View style={styles.inkStubFactRow}>
                            <Icon
                              name="people"
                              size={17}
                              strokeWidth={1.8}
                              color={tokens.colors.brandBright}
                            />
                            <Text style={styles.inkStubFigure}>{b.guestCount} guests</Text>
                          </View>
                          <View style={styles.inkStubFactRow}>
                            <Icon
                              name="pin"
                              size={15}
                              strokeWidth={1.8}
                              color={tokens.colors.inkMuted}
                            />
                            <Text style={styles.inkStubVenue} numberOfLines={2}>
                              {(b.venueSummary.split(' (CaterCube pickup')[0] ?? '').trim()}
                            </Text>
                          </View>
                          <View style={styles.inkStubFactRow}>
                            <Icon
                              name="pot"
                              size={15}
                              strokeWidth={1.8}
                              color={tokens.colors.inkMuted}
                            />
                            <Text style={styles.inkStubVenue} numberOfLines={2}>
                              {(DEMO_VENDORS.find((v) => v.id === b.vendorId)?.displayName ?? 'Caterer not yet assigned')}
                            </Text>
                          </View>
                          {/* One progress readout per card: the caterer has no stage timeline, so
                              the status line is it; every other role reads the timeline below. */}
                          {principal.role === 'vendor' ? (
                            <View style={styles.inkStubStatusRow}>
                              <View style={[styles.inkStubDot, inkStubDotStyles(b.status)]} />
                              <Text style={styles.inkStubStatus}>{humanStatus(b.status)}</Text>
                            </View>
                          ) : (
                            <View style={styles.inkStubRail}>
                              <StageRail stageIndex={stageIndexForStatus(b.status)} tone="dark" />
                            </View>
                          )}
                        </View>
                      </View>

                      {b.venueSummary.includes('(CaterCube pickup') ? (
                        <Text style={styles.caption}>
                          CaterCube pickup — the exact client venue stays hidden from the caterer.
                        </Text>
                      ) : null}

                      {/* Simulated request timeline (S29 event-builder slice): stages follow the
                          core's own transition table; client-facing only. */}
                      {/* The progress tracker is existing state presented to every role that
                          works the event (host tracks, crew/supervisor see where the job is). */}
                      {principal.role !== 'vendor' ? <EventTimeline status={b.status} /> : null}

                      <View style={styles.safetyBlock}>
                        <View style={styles.safetyHead}>
                          <Icon name="bang" size={15} strokeWidth={2.2} color={tokens.colors.warn} />
                          <Text style={styles.cardHeading}>Allergy &amp; dietary safety brief</Text>
                        </View>
                        <View style={styles.factRow}>
                          <Text style={styles.factLabel}>Allergens on site</Text>
                          <Text style={styles.factValue}>
                            {b.safetyBrief.allergens.join(', ') || 'None recorded'}
                          </Text>
                        </View>
                        {/* User-reported entries ride the brief itself (V1 findings round 2), so
                            every reader sees them BEFORE any acknowledgement — clearly marked
                            as host text, never as recognized allergens or a safety guarantee. */}
                        {b.safetyBrief.customReportedAllergies?.length ? (
                          <View style={styles.factRow}>
                            <Text style={styles.factLabel}>Reported by guests (host's words)</Text>
                            <Text style={styles.factValue}>
                              {b.safetyBrief.customReportedAllergies.join(', ')}
                            </Text>
                          </View>
                        ) : null}
                        {b.safetyBrief.customReportedDietary?.length ? (
                          <View style={styles.factRow}>
                            <Text style={styles.factLabel}>Reported dietary needs (host's words)</Text>
                            <Text style={styles.factValue}>
                              {b.safetyBrief.customReportedDietary.join(', ')}
                            </Text>
                          </View>
                        ) : null}
                        {b.safetyBrief.customReportedAllergies?.length ||
                        b.safetyBrief.customReportedDietary?.length ? (
                          <Text style={styles.caption}>
                            Reported by the host in their own words — not verified, not an
                            allergen-free guarantee, and no automatic menu-safety check runs on
                            them; the caterer reviews each entry.
                          </Text>
                        ) : null}
                        {/* The host's pre-send acknowledgements ride the existing safety
                            conflict record, so the caterer sees (before their own brief
                            acknowledgement) exactly what caveat the host confirmed. */}
                        {b.safetyConflictAcknowledgement?.acknowledgedFlagIds.includes(
                          'USER_REPORTED_ALLERGY_UNVERIFIED:client'
                        ) ? (
                          <Text style={styles.caption}>
                            Host acknowledgement on file (before sending): user-reported
                            allergies are unverified and were not automatically matched against
                            the menu.
                          </Text>
                        ) : null}
                        {b.safetyConflictAcknowledgement?.acknowledgedFlagIds.includes(
                          'ALLERGEN_MENTIONED_IN_DISH_REQUEST:dish-request'
                        ) ? (
                          <Text style={styles.caption}>
                            Host acknowledgement on file (before sending): a dish special request
                            mentions an allergen — treated as a request, not a declaration.
                          </Text>
                        ) : null}
                        {b.safetyBrief.freeTextNotes ? (
                          <View style={styles.factRow}>
                            <Text style={styles.factLabel}>Host notes for service</Text>
                            <Text style={styles.factValue}>{b.safetyBrief.freeTextNotes}</Text>
                          </View>
                        ) : null}
                        <View style={styles.ackRow}>
                          <Text style={styles.ackLabel}>Caterer acknowledgement</Text>
                          <Text
                            style={[
                              styles.ackValue,
                              b.safetyBrief.vendorAcknowledgedAt
                                ? styles.ackValueDone
                                : styles.ackValuePending
                            ]}
                          >
                            {b.safetyBrief.vendorAcknowledgedAt ? 'Confirmed' : 'Pending'}
                          </Text>
                        </View>
                        <View style={styles.ackRow}>
                          <Text style={styles.ackLabel}>Field team read</Text>
                          <Text
                            style={[
                              styles.ackValue,
                              b.safetyBrief.fieldTeamReadConfirmedAt
                                ? styles.ackValueDone
                                : styles.ackValuePending
                            ]}
                          >
                            {b.safetyBrief.fieldTeamReadConfirmedAt ? 'Confirmed' : 'Pending'}
                          </Text>
                        </View>
                      </View>

                      {/* State-specific "what happens next / who acts next" (V1 audit friction):
                          after acceptance the host is told to record the simulated dispatch
                          before the crew can proceed; crew and supervisor each see whose move
                          it is — crew field/return tasks vs supervisor review/closeout. */}
                      {nextStepGuidance(b.status, principal.role) ? (
                        <Text style={styles.nextStepHint}>
                          {nextStepGuidance(b.status, principal.role)}
                        </Text>
                      ) : null}

                      {/* V2-A: the caterer's customized order — dishes + host choices resolved
                          from the least-privilege projection against the declared vendor catalog. */}
                      {principal.role === 'vendor' && b.status !== 'CANCELLED' && b.status !== 'VENDOR_REJECTED' ? (
                        (() => {
                          const catalog = DEMO_VENDORS.find((v) => v.id === b.vendorId);
                          if (!catalog) return null;
                          return (
                            <>
                              <OrderedMenuCard
                                orderedItemIds={b.selectedMenuItemIds}
                                {...(b.selectedCustomizations !== undefined
                                  ? { selectedCustomizations: b.selectedCustomizations }
                                  : {})}
                                vendor={catalog}
                              />
                              {b.selectedSpecialRequests ? (
                                <SpecialRequestsCard
                                  requests={b.selectedSpecialRequests}
                                  vendor={catalog}
                                  audience="vendor"
                                />
                              ) : null}
                            </>
                          );
                        })()
                      ) : null}

                      {/* The host sees their own pending dish requests on their booking card —
                          with the same "not agreed until confirmed" wording (V1 findings). */}
                      {principal.role === 'client' &&
                      b.status !== 'CANCELLED' &&
                      b.status !== 'VENDOR_REJECTED' &&
                      b.selectedSpecialRequests
                        ? (() => {
                            const catalog = DEMO_VENDORS.find((v) => v.id === b.vendorId);
                            if (!catalog) return null;
                            return (
                              <SpecialRequestsCard
                                requests={b.selectedSpecialRequests}
                                vendor={catalog}
                                audience="client"
                              />
                            );
                          })()
                        : null}

                      {/* Simulated CaterCube operations dispatch (S30 journey completion):
                          core authz stays ops-only and the switcher never offers internal-ops
                          identities, so the host triggers the honestly-labelled simulated dispatch
                          (real core transition, fixture ops-lead actor) to continue the journey. */}
                      {principal.role === 'client' && b.status === 'VENDOR_ACCEPTED' ? (
                        <OpsDispatchCard
                          booking={bookings.find((x) => x.id === b.id)!}
                          principals={DEMO_PRINCIPALS}
                          onDispatch={() =>
                            applyMutation(
                              b.id,
                              (rec) =>
                                simulateOpsDispatch(rec, DEMO_PRINCIPALS, new Date().toISOString()),
                              'Simulated dispatch recorded — the field team can now see this event.'
                            )
                          }
                        />
                      ) : null}

                      {/* Vendor Mobile Controls. The core refuses acceptance before the allergy
                          brief is acknowledged, so the accept control only appears once the
                          prerequisite is met — a button that always errored was a dead control
                          (V1 remediation). One clear next step at a time. */}
                      {principal.role === 'vendor' && b.status === 'REQUESTED' ? (
                        <View style={styles.actionStack}>
                          {!b.safetyBrief.vendorAcknowledgedAt ? (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Acknowledge Allergy Brief"
                              accessibilityHint="Required before the order can be accepted"
                              onPress={() =>
                                applyMutation(
                                  b.id,
                                  (rec) =>
                                    acknowledgeVendorAllergyBrief(
                                      rec,
                                      principal,
                                      new Date().toISOString(),
                                      'Vendor acknowledged allergen brief on mobile.'
                                    ),
                                  'Allergy brief acknowledged — you can now accept the order.'
                                )
                              }
                              style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
                            >
                              <Text style={styles.primaryBtnText}>
                                Acknowledge allergy brief
                              </Text>
                            </Pressable>
                          ) : (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Accept Catering Order"
                              accessibilityHint="Available now that the allergy brief is acknowledged"
                              onPress={() =>
                                applyMutation(
                                  b.id,
                                  (rec) =>
                                    transitionBookingStatus(
                                      rec,
                                      'VENDOR_ACCEPTED' satisfies BookingStatus,
                                      principal,
                                      new Date().toISOString(),
                                      'Accepted via vendor mobile flow.'
                                    ),
                                  'Order marked VENDOR_ACCEPTED.'
                                )
                              }
                              style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
                            >
                              <Text style={styles.primaryBtnText}>Accept Catering Order</Text>
                            </Pressable>
                          )}
                        </View>
                      ) : null}

                      {/* Field Crew / Supervisor Mobile Controls */}
                      {(principal.role === 'field_worker' || principal.role === 'supervisor') && (
                        <View style={styles.actionStack}>
                          {b.status === 'OPERATIONS_ASSIGNED' ? (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Record pickup and utensil load"
                              accessibilityHint="Marks the food and plates picked up; venue arrival is the next stage"
                              onPress={() =>
                                applyMutation(
                                  b.id,
                                  (rec) =>
                                    transitionBookingStatus(
                                      rec,
                                      'PICKUP_COMPLETED',
                                      principal,
                                      new Date().toISOString(),
                                      'Picked up sealed food & plates.'
                                    ),
                                  'Recorded PICKUP_COMPLETED.'
                                )
                              }
                              style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
                            >
                              <Text style={styles.primaryBtnText}>
                                Record Pickup &amp; Utensil Load
                              </Text>
                            </Pressable>
                          ) : null}

                          {b.status === 'PICKUP_COMPLETED' ? (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Record venue arrival"
                              accessibilityHint="Marks arrival at the venue; confirm the safety brief next"
                              onPress={() =>
                                applyMutation(
                                  b.id,
                                  (rec) =>
                                    transitionBookingStatus(
                                      rec,
                                      'ARRIVED_AT_VENUE',
                                      principal,
                                      new Date().toISOString(),
                                      'Arrived at event venue.'
                                    ),
                                  'Recorded ARRIVED_AT_VENUE.'
                                )
                              }
                              style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
                            >
                              <Text style={styles.primaryBtnText}>Record Venue Arrival</Text>
                            </Pressable>
                          ) : null}

                          {(b.status === 'OPERATIONS_ASSIGNED' ||
                            b.status === 'PICKUP_COMPLETED' ||
                            b.status === 'ARRIVED_AT_VENUE') &&
                          !b.safetyBrief.fieldTeamReadConfirmedAt ? (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Confirm safety brief read"
                              accessibilityHint="Confirms the allergen separation brief was read before serving"
                              onPress={() =>
                                applyMutation(
                                  b.id,
                                  (rec) =>
                                    confirmFieldSafetyBriefRead(
                                      rec,
                                      principal,
                                      new Date().toISOString(),
                                      'Crew confirmed allergen separation brief on mobile.'
                                    ),
                                  'Field safety brief read-confirmed.'
                                )
                              }
                              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.secondaryBtnPressed]}
                            >
                              <Text style={styles.secondaryBtnText}>
                                Confirm Safety Brief Read
                              </Text>
                            </Pressable>
                          ) : null}

                          {b.status === 'ARRIVED_AT_VENUE' ? (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Start guest serving"
                              accessibilityHint="Begins serving after the safety check; the equipment return comes next"
                              onPress={() =>
                                applyMutation(
                                  b.id,
                                  (rec) =>
                                    transitionBookingStatus(
                                      rec,
                                      'SERVING_STARTED',
                                      principal,
                                      new Date().toISOString(),
                                      'Serving started after safety check.'
                                    ),
                                  'Recorded SERVING_STARTED.'
                                )
                              }
                              style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
                            >
                              <Text style={styles.primaryBtnText}>Start Guest Serving</Text>
                            </Pressable>
                          ) : null}

                          {b.status === 'SERVING_STARTED' &&
                          (principal.role === 'field_worker' || principal.role === 'supervisor') ? (
                            <EquipmentReturnCard
                              booking={bookings.find((x) => x.id === b.id)!}
                              onLog={(input) =>
                                applyMutation(
                                  b.id,
                                  (rec) =>
                                    logEquipmentReturn(rec, principal, new Date().toISOString(), input),
                                  'Equipment return recorded (demo). Discrepancies go to the supervisor review.'
                                )
                              }
                            />
                          ) : null}

                          {/* Supervisor discrepancy review (S30 round 8): shown only when counts do
                              not balance; the sign-off uses the existing supervisor rule. */}
                          {b.status === 'EQUIPMENT_RETURNED' && principal.role === 'supervisor' ? (
                            <EquipmentDiscrepancyReviewCard
                              booking={bookings.find((x) => x.id === b.id)!}
                              onSignOff={() =>
                                applyMutation(
                                  b.id,
                                  (rec) => {
                                    const reconciliation = equipmentReconciliationModel(rec);
                                    const reviewNote = reconciliation.hasDiscrepancy
                                      ? `Supervisor reviewed the equipment discrepancy (${reconciliation.missingTotal} missing, ${reconciliation.damagedTotal} damaged) and signed off the closeout (demo).`
                                      : 'Supervisor signed off event closeout.';
                                    return transitionBookingStatus(
                                      rec,
                                      'CLOSED',
                                      principal,
                                      new Date().toISOString(),
                                      reviewNote
                                    );
                                  },
                                  'Closeout signed off — the discrepancy review is recorded.'
                                )
                              }
                            />
                          ) : null}

                          {b.status === 'EQUIPMENT_RETURNED' &&
                          principal.role === 'supervisor' &&
                          !equipmentReconciliationModel(bookings.find((x) => x.id === b.id)!).hasDiscrepancy ? (
                            <Pressable
                              accessibilityRole="button"
                              onPress={() =>
                                applyMutation(
                                  b.id,
                                  (rec) =>
                                    transitionBookingStatus(
                                      rec,
                                      'CLOSED',
                                      principal,
                                      new Date().toISOString(),
                                      'Supervisor signed off event closeout.'
                                    ),
                                  'Supervisor closed event (CLOSED).'
                                )
                              }
                              style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
                            >
                              <Text style={styles.primaryBtnText}>Supervisor Closeout Sign-Off</Text>
                            </Pressable>
                          ) : null}

                        </View>
                      )}
                    </View>
                  ))
                )}
              </View>
            )}

            {/* My Kitchen (V1 remediation): the tab promised "menu items, allergen declarations,
                and verification status" but only ever showed the privacy box — show the actual
                declared catalog for the attached caterer (fixture data, nothing invented). */}
            {principal.role === 'vendor' && currentTabId === 'catalog' ? (
              <View style={styles.card}>
                <Text style={styles.screenTitle}>My kitchen</Text>
                {vendorCatalog ? (
                  <>
                    <View style={styles.profileHeader}>
                      {(() => {
                        const emblem =
                          vendorEmblemFor(vendorCatalog.id) ??
                          vendorEmblemFor(vendorCatalog.displayName);
                        return emblem ? (
                          <Image
                            source={emblem.source}
                            accessibilityLabel={emblem.label}
                            style={styles.profileEmblem}
                          />
                        ) : null;
                      })()}
                      <View style={styles.vendorIdentity}>
                        <Text style={styles.profileTitle}>{vendorCatalog.displayName}</Text>
                        <Text style={styles.bodySecondary}>{vendorCatalog.city}</Text>
                      </View>
                    </View>

                    <Text style={styles.bodyPrimary}>
                      {vendorCatalog.cuisines.join(', ')}. {vendorCatalog.minGuests}–
                      {vendorCatalog.maxGuests} guests, {vendorCatalog.leadTimeHours} hours lead
                      time.
                    </Text>

                    {/* Truthful approval state: the fixture's own words, never a bare badge. */}
                    <View style={styles.demoApprovalBlock}>
                      <View style={styles.safetyHead}>
                        <Icon name="dot" size={10} color={tokens.colors.textSecondary} />
                        <Text style={styles.cardHeading}>Demo approval (synthetic)</Text>
                      </View>
                      <Text style={styles.bodySecondary}>
                        {vendorCatalog.verificationEvidenceNote}
                      </Text>
                      <Text style={styles.caption}>
                        This is placeholder evidence in the pilot sandbox. It is not a real kitchen
                        inspection, a license, or a claim about food safety.
                      </Text>
                    </View>

                    <View style={styles.sectionDivider} />
                    <Text style={styles.sectionTitle}>Declared menu and allergens</Text>
                    {vendorCatalog.menuItems.map((item, index) => (
                      <View
                        key={item.id}
                        style={[styles.menuItem, index === 0 && styles.menuItemFirst]}
                      >
                        <View style={styles.rowBetween}>
                          <Text style={styles.menuItemName}>{item.name}</Text>
                          <Text style={styles.menuItemPrice}>
                            {formatInrFromPaise(item.perGuestPaise)}
                          </Text>
                        </View>
                        <Text style={styles.bodySecondary}>
                          {item.dietaryType === 'non_veg'
                            ? 'Non-vegetarian'
                            : item.dietaryType === 'jain_adaptable'
                              ? 'Vegetarian, Jain-adaptable'
                              : 'Vegetarian'}
                          {item.declaredAllergens.length > 0
                            ? `. Contains ${item.declaredAllergens.join(', ')}`
                            : '. No declared allergens'}
                        </Text>
                        {item.customizationOptions.length > 0 ? (
                          <Text style={styles.caption}>
                            Options: {item.customizationOptions.join(', ')}
                          </Text>
                        ) : null}
                      </View>
                    ))}

                    <View style={styles.limitsBlock}>
                      <Text style={styles.limitsTitle}>What this screen cannot do</Text>
                      <Text style={styles.limitsText}>
                        Payouts, live menu editing and document upload are not enabled in this
                        pilot. Declared allergens are fixture data; the caterer still confirms
                        every brief in Requests before an order can be accepted.
                      </Text>
                    </View>
                  </>
                ) : (
                  <Text style={styles.bodySecondary}>
                    No caterer catalog is attached to this persona in the pilot fixtures.
                  </Text>
                )}
              </View>
            ) : null}

            {/* Equipment tab (V1 remediation): the owner looked here to record returns and found
                only the privacy box. Show each assigned event's equipment state, say exactly
                WHERE the return is recorded, and jump straight to that surface. */}
            {(principal.role === 'field_worker' || principal.role === 'supervisor') &&
            currentTabId === 'equipment' ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  {destinations.find((d) => d.id === 'equipment')?.label}
                </Text>
                <Text style={styles.bodyPrimary}>
                  {destinations.find((d) => d.id === 'equipment')?.description}
                </Text>
                {scopedBookings.length === 0 ? (
                  <Text style={styles.bodySecondary}>
                    No events are assigned to you, so there is no equipment to reconcile.
                  </Text>
                ) : (
                  scopedBookings.map((b) => {
                    const raw = bookings.find((x) => x.id === b.id);
                    if (!raw) return null;
                    const sentLine = `Dispatched: ${raw.equipment.chafingDishesSent} chafing dishes, ${raw.equipment.platesSent} plates and ${raw.equipment.servingUtensilsSent} serving utensil sets.`;
                    return (
                      <View key={b.id} style={styles.nestedCard}>
                        <Text style={styles.cardHeading}>{b.guestCount} guests</Text>
                        <Text style={styles.bodySecondary}>
                          {(b.venueSummary.split(',')[0] ?? '').split(' (')[0] ?? ''}
                        </Text>
                        <Text style={styles.bodySecondary}>{sentLine}</Text>
                        {raw.status === 'SERVING_STARTED' ? (
                          <>
                            <Text style={styles.bodySecondary}>
                              Record the return on this event in Assigned Jobs — the Record
                              equipment return form is open there while serving is in progress.
                            </Text>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Open Assigned Jobs to record the equipment return"
                              onPress={() => selectTab('jobs')}
                              style={({ pressed }) => [
                                styles.secondaryBtn,
                                pressed && { backgroundColor: tokens.colors.subtle }
                              ]}
                            >
                              <Text style={styles.secondaryBtnText}>Open Assigned Jobs</Text>
                            </Pressable>
                          </>
                        ) : raw.status === 'EQUIPMENT_RETURNED' ? (
                          <Text style={styles.bodySecondary}>
                            {equipmentReconciliationModel(raw).hasDiscrepancy
                              ? `Return recorded: ${equipmentReconciliationModel(raw).missingTotal} missing and ${equipmentReconciliationModel(raw).damagedTotal} damaged. The supervisor reviews it in Assigned Jobs.`
                              : 'Return recorded: all items accounted for.'}
                          </Text>
                        ) : raw.status === 'CLOSED' ? (
                          <Text style={styles.bodySecondary}>
                            Return recorded and signed off — this event is complete.
                          </Text>
                        ) : (
                          <Text style={styles.bodySecondary}>
                            The equipment return is recorded from Assigned Jobs once serving has
                            started.
                          </Text>
                        )}
                      </View>
                    );
                  })
                )}
                <View style={styles.limitsBlock}>
                  <Text style={styles.limitsTitle}>Pilot limits and privacy</Text>
                  <Text style={styles.limitsText}>
                    Masked calling, SMS or WhatsApp OTP and live payment capture stay disabled
                    until India provider contracts (D-007) and commercial terms (D-006) are
                    approved.
                  </Text>
                  <Text style={styles.limitsText}>
                    Stage checklists and equipment counts work in this build. Call recording, event
                    video and continuous client-visible GPS remain off (R-003).
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Remaining secondary tabs (Support / Payouts / Incident & SOP): honest status only. */}
            {(currentTabId === 'support' ||
              currentTabId === 'settlement' ||
              currentTabId === 'escalation') && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  {destinations.find((d) => d.id === currentTabId)?.label}
                </Text>
                <Text style={styles.bodyPrimary}>
                  {destinations.find((d) => d.id === currentTabId)?.description}
                </Text>
                <View style={styles.limitsBlock}>
                  <Text style={styles.limitsTitle}>Pilot limits and privacy</Text>
                  <Text style={styles.limitsText}>
                    Masked calling, SMS or WhatsApp OTP and live payment capture stay disabled
                    until India provider contracts (D-007) and commercial terms (D-006) are
                    approved.
                  </Text>
                  <Text style={styles.limitsText}>
                    Stage checklists and equipment counts work in this build. Call recording, event
                    video and continuous client-visible GPS remain off (R-003).
                  </Text>
                </View>
              </View>
            )}
          </>
        )}
        {/* One closing band of the kitchen motif on every tab: decoration that gives the foot of
            the page a rhythm without sitting behind any words. Hidden from assistive tech. */}
        <ScatterBand />
      </ScrollView>

      {/* Bottom Role-Separated Navigation Bar. Role-scoped sets stay within the 3–5 destination
    contract; the host's set carries the event Overview tab first (S29 polish). */}
      {principal ? (
        <View accessibilityRole="tablist" style={styles.tabBar}>
          {destinations.map((tab) => {
            const active = tab.id === currentTabId;
            return (
              <Pressable
                key={tab.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                aria-selected={active}
                accessibilityLabel={tab.label}
                onPress={() => selectTab(tab.id)}
                style={({ pressed }) => [
                  styles.tabItem,
                  pressed && !active && styles.tabItemPressed
                ]}
              >
                <View style={[styles.tabMarker, !active && styles.tabMarkerIdle]} />
                <Icon
                  name={tabIcon(tab.id)}
                  size={22}
                  strokeWidth={active ? 2.2 : 1.7}
                  color={active ? tokens.colors.brand : tokens.colors.textSecondary}
                />
                <Text style={[styles.tabLabel, active ? styles.tabLabelActive : null]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: tokens.colors.canvas
  },
  fontGate: {
    flex: 1,
    backgroundColor: tokens.colors.canvas
  },
  header: {
    // Near-black chrome per the approved cube-logo identity — neutral ink, not a second hue.
    backgroundColor: tokens.colors.chrome,
    paddingHorizontal: tokens.spacing.md,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  headerWithInset: {
    // Android draws the status bar over this bar (RN SafeAreaView has no top inset there);
    // pad by its height so the brand row and the switch control never clip at the screen edge.
    paddingTop: (RNStatusBar.currentHeight ?? 0) + 12
  },
  headerBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1
  },
  brandIcon: {
    width: 32,
    height: 32,
    borderRadius: 7
  },
  headerText: {
    flex: 1,
    minWidth: 0,
    gap: 1
  },
  headerRole: {
    // The role is the app-bar title: the fastest possible answer to "whose screen is this?".
    ...tokens.type.bodyStrong,
    color: tokens.colors.textOnBrand,
    fontSize: 16,
    lineHeight: 21
  },
  headerPersona: {
    ...tokens.type.caption,
    fontSize: 13,
    lineHeight: 17,
    color: 'rgba(255, 255, 255, 0.72)'
  },
  switchBtn: {
    // 44 dp minimum touch target on the chrome surface; a quiet outline, not a second CTA.
    minHeight: tokens.touchTargetMin,
    minWidth: tokens.touchTargetMin,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  // Status dot tints on an ink stub: meaningful tint plus the words beside it (never colour-only).
  inkStubDotSafe: {
    backgroundColor: tokens.colors.brandBright
  },
  inkStubDotDanger: {
    backgroundColor: '#ffb4a8'
  },
  switchBtnPressed: {
    // White at low opacity: perceivable on the near-black header without a layout shift.
    backgroundColor: 'rgba(255, 255, 255, 0.16)'
  },
  switchBtnText: {
    color: tokens.colors.textOnBrand,
    fontSize: 14,
    fontWeight: '600'
  },
  scrollArea: {
    // flex:1 keeps the scroll area inside the screen on device; minHeight:0 lets it shrink below
    // its content in the browser build too, so the react-native-web ScrollView actually scrolls.
    flex: 1,
    minHeight: 0
  },
  scrollContent: {
    padding: tokens.spacing.md,
    paddingBottom: tokens.spacing.lg,
    gap: tokens.spacing.lg
  },
  subtleBar: {
    // Role orientation bar: neutral sunken fill — orientation chrome, not event data,
    // and not a decorative green wash.
    backgroundColor: tokens.colors.subtle,
    padding: 10,
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    borderColor: tokens.colors.border
  },
  subtleBarText: {
    color: tokens.colors.textPrimary,
    fontSize: 13,
    fontWeight: '600'
  },
  card: {
    // A sheet groups one job. Hairline edge, generous inner space — not a card per fact.
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.colors.border,
    padding: 20,
    gap: 10
  },
  nestedCard: {
    // A section inside a job card: separated by a hairline and space, not by another box.
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.border,
    paddingTop: 14,
    marginTop: 12,
    gap: 6
  },
  screenTitle: {
    ...tokens.type.title,
    color: tokens.colors.textPrimary
  },
  sectionTitle: {
    // Serif section headings — the hospitality voice; data and controls stay Plex.
    ...tokens.type.section,
    color: tokens.colors.textPrimary
  },
  cardHeading: {
    ...tokens.type.bodyStrong,
    flexShrink: 1,
    color: tokens.colors.textPrimary
  },
  bodyPrimary: {
    ...tokens.type.body,
    color: tokens.colors.textPrimary
  },
  bodySecondary: {
    ...tokens.type.body,
    color: tokens.colors.textSecondary
  },
  caption: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary,
    marginTop: 4
  },
  /* ---- Quote: labelled rows that end in one total, not a sentence of numbers ---- */
  quoteTable: {
    marginTop: tokens.spacing.md,
    gap: 8
  },
  quoteRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12
  },
  quoteRowLabel: {
    ...tokens.type.body,
    color: tokens.colors.textSecondary,
    flexShrink: 1
  },
  quoteRowValue: {
    ...tokens.type.numeric,
    color: tokens.colors.textPrimary
  },
  quoteTotalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: tokens.spacing.sm,
    paddingTop: tokens.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.borderStrong
  },
  quoteTotalLabel: {
    ...tokens.type.bodyStrong,
    color: tokens.colors.textPrimary
  },
  quoteTotalValue: {
    ...tokens.type.numericLarge,
    color: tokens.colors.textPrimary
  },
  /* ---- Honest demo-approval marker (never a verification badge) ---- */
  demoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
    alignSelf: 'flex-start'
  },
  fixtureLabel: {
    ...tokens.type.labelSmall,
    color: tokens.colors.textSecondary
  },
  vendorFacts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10
  },
  vendorFact: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary
  },
  disclosureLine: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary
  },
  demoBadgeText: {
    ...tokens.type.label,
    fontSize: 12,
    color: tokens.colors.textSecondary
  },
  demoApprovalBlock: {
    backgroundColor: tokens.colors.canvas,
    borderRadius: tokens.radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.colors.border,
    padding: 14,
    gap: 6,
    marginTop: tokens.spacing.sm
  },
  /* ---- Safety: the strongest surface inside a job card ---- */
  inkStub: {
    // Ink block inside a light card: the same alternating-surface rhythm as the Overview hero.
    backgroundColor: tokens.colors.ink,
    borderRadius: tokens.radius.lg,
    marginBottom: tokens.spacing.sm,
    overflow: 'hidden'
  },
  inkStubInner: {
    paddingHorizontal: tokens.spacing.md,
    paddingTop: tokens.spacing.md,
    paddingBottom: tokens.spacing.sm,
    gap: 6
  },
  inkStubFactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  inkStubRail: {
    marginTop: tokens.spacing.sm,
    paddingTop: tokens.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.inkBorder
  },
  inkStubFigure: {
    ...tokens.type.numericLarge,
    color: tokens.colors.inkText,
    // The date is the longest fact in this row; without a shrink it takes its intrinsic width and
    // spills past the ink card at 320 dp. The figure wraps instead (design unchanged).
    flexShrink: 1
  },
  inkStubVenue: {
    ...tokens.type.caption,
    color: tokens.colors.inkText,
    flex: 1,
    flexShrink: 1
  },
  inkStubStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2
  },
  inkStubDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: tokens.colors.inkMuted,
    flexShrink: 0
  },
  inkStubStatus: {
    ...tokens.type.label,
    flexShrink: 1,
    color: tokens.colors.inkText
  },
  safetyBlock: {
    backgroundColor: tokens.colors.canvas,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    borderColor: tokens.colors.borderStrong,
    padding: 14,
    gap: 8,
    marginTop: tokens.spacing.sm
  },
  safetyHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8
  },
  factRow: {
    gap: 1
  },
  factLabel: {
    ...tokens.type.label,
    color: tokens.colors.textSecondary
  },
  factValue: {
    ...tokens.type.body,
    color: tokens.colors.textPrimary
  },
  ackRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 4,
    marginTop: 2
  },
  ackLabel: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary,
    flexShrink: 1,
    minWidth: 0
  },
  ackValue: {
    ...tokens.type.label,
    fontSize: 13,
    flexShrink: 0
  },
  ackValueDone: {
    color: tokens.colors.safe
  },
  ackValuePending: {
    color: tokens.colors.warn
  },
  statusLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: tokens.colors.textSecondary
  },
  statusText: {
    ...tokens.type.label,
    fontSize: 13,
    flexShrink: 1,
    color: tokens.colors.textSecondary
  },
  /* ---- Pilot limits: honest footnote, not a destination ---- */
  limitsBlock: {
    backgroundColor: tokens.colors.subtle,
    borderRadius: tokens.radius.md,
    padding: 16,
    gap: 6
  },
  limitsTitle: {
    ...tokens.type.bodyStrong,
    fontSize: 15,
    color: tokens.colors.textPrimary
  },
  limitsText: {
    ...tokens.type.caption,
    fontSize: 13,
    lineHeight: 19,
    color: tokens.colors.textSecondary
  },
  sectionDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: tokens.colors.border,
    marginTop: tokens.spacing.md
  },
  profileTitle: {
    ...tokens.type.section,
    color: tokens.colors.textPrimary
  },
  menuItem: {
    paddingTop: tokens.spacing.sm + 4,
    paddingBottom: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.border,
    gap: 2
  },
  menuItemFirst: {
    borderTopWidth: 0
  },
  menuItemName: {
    ...tokens.type.bodyStrong,
    flexShrink: 1,
    color: tokens.colors.textPrimary
  },
  menuItemPrice: {
    ...tokens.type.numeric,
    color: tokens.colors.textPrimary
  },
  /* ---- Secondary demo-persona switcher (compact, grouped, scan-friendly) ---- */
  identityGroup: {
    marginTop: tokens.spacing.md,
    gap: 4
  },
  identityGroupLabel: {
    // The role name, in sentence case — a heading, not an uppercase eyebrow.
    ...tokens.type.section,
    color: tokens.colors.textPrimary
  },
  identityGroupTask: {
    // What the persona does, in one line — orientation before the names.
    ...tokens.type.caption,
    color: tokens.colors.textSecondary,
    marginBottom: 6
  },
  identityGroupList: {
    borderWidth: 1,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.md,
    overflow: 'hidden',
    backgroundColor: tokens.colors.surface
  },
  identityRow: {
    // Comfortably above the 44px minimum while staying compact enough to scan several rows.
    minHeight: tokens.touchTargetMin + 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.border
  },
  identityRowFirst: {
    // The group container already draws the outer border above the first row.
    borderTopWidth: 0
  },
  identityRowPressed: {
    backgroundColor: tokens.colors.subtle
  },
  identityTextCol: {
    flex: 1,
    gap: 1
  },
  identityName: {
    ...tokens.type.bodyStrong,
    color: tokens.colors.textPrimary
  },
  identityMeta: {
    ...tokens.type.caption,
    fontSize: 13,
    color: tokens.colors.textSecondary
  },

  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8
  },
  guestStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 6
  },
  actionStack: {
    marginTop: tokens.spacing.md,
    gap: 10
  },
  primaryBtn: {
    minHeight: tokens.primaryControlHeight,
    backgroundColor: tokens.colors.brand,
    borderRadius: tokens.radius.md,
    paddingHorizontal: 18,
    justifyContent: 'center',
    alignItems: 'center'
  },
  primaryBtnText: {
    ...tokens.type.control,
    color: tokens.colors.textOnBrand
  },
  primaryBtnPressed: {
    backgroundColor: tokens.colors.brandPressed,
    transform: [{ scale: 0.98 }]
  },
  secondaryBtnPressed: {
    backgroundColor: tokens.colors.pressOverlay,
    transform: [{ scale: 0.98 }]
  },
  secondaryBtn: {
    minHeight: tokens.touchTargetMin + 4,
    backgroundColor: tokens.colors.surface,
    borderWidth: 1,
    borderColor: tokens.colors.borderStrong,
    borderRadius: tokens.radius.md,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center'
  },
  secondaryBtnText: {
    ...tokens.type.control,
    fontSize: 15,
    color: tokens.colors.textPrimary
  },
  pillDark: {
    // Status pill (neutral): the status words carry the meaning; colour is reserved for
    // genuinely safe/dangerous states via pillSafe/pillDanger below.
    backgroundColor: tokens.colors.subtle,
    borderColor: tokens.colors.border,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: tokens.radius.pill
  },
  pillDarkText: {
    ...tokens.type.label,
    fontSize: 12,
    color: tokens.colors.textPrimary
  },
  pillDanger: {
    backgroundColor: tokens.colors.dangerBg,
    borderColor: tokens.colors.danger,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: tokens.radius.pill
  },
  pillDangerText: {
    ...tokens.type.label,
    fontSize: 12,
    color: tokens.colors.danger
  },
  pillSafe: {
    // Real status/verification only — check glyph + text, never colour alone.
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.colors.safeBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: tokens.radius.pill
  },
  vendorRow: {
    // Vendor presentation: emblem + identity — imagery where it earns its space.
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    backgroundColor: tokens.colors.canvas,
    borderRadius: tokens.radius.md,
    padding: 14,
    marginTop: tokens.spacing.sm
  },
  vendorEmblem: {
    width: 56,
    height: 56,
    borderRadius: tokens.radius.sm
  },
  vendorIdentity: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.xs
  },
  profileEmblem: {
    width: 64,
    height: 64,
    borderRadius: tokens.radius.md,
    borderColor: tokens.colors.border,
    borderWidth: 1
  },
  pillSafeText: {
    ...tokens.type.label,
    fontSize: 12,
    color: tokens.colors.safe
  },
  nextStepHint: {
    // "What happens next / who acts next": a quiet sunken block — structure, not decoration.
    backgroundColor: tokens.colors.subtle,
    borderRadius: tokens.radius.md,
    color: tokens.colors.textPrimary,
    fontSize: 14,
    lineHeight: 21,
    padding: 12
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.border,
    backgroundColor: tokens.colors.surface,
    // Horizontal + extra bottom padding keep every tab fully inside the screen edge on devices
    // whose gesture/navigation bar overlaps the safe area — the S29 "clipped control" fix.
    paddingHorizontal: tokens.spacing.sm,
    paddingTop: 4,
    paddingBottom: 14,
    gap: 4
  },
  tabItem: {
    flex: 1,
    minHeight: tokens.touchTargetMin + 10,
    paddingTop: 6,
    gap: 4,
    borderRadius: tokens.radius.sm,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingHorizontal: 4
  },
  tabItemPressed: {
    backgroundColor: tokens.colors.pressOverlay
  },
  tabMarker: {
    // 2 dp brand rule over the active destination: a marker, not a filled block of colour.
    // Laid out in flow (never absolutely positioned) so the guard against app-owned overlays
    // stays true, and the idle slot keeps the row from shifting when the active tab changes.
    width: 28,
    height: 2,
    borderRadius: 1,
    marginBottom: 6,
    backgroundColor: tokens.colors.brand
  },
  tabMarkerIdle: {
    backgroundColor: 'transparent'
  },
  tabLabel: {
    ...tokens.type.label,
    fontSize: 12,
    lineHeight: 16,
    color: tokens.colors.textSecondary
  },
  tabLabelActive: {
    color: tokens.colors.brand,
    fontWeight: '700'
  }
});

/** Destination → glyph from the one icon family; the label always carries the words. */
function tabIcon(id: string): IconName {
  switch (id) {
    case 'overview':
      return 'calendar';
    case 'discover':
      return 'store';
    case 'incoming':
    case 'jobs':
      return 'list';
    case 'catalog':
      return 'pot';
    case 'equipment':
      return 'box';
    case 'escalation':
      return 'bang';
    default:
      return 'doc';
  }
}

/** Which of Plan / Safety / Send / Track the request has reached, from the core's own timeline. */
function stageIndexForStatus(status: BookingStatus): number {
  /* Plan → Safety → Send → Track. A request that exists in the record has already been planned
     and safety-reviewed, so the rail sits on Send while it awaits the caterer and on Track once
     the caterer has answered (accepted, crew assigned, serving, closed, declined or cancelled).
     The stage names come from the domain, never from a screenshot. */
  if (status === 'REQUESTED' || status === 'VENDOR_REJECTED' || status === 'CANCELLED') return 2;
  return 3;
}

/** Status dot colour: only a real status earns a status hue; words always carry it. */
function inkStubDotStyles(status: string): object {
  const tone = statusToneFor(status);
  if (tone === 'danger') return styles.inkStubDotDanger;
  if (tone === 'safe') return styles.inkStubDotSafe;
  return { backgroundColor: tokens.colors.inkMuted };
}

function statusDotStyles(status: string): object {
  const tone = statusToneFor(status);
  if (tone === 'danger') return { backgroundColor: tokens.colors.danger };
  if (tone === 'safe') return { backgroundColor: tokens.colors.safe };
  return { backgroundColor: tokens.colors.textSecondary };
}

/** Status text tone — the same vocabulary as the dot, never instead of the words. */
function statusTextStyles(status: string): object {
  const tone = statusToneFor(status);
  if (tone === 'danger') return { color: tokens.colors.danger };
  if (tone === 'safe') return { color: tokens.colors.safe };
  return { color: tokens.colors.textSecondary };
}

/**
 * Status pill tone: colour only where the status IS the meaning — accepted/completed/
 * confirmed/progress stages earn the safe chip, rejected/cancelled the danger chip, and
 * everything else (awaiting, in review) stays neutral. The words are always present.
 */
function statusPillStyles(status: string): { box: object; text: object } {
  const tone = statusToneFor(status);
  if (tone === 'danger') return { box: styles.pillDanger, text: styles.pillDangerText };
  if (tone === 'safe') return { box: styles.pillSafe, text: styles.pillSafeText };
  return { box: styles.pillDark, text: styles.pillDarkText };
}
