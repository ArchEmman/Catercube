import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { tokens } from './tokens.ts';
import {
  OTP_LENGTH,
  formatIndianMobile,
  providerErrorCopy,
  signInView,
  storageFailureCopy,
  type ProviderErrorCode,
  type SignInState
} from './signin-flow.ts';
import { AUTH_UNAVAILABLE_COPY } from './sandbox-gate.ts';
import {
  bookingsCopy,
  whoAmICopy,
  type BookingsResult,
  type BookingActionPayload,
  type WhoAmIResult
} from './api-client.ts';
import {
  actionButtonState,
  candidateBookingAction,
  type OutcomeTone
} from './booking-action-flow.ts';

/**
 * Sign-in surfaces for the native app.
 *
 * Presentational only: every fact arrives as a prop and every action is a callback. The reducer in
 * `signin-flow.ts` owns the state machine, so these components can be reviewed for layout and
 * accessibility without needing to trace behaviour.
 *
 * Accessibility notes that are deliberate, not incidental:
 *   - inputs use `accessibilityLabel` and `accessibilityHint`, not placeholder-only labelling;
 *   - errors are `accessibilityRole="alert"` so they are announced when they appear;
 *   - busy state is announced via `accessibilityState={{ busy, disabled }}` *and* rendered as text,
 *     because a spinner alone is invisible to a screen reader and to a user who cannot see motion;
 *   - every control meets the 44x44 minimum (`tokens.touchTargetMin`).
 */

export function PhoneEntry({
  state,
  onPhoneChange,
  onSend
}: {
  state: SignInState;
  onPhoneChange: (value: string) => void;
  onSend: () => void;
}) {
  const view = signInView(state);
  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        Sign in with your mobile number
      </Text>
      <Text style={styles.bodySecondary}>
        We send a one-time code by SMS. There is no password to remember.
      </Text>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Mobile number</Text>
        <View style={styles.phoneRow}>
          {/* Country prefix is text, not an input: the pilot is India-only, so a picker would be
              a control that looks interactive and cannot do anything. */}
          <Text style={styles.prefix} accessibilityElementsHidden importantForAccessibility="no">
            +91
          </Text>
          <TextInput
            value={state.phoneInput}
            onChangeText={onPhoneChange}
            style={styles.input}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            autoCorrect={false}
            maxLength={15}
            editable={!state.busy}
            accessibilityLabel="Mobile number, 10 digits"
            accessibilityHint="Enter the 10-digit Indian mobile number that should receive the code"
            returnKeyType="send"
            onSubmitEditing={onSend}
          />
        </View>
        <Text style={styles.hint}>10 digits, starting with 6, 7, 8 or 9.</Text>
      </View>

      {state.error ? <InlineError code={state.error} /> : null}
      {state.storageFailure ? <InlineError text={storageFailureCopy(state.storageFailure)} /> : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={view.sendLabel}
        accessibilityHint="Sends a one-time code to the number entered above"
        accessibilityState={{ disabled: !view.canSend, busy: state.busy }}
        disabled={!view.canSend}
        onPress={onSend}
        style={({ pressed }) => [
          styles.primaryBtn,
          !view.canSend && styles.primaryBtnDisabled,
          pressed && view.canSend && styles.primaryBtnPressed
        ]}
      >
        {state.busy ? (
          <View style={styles.busyRow}>
            <ActivityIndicator color={tokens.colors.textOnBrand} />
            <Text style={styles.primaryBtnText}>Sending code…</Text>
          </View>
        ) : (
          <Text style={view.canSend ? styles.primaryBtnText : styles.primaryBtnTextDisabled}>
            {view.sendLabel}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

export function CodeEntry({
  state,
  onCodeChange,
  onVerify,
  onResend,
  onEditPhone
}: {
  state: SignInState;
  onCodeChange: (value: string) => void;
  onVerify: () => void;
  onResend: () => void;
  onEditPhone: () => void;
}) {
  const view = signInView(state);
  const pending = state.pendingPhone ?? '';
  const resendCount = state.sendsForPendingPhone;

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        Enter the 6-digit code
      </Text>
      <Text style={styles.bodySecondary}>
        Sent to {formatIndianMobile(pending)}. It expires shortly, so enter it as soon as it arrives.
      </Text>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Code</Text>
        <TextInput
          value={state.codeInput}
          onChangeText={onCodeChange}
          style={[styles.input, styles.codeInput]}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          maxLength={OTP_LENGTH}
          editable={!state.busy}
          accessibilityLabel="6-digit code from the SMS"
          accessibilityHint="Enter the code that was sent to your mobile number"
          returnKeyType="done"
          onSubmitEditing={onVerify}
          // Android's SMS retriever can fill this automatically; both attributes are inert on iOS.
        />
        <Text style={styles.hint} accessibilityLiveRegion="polite">
          {state.codeInput.length} of {OTP_LENGTH} digits
        </Text>
      </View>

      {state.error ? <InlineError code={state.error} /> : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Verify and sign in"
        accessibilityState={{ disabled: !view.canVerify, busy: state.busy }}
        disabled={!view.canVerify}
        onPress={onVerify}
        style={({ pressed }) => [
          styles.primaryBtn,
          !view.canVerify && styles.primaryBtnDisabled,
          pressed && view.canVerify && styles.primaryBtnPressed
        ]}
      >
        {state.busy ? (
          <View style={styles.busyRow}>
            <ActivityIndicator color={tokens.colors.textOnBrand} />
            <Text style={styles.primaryBtnText}>Verifying…</Text>
          </View>
        ) : (
          <Text style={view.canVerify ? styles.primaryBtnText : styles.primaryBtnTextDisabled}>
            Verify and sign in
          </Text>
        )}
      </Pressable>

      <View style={styles.secondaryRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={resendCount > 1 ? 'Send another code' : 'Send a new code'}
          accessibilityHint={`Requests a fresh SMS to ${formatIndianMobile(pending)}`}
          accessibilityState={{ disabled: !view.canResend, busy: state.busy }}
          disabled={!view.canResend}
          onPress={onResend}
          style={({ pressed }) => [
            styles.secondaryBtn,
            !view.canResend && styles.secondaryBtnDisabled,
            pressed && view.canResend && styles.secondaryBtnPressed
          ]}
        >
          <Text style={styles.secondaryBtnText}>Send a new code</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Use a different number"
          accessibilityHint="Discards the current code and returns to the number entry screen"
          accessibilityState={{ disabled: state.busy }}
          disabled={state.busy}
          onPress={onEditPhone}
          style={({ pressed }) => [styles.linkBtn, pressed && styles.linkBtnPressed]}
        >
          <Text style={styles.linkBtnText}>Use a different number</Text>
        </Pressable>
      </View>

      {/* Honest about the provider's throttle instead of letting the user discover it as an error. */}
      {resendCount > 0 ? (
        <Text style={styles.caption}>
          Each code request counts against the provider&apos;s per-number limit, so wait for the SMS
          rather than tapping again.
        </Text>
      ) : null}
    </View>
  );
}

/** Loading state for the initial SecureStore read. No identity chooser is rendered underneath. */
export function RestoringSession() {
  return (
    <View style={styles.card}>
      <View style={styles.busyRow}>
        <ActivityIndicator color={tokens.colors.textPrimary} />
        <Text style={styles.sectionTitle} accessibilityLiveRegion="polite">
          Restoring your session…
        </Text>
      </View>
      <Text style={styles.bodySecondary}>
        Checking this device&apos;s secure storage for a saved sign-in.
      </Text>
    </View>
  );
}

/**
 * Signed in with a real provider, but no server-resolved role yet.
 *
 * This screen exists because the honest state of the app today is exactly this: the provider session
 * is real, but `Principal` (role, tenant, scope) is resolved **server-side** from a directory that is
 * not connected to the mobile API yet. Rendering the demo chooser here would be the silent downgrade
 * this whole change exists to prevent, and inventing a role from the token would violate the rule
 * that roles never come from the client.
 */
export function SignedInPendingRole({
  subject,
  onSignOut,
  resolving,
  outcome,
  onRetry
}: {
  subject: string;
  onSignOut: () => void;
  /** True while /api/v1/auth/me is in flight. */
  resolving: boolean;
  /** What the server said, or null when there is no API configured for this build. */
  outcome: WhoAmIResult | null;
  onRetry: () => void;
}) {
  const unassigned = outcome?.kind === 'unassigned';
  const unavailable = outcome?.kind === 'unavailable';
  const unauthorized = outcome?.kind === 'unauthorized';

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {unassigned ? 'Signed in · not yet enrolled' : 'Signed in'}
      </Text>
      <Text style={styles.bodySecondary}>
        Your session is established and stored securely on this device.
      </Text>

      {/* Loading state is explicit rather than a silent gap: the user should know the app is asking
          the server who they are, not that nothing happened. */}
      {resolving ? (
        <View style={styles.busyRow}>
          <ActivityIndicator color={tokens.colors.textPrimary} />
          <Text style={styles.bodySecondary} accessibilityLiveRegion="polite">
            Checking your access with CaterCube…
          </Text>
        </View>
      ) : null}

      {!resolving && outcome === null ? (
        <View style={styles.nestedNotice}>
          <Text style={styles.nestedTitle}>Access is resolved by the server</Text>
          <Text style={styles.bodySecondary}>
            Your role and event access come from CaterCube&apos;s server, never from this app or from
            the token. This build has no API configured, so there is nothing to show yet.
          </Text>
        </View>
      ) : null}

      {!resolving && unassigned ? (
        <View style={styles.nestedNotice}>
          <Text style={styles.nestedTitle}>No events are linked to this account yet</Text>
          <Text style={styles.bodySecondary}>{whoAmICopy(outcome!)}</Text>
        </View>
      ) : null}

      {!resolving && unavailable ? (
        <View style={styles.nestedNotice}>
          <Text style={styles.nestedTitle}>
            {unauthorized ? 'Session ended' : 'Could not check your access'}
          </Text>
          <Text style={styles.bodySecondary}>{whoAmICopy(outcome!)}</Text>
          {outcome!.kind === 'unavailable' && outcome!.retryable ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Try again"
              onPress={onRetry}
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.secondaryBtnPressed]}
            >
              <Text style={styles.secondaryBtnText}>Try again</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <Text style={styles.caption}>Session reference: {subject}</Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        accessibilityHint="Revokes this session and clears it from this device"
        onPress={onSignOut}
        style={({ pressed }) => [styles.secondaryBtn, pressed && styles.secondaryBtnPressed]}
      >
        <Text style={styles.secondaryBtnText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

/** Shown when neither a provider nor the sandbox gate allows any sign-in. A dead end by design. */
export function AuthUnavailable() {
  return (
    <View style={styles.card}>
      <View style={styles.unavailableNotice}>
        <Text style={styles.unavailableTitle}>{AUTH_UNAVAILABLE_COPY.title}</Text>
        <Text style={styles.unavailableBody}>{AUTH_UNAVAILABLE_COPY.body}</Text>
        <Text style={styles.unavailableDetail}>{AUTH_UNAVAILABLE_COPY.detail}</Text>
      </View>
    </View>
  );
}

/** Why the user is back at sign-in. Announced politely so it is not read as an error. */
export function SessionEndedNotice({ notice }: { notice: 'expired' | 'signed_out' | 'storage_failure' | 'network_error' | 'revoked' }) {
  const text = {
    expired: 'Your session expired. Sign in again to continue.',
    signed_out: 'You have been signed out.',
    storage_failure:
      'This device could not store your session securely, so it was not saved. Sign in again to retry.',
    network_error:
      'We could not confirm your session because the network was unreachable, so it was ended. Sign in again.',
    revoked: 'Your session is no longer valid. Sign in again to continue.'
  }[notice];
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.banner, notice === 'signed_out' ? styles.bannerNeutral : styles.bannerWarn]}
    >
      <Text style={[styles.bannerText, notice === 'signed_out' ? null : styles.bannerTextWarn]}>
        {text}
      </Text>
    </View>
  );
}

function InlineError({ code, text }: { code?: ProviderErrorCode; text?: string }) {
  const message = text ?? (code ? providerErrorCopy(code) : '');
  return (
    <View accessibilityRole="alert" style={styles.errorBox}>
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

/**
 * The bookings screen for a server-assigned principal (provider mode).
 *
 * Everything rendered here came from `GET /api/v1/bookings` — the Session-15 bearer-protected read
 * route. The client neither widens nor synthesizes the list: an empty array is the honest empty
 * state, an unassigned caller gets a no-data screen, and fixture-served data is labelled as
 * synthetic.
 *
 * ## Session 21 — the one guided write affordance
 *
 * Each booking card may show **one** action button, derived by `candidateBookingAction()` from the
 * server-resolved role and the server-projected booking. The button sends the existing server
 * command to the Session-17 bearer route; the server's `authorizeAction()` and transition
 * invariants remain the only authority — a stale list can produce a candidate the server denies,
 * and the server's own text is then shown verbatim. There is no optimistic state change: after any
 * outcome the app refetches the list and the banner is phrased around what the server now says.
 * Writes are single-flight (`actionInFlight` disables every write affordance) — the acknowledgement
 * has no server-side duplicate guard, so an accidental repeat must be impossible here. No
 * auto-retry: a retry affordance appears only after a refresh, and only for outcomes where a retry
 * can change the answer.
 */
export function AssignedBookings({
  subject,
  principalName,
  role,
  loading,
  refreshing,
  result,
  actionInFlight,
  actionOutcome,
  onSubmitAction,
  onRetry,
  onSignOut
}: {
  subject: string;
  /** The server-resolved principal's display name, from the /me answer (never the token). */
  principalName: string;
  /** The server-resolved role (from the /me answer) — the only input to action guidance. */
  role: string;
  /** True while the bookings request is in flight. */
  loading: boolean;
  /** True while a post-action refresh is in flight (every write affordance is disabled). */
  refreshing: boolean;
  /** What GET /api/v1/bookings said, or null before the first answer. */
  result: BookingsResult | null;
  /** True while a booking action write is in flight (single-flight: every write affordance disabled). */
  actionInFlight: boolean;
  /** The banner for the last write outcome, or null. Set only after the refresh has completed. */
  actionOutcome: { bookingId: string; tone: OutcomeTone; message: string } | null;
  /** Submit one guided action. The shell reads the session fresh; no token passes through here. */
  onSubmitAction: (bookingId: string, payload: BookingActionPayload) => void;
  onRetry: () => void;
  onSignOut: () => void;
}) {
  const loaded = result?.kind === 'loaded' ? result : null;
  const populated = loaded !== null && loaded.bookings.length > 0;
  const empty = loaded !== null && loaded.bookings.length === 0;
  const unassigned = result?.kind === 'unassigned';
  const unauthorized = result?.kind === 'unauthorized';
  const unavailable = result?.kind === 'unavailable';

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        Your bookings
      </Text>
      <Text style={styles.bodySecondary}>Signed in as {principalName}.</Text>

      {loading ? (
        <View style={styles.busyRow}>
          <ActivityIndicator color={tokens.colors.textPrimary} />
          <Text style={styles.bodySecondary} accessibilityLiveRegion="polite">
            Loading your bookings…
          </Text>
        </View>
      ) : null}

      {!loading && populated && loaded ? (
        <View style={{ gap: tokens.spacing.sm }}>
          {loaded.fixtureDirectory ? (
            <View style={styles.nestedNotice}>
              <Text style={styles.nestedTitle}>Synthetic data</Text>
              <Text style={styles.bodySecondary}>
                These bookings come from CaterCube&apos;s non-production fixture mapping. They are
                not real events.
              </Text>
            </View>
          ) : null}
          {loaded.bookings.map((booking) => {
            const candidate = candidateBookingAction(role, booking.status, booking.vendorAllergyAckedAtIso);
            const buttonState = actionButtonState(actionInFlight, refreshing);
            return (
              <View key={booking.id} style={styles.bookingCard} accessibilityLabel={
                `Booking ${booking.id}, ${booking.guestCount} guests, status ${booking.status}`
              }>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardHeading}>
                    {booking.id} · {booking.guestCount} guests
                  </Text>
                  <View style={styles.pillDark}>
                    <Text style={styles.pillDarkText}>{booking.status}</Text>
                  </View>
                </View>
                <Text style={styles.bodySecondary}>{booking.venueSummary}</Text>
                <Text style={styles.caption}>Event date: {booking.eventDateIso.slice(0, 10)}</Text>
                {candidate ? (
                  <View style={{ gap: 4, marginTop: 6 }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${candidate.label} for booking ${booking.id}`}
                      accessibilityState={buttonState}
                      disabled={buttonState.disabled}
                      onPress={() => onSubmitAction(booking.id, candidate.payload)}
                      style={({ pressed }) => [
                        styles.primaryBtn,
                        buttonState.disabled && styles.primaryBtnDisabled,
                        pressed && !buttonState.disabled && styles.primaryBtnPressed
                      ]}
                    >
                      {actionInFlight ? (
                        <View style={styles.busyRow}>
                          <ActivityIndicator color={tokens.colors.textPrimary} size="small" />
                          <Text style={styles.primaryBtnTextDisabled}>Recording…</Text>
                        </View>
                      ) : (
                        <Text
                          style={
                            buttonState.disabled ? styles.primaryBtnTextDisabled : styles.primaryBtnText
                          }
                        >
                          {candidate.label}
                        </Text>
                      )}
                    </Pressable>
                    <Text style={styles.caption}>{candidate.purpose}</Text>
                  </View>
                ) : null}
              </View>
            );
          })}
          <Text style={styles.caption}>{bookingsCopy(loaded)}</Text>
        </View>
      ) : null}

      {actionInFlight ? (
        <View style={styles.busyRow}>
          <ActivityIndicator color={tokens.colors.textPrimary} />
          <Text style={styles.bodySecondary} accessibilityLiveRegion="polite">
            Recording your action… the list refreshes when the server answers.
          </Text>
        </View>
      ) : null}

      {!actionInFlight && actionOutcome ? (
        <View
          accessibilityRole={actionOutcome.tone === 'error' ? 'alert' : 'text'}
          accessibilityLiveRegion="polite"
          style={
            actionOutcome.tone === 'success'
              ? styles.successBox
              : actionOutcome.tone === 'warning'
                ? styles.warnBox
                : styles.errorBox
          }
        >
          <Text
            style={
              actionOutcome.tone === 'success'
                ? styles.successText
                : actionOutcome.tone === 'warning'
                  ? styles.warnText
                  : styles.errorText
            }
          >
            {actionOutcome.message}
          </Text>
        </View>
      ) : null}

      {!loading && empty && loaded ? (
        <View style={styles.nestedNotice}>
          <Text style={styles.nestedTitle}>No assigned events</Text>
          <Text style={styles.bodySecondary}>
            The server returned no bookings for your account. Least-privilege authorization hides
            bookings not owned by or assigned to you.
          </Text>
          {loaded.fixtureDirectory ? (
            <Text style={styles.caption}>{bookingsCopy(loaded)}</Text>
          ) : null}
        </View>
      ) : null}

      {!loading && unassigned ? (
        <View style={styles.nestedNotice}>
          <Text style={styles.nestedTitle}>Not yet enrolled</Text>
          <Text style={styles.bodySecondary}>{bookingsCopy(result!)}</Text>
        </View>
      ) : null}

      {!loading && unauthorized ? (
        <View style={styles.nestedNotice}>
          <Text style={styles.nestedTitle}>Session ended</Text>
          <Text style={styles.bodySecondary}>{bookingsCopy(result!)}</Text>
        </View>
      ) : null}

      {!loading && unavailable ? (
        <View style={styles.nestedNotice}>
          <Text style={styles.nestedTitle}>Could not load your bookings</Text>
          <Text style={styles.bodySecondary}>{bookingsCopy(result!)}</Text>
          {result!.retryable ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Try again"
              onPress={onRetry}
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.secondaryBtnPressed]}
            >
              <Text style={styles.secondaryBtnText}>Try again</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <Text style={styles.caption}>Session reference: {subject}</Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        onPress={onSignOut}
        style={({ pressed }) => [styles.secondaryBtn, pressed && styles.secondaryBtnPressed]}
      >
        <Text style={styles.secondaryBtnText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bookingCard: {
    backgroundColor: tokens.colors.subtle,
    borderRadius: tokens.radius.md,
    padding: 12,
    gap: 4
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8
  },
  pillDark: {
    backgroundColor: tokens.colors.brand,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: tokens.radius.pill
  },
  pillDarkText: {
    color: tokens.colors.textOnBrand,
    fontSize: 11,
    fontWeight: '700'
  },
  cardHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: tokens.colors.textPrimary
  },
  bodyPrimary: {
    fontSize: 14,
    color: tokens.colors.textPrimary,
    lineHeight: 20
  },
  card: {
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    padding: tokens.spacing.md,
    gap: tokens.spacing.sm
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: tokens.colors.textPrimary
  },
  bodySecondary: {
    fontSize: 13,
    color: tokens.colors.textSecondary,
    lineHeight: 19
  },
  fieldGroup: {
    gap: 6,
    marginTop: 4
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: tokens.colors.textPrimary
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.md,
    backgroundColor: tokens.colors.subtle,
    paddingHorizontal: 10
  },
  prefix: {
    fontSize: 15,
    fontWeight: '700',
    color: tokens.colors.textSecondary,
    paddingRight: 8,
    // A hairline divider reads as "this is part of the field", without implying it is editable.
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: tokens.colors.border
  },
  input: {
    flex: 1,
    minHeight: tokens.touchTargetMin,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 16,
    color: tokens.colors.textPrimary
  },
  codeInput: {
    borderWidth: 1,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.md,
    backgroundColor: tokens.colors.subtle,
    // Spacing the digits makes a 6-digit code scannable without a custom segmented control.
    letterSpacing: 8,
    fontWeight: '700'
  },
  hint: {
    fontSize: 12,
    color: tokens.colors.textSecondary
  },
  caption: {
    fontSize: 12,
    color: tokens.colors.textSecondary,
    lineHeight: 17
  },
  primaryBtn: {
    minHeight: tokens.touchTargetMin,
    backgroundColor: tokens.colors.brand,
    borderRadius: tokens.radius.md,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center'
  },
  primaryBtnDisabled: {
    // Neutral, not a faded brand colour: a disabled action must not look like a pressed one.
    // The fill is light, so the label must switch to dark text — ivory on this grey measured 1.25:1,
    // i.e. invisible. Dark-on-grey measures 12.9:1.
    backgroundColor: tokens.colors.border,
    borderWidth: 1,
    borderColor: tokens.colors.borderStrong
  },
  primaryBtnTextDisabled: {
    color: tokens.colors.textPrimary,
    fontWeight: '700',
    fontSize: 15
  },
  primaryBtnPressed: {
    backgroundColor: '#2b2b26'
  },
  primaryBtnText: {
    color: tokens.colors.textOnBrand,
    fontWeight: '700',
    fontSize: 15
  },
  busyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  secondaryRow: {
    gap: 8,
    marginTop: 2
  },
  secondaryBtn: {
    minHeight: tokens.touchTargetMin,
    backgroundColor: tokens.colors.surface,
    borderWidth: 1,
    borderColor: tokens.colors.borderStrong,
    borderRadius: tokens.radius.md,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center'
  },
  secondaryBtnDisabled: {
    borderColor: tokens.colors.border
  },
  secondaryBtnPressed: {
    backgroundColor: tokens.colors.subtle
  },
  secondaryBtnText: {
    color: tokens.colors.textPrimary,
    fontWeight: '600',
    fontSize: 14
  },
  linkBtn: {
    minHeight: tokens.touchTargetMin,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8
  },
  linkBtnPressed: {
    opacity: 0.7
  },
  linkBtnText: {
    color: tokens.colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    textDecorationLine: 'underline'
  },
  successBox: {
    backgroundColor: tokens.colors.safeBg,
    borderWidth: 1,
    borderColor: tokens.colors.safe,
    borderRadius: tokens.radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  successText: {
    color: tokens.colors.safe,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18
  },
  warnBox: {
    backgroundColor: tokens.colors.warnBg,
    borderWidth: 1,
    borderColor: tokens.colors.warn,
    borderRadius: tokens.radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  warnText: {
    color: tokens.colors.warn,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18
  },
  errorBox: {
    backgroundColor: tokens.colors.dangerBg,
    borderWidth: 1,
    borderColor: tokens.colors.danger,
    borderRadius: tokens.radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  errorText: {
    color: tokens.colors.danger,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18
  },
  banner: {
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    padding: 12
  },
  bannerNeutral: {
    backgroundColor: tokens.colors.subtle,
    borderColor: tokens.colors.border
  },
  bannerWarn: {
    backgroundColor: tokens.colors.warnBg,
    borderColor: tokens.colors.warn
  },
  bannerText: {
    fontSize: 13,
    fontWeight: '600',
    color: tokens.colors.textPrimary
  },
  bannerTextWarn: {
    color: tokens.colors.warn
  },
  nestedNotice: {
    backgroundColor: tokens.colors.subtle,
    borderRadius: tokens.radius.md,
    padding: 12,
    gap: 4
  },
  nestedTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: tokens.colors.textPrimary
  },
  unavailableNotice: {
    gap: 6
  },
  unavailableTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: tokens.colors.textPrimary
  },
  unavailableBody: {
    fontSize: 13,
    color: tokens.colors.textSecondary,
    lineHeight: 19
  },
  unavailableDetail: {
    fontSize: 11,
    color: tokens.colors.textSecondary,
    letterSpacing: 0.2
  }
});
