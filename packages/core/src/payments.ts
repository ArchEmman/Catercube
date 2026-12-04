import type {
  BookingRecord,
  BookingStatus,
  PaymentIntentRecord,
  PaymentPurpose,
  PaymentStatus,
  Principal,
  SandboxPaymentEvent
} from './types.js';

/**
 * Sandbox payment engine.
 *
 * ## Why this exists
 * `PaymentStatus` was a display-only label: nothing modelled a deposit being requested, confirmed by a
 * provider, failing, or being refunded. That left the most safety-critical mechanic in the product
 * untested — what happens when a provider reports a different amount, delivers the same event twice,
 * delivers events out of order, or when a client tries to pay for someone else's event.
 *
 * ## What this is NOT
 * - Not a payment provider integration. `D-007` (India provider selection) is unresolved.
 * - Not a claim of approved commercial terms. `D-006` (fees, tax, deposit %, refund policy) is
 *   unresolved, so amounts always come from the booking's immutable quote snapshot.
 * - Not a real capture. Every result carries `isSimulation: true` and a `SIMULATION_NOTICE`.
 * - No card data, no tokens, no live credentials. The provider reference is an opaque synthetic string.
 *
 * Everything here is pure and clock-injected so the state machine is deterministic in tests.
 */

/** Machine-checkable marker so a caller cannot mistake a sandbox result for a real one. */
export const PAYMENT_SIMULATION_NOTICE =
  'SIMULATION — sandbox payment engine. No money moved, no provider was contacted, and this is not a real payment or settlement.';

export interface SimulationBrand {
  readonly isSimulation: true;
  readonly notice: string;
}

const SIMULATION: SimulationBrand = {
  isSimulation: true,
  notice: PAYMENT_SIMULATION_NOTICE
};

/**
 * The provider port.
 *
 * A deliberately tiny surface so a real adapter (Razorpay/Cashfree/PayU/PhonePe) can be written behind
 * it later without changing domain logic. Note what is absent: there is no card capture, no client-side
 * token, and no method that could move money. Creating an intent only records that the domain asked for
 * one.
 */
export interface SandboxPaymentProvider {
  /** Brand that must never be true for a production provider. */
  readonly isSandboxOnly: true;
  readonly providerName: string;
  /** Opaque, stable, synthetic reference. Not a credential and not usable against any provider. */
  createProviderReference(intentId: string): string;
}

export function createSyntheticSandboxProvider(
  providerName = 'catercube-synthetic-sandbox'
): SandboxPaymentProvider {
  return {
    isSandboxOnly: true,
    providerName,
    createProviderReference(intentId: string): string {
      // Deterministic and obviously fake: no randomness, no network, no secret.
      return `sbx_${providerName}_${intentId}`;
    }
  };
}

export interface PaymentResult<T> extends SimulationBrand {
  ok: boolean;
  error?: string;
  value?: T;
}

function fail<T>(error: string): PaymentResult<T> {
  return { ok: false, error, ...SIMULATION };
}

function succeed<T>(value: T): PaymentResult<T> {
  return { ok: true, value, ...SIMULATION };
}

/** Purpose-scoped idempotency key. One deposit and one refund may exist per booking. */
export function paymentIdempotencyKey(bookingId: string, purpose: PaymentPurpose): string {
  return `payment:${bookingId}:${purpose}`;
}

/**
 * The amount the server will accept for a purpose, taken only from the booking's quote snapshot.
 *
 * Never from the request body: a client-supplied amount is precisely the tampering vector this guards.
 */
export function authoritativeAmountPaise(
  booking: BookingRecord,
  purpose: PaymentPurpose
): number | null {
  const quote = booking.quoteSnapshot;
  if (purpose === 'DEPOSIT') {
    const due = quote.depositDuePaise;
    return Number.isInteger(due) && due > 0 ? due : null;
  }
  // A refund can never exceed what was actually recorded as due for the deposit.
  const deposit = quote.depositDuePaise;
  return Number.isInteger(deposit) && deposit > 0 ? deposit : null;
}

/** Payment actions, kept separate from `BookingAction` so booking authz rules stay untouched. */
export type PaymentAction = 'payment:read' | 'payment:initiate_deposit' | 'payment:refund';

/**
 * Deny-by-default payment authorization.
 *
 * Deliberately narrower than booking read: a vendor or field worker may see the bookings they are
 * associated with, but must not see or influence payment state, because that is commercially sensitive
 * and not part of their job.
 */
export function authorizePaymentAction(
  principal: Principal,
  action: PaymentAction,
  booking: BookingRecord
): { allowed: boolean; reason: string } {
  const ownsAsClient = principal.role === 'client' && booking.clientId === principal.id;

  if (principal.role === 'admin') {
    return { allowed: true, reason: 'Admin has audited operational access to payment state.' };
  }

  switch (action) {
    case 'payment:read':
      if (ownsAsClient) return { allowed: true, reason: 'Client owns this booking.' };
      return {
        allowed: false,
        reason: 'Denied: payment state is visible only to the owning client and internal operations.'
      };

    case 'payment:initiate_deposit':
      if (ownsAsClient) return { allowed: true, reason: 'Client owns this booking.' };
      if (principal.role === 'vendor' || principal.role === 'field_worker' || principal.role === 'supervisor') {
        return {
          allowed: false,
          reason: 'Denied: only the client who owns the booking may start a deposit; field and vendor roles never do.'
        };
      }
      return { allowed: false, reason: 'Denied: principal may not initiate payment for this booking.' };

    case 'payment:refund':
      // Refunds are an operations decision, never something the paying client or a vendor can trigger.
      return {
        allowed: false,
        reason: 'Denied: only internal operations may initiate a refund.'
      };

    default:
      return { allowed: false, reason: 'Denied: unknown payment action.' };
  }
}

export interface CreateDepositIntentInput {
  booking: BookingRecord;
  actor: Principal;
  nowIso: string;
  /** Existing intents for this booking, used to satisfy idempotent retries. */
  existingIntents: readonly PaymentIntentRecord[];
  provider?: SandboxPaymentProvider;
  /** Optional caller-supplied amount; only ever used to *detect* tampering, never trusted. */
  claimedAmountPaise?: number;
  claimedCurrency?: string;
}

/**
 * Open (or idempotently return) a deposit intent for a booking.
 *
 * The amount is always the server's figure. A caller that claims a different amount or currency is
 * rejected loudly rather than quietly charged the server value, so the mismatch surfaces in tests and
 * logs instead of becoming a silent discrepancy.
 */
export function createDepositIntent(input: CreateDepositIntentInput): PaymentResult<PaymentIntentRecord> {
  const { booking, actor, nowIso, existingIntents } = input;
  const provider = input.provider ?? createSyntheticSandboxProvider();

  if (!provider.isSandboxOnly) {
    return fail('Refusing to run: only a sandbox-only provider is permitted in this build.');
  }

  const authz = authorizePaymentAction(actor, 'payment:initiate_deposit', booking);
  if (!authz.allowed) return fail(authz.reason);

  const idempotencyKey = paymentIdempotencyKey(booking.id, 'DEPOSIT');

  const existing = existingIntents.find((i) => i.idempotencyKey === idempotencyKey);
  if (existing) {
    // Replayed create: return the original intent. Never open a second one.
    return succeed(existing);
  }

  // A booking that already holds (or has returned) the deposit must never collect it twice.
  if (
    booking.paymentStatus === 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX' ||
    booking.paymentStatus === 'DEPOSIT_RECORDED_SANDBOX' ||
    booking.paymentStatus === 'REFUND_PENDING_SANDBOX' ||
    booking.paymentStatus === 'REFUNDED_SANDBOX'
  ) {
    return fail(
      `Deposit already settled for this booking (current: ${booking.paymentStatus}); refusing to open a second deposit intent.`
    );
  }

  const amountPaise = authoritativeAmountPaise(booking, 'DEPOSIT');
  if (amountPaise === null) {
    return fail('Booking has no deposit amount in its quote snapshot; nothing to collect.');
  }

  if (input.claimedAmountPaise !== undefined && input.claimedAmountPaise !== amountPaise) {
    return fail(
      `Amount mismatch: the booking's deposit is ${amountPaise} paise but ${input.claimedAmountPaise} was claimed.`
    );
  }
  if (input.claimedCurrency !== undefined && input.claimedCurrency !== booking.quoteSnapshot.currency) {
    return fail(
      `Currency mismatch: booking is ${booking.quoteSnapshot.currency} but ${input.claimedCurrency} was claimed.`
    );
  }

  const id = `pi_${booking.id}_DEPOSIT`;
  const intent: PaymentIntentRecord = {
    id,
    bookingId: booking.id,
    purpose: 'DEPOSIT',
    amountPaise,
    currency: 'INR',
    status: 'PENDING',
    idempotencyKey,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
    appliedEventIds: [],
    providerReference: provider.createProviderReference(id)
  };

  return succeed(intent);
}

/** Map an intent status to the booking's payment label. Kept exhaustive on purpose. */
function bookingStatusForIntent(purpose: PaymentPurpose, status: PaymentIntentRecord['status']): PaymentStatus {
  if (purpose === 'DEPOSIT') {
    switch (status) {
      case 'CREATED':
      case 'PENDING':
        return 'DEPOSIT_PENDING_SANDBOX';
      case 'SUCCEEDED':
        // Checkout precedes capacity review (`D-021`). A captured deposit therefore lands in
        // pending-review, NOT in a state that could be read as a confirmed booking.
        return 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX';
      case 'FAILED':
        return 'DEPOSIT_FAILED_SANDBOX';
      case 'REFUNDED':
        return 'REFUNDED_SANDBOX';
    }
  }
  switch (status) {
    case 'CREATED':
    case 'PENDING':
      return 'REFUND_PENDING_SANDBOX';
    case 'SUCCEEDED':
    case 'REFUNDED':
      return 'REFUNDED_SANDBOX';
    case 'FAILED':
      // A failed refund leaves the deposit held; never silently mark it refunded. It returns to the
      // pending-review state, because a refund that failed is usually a failed-review order still
      // awaiting its remedy — not a confirmed booking.
      return 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX';
  }
}

export type ApplyEventOutcome = 'applied' | 'duplicate_ignored' | 'stale_ignored' | 'rejected';

export interface ApplyEventResult extends SimulationBrand {
  ok: boolean;
  outcome: ApplyEventOutcome;
  error?: string;
  intent?: PaymentIntentRecord;
  booking?: BookingRecord;
}

/**
 * Apply a provider event to an intent and (if it changes anything) to the booking.
 *
 * Order matters and is the whole point of this function:
 *  1. binding check (booking / amount / currency) — a mismatched event is never applied
 *  2. duplicate check by provider event id
 *  3. out-of-order check against the last applied event time
 *  4. terminal-state check — a settled deposit is not silently overwritten by a later event
 * Then, and only then, is state mutated.
 */
export function applySandboxPaymentEvent(
  booking: BookingRecord,
  intent: PaymentIntentRecord,
  event: SandboxPaymentEvent,
  nowIso: string
): ApplyEventResult {
  const reject = (error: string): ApplyEventResult => ({
    ok: false,
    outcome: 'rejected',
    error,
    ...SIMULATION
  });

  // 1. Server-side binding. These are the checks that stop a forged or cross-order webhook.
  if (event.bookingId !== intent.bookingId || intent.bookingId !== booking.id) {
    return reject(
      `Event binding failed: event concerns booking ${event.bookingId} but the intent belongs to ${intent.bookingId}.`
    );
  }
  if (event.paymentIntentId !== intent.id) {
    return reject(`Event binding failed: event targets intent ${event.paymentIntentId}, expected ${intent.id}.`);
  }
  if (event.amountPaise !== intent.amountPaise) {
    return reject(
      `Amount binding failed: event reports ${event.amountPaise} paise but the intent authorises ${intent.amountPaise}.`
    );
  }
  if (event.currency !== intent.currency) {
    return reject(
      `Currency binding failed: event reports ${event.currency} but the intent authorises ${intent.currency}.`
    );
  }

  // 2. Duplicate delivery of the same provider event.
  if (intent.appliedEventIds.includes(event.providerEventId)) {
    return { ok: true, outcome: 'duplicate_ignored', intent, booking, ...SIMULATION };
  }

  // 3. Out-of-order delivery: an event that predates what we already applied is not replayed on top.
  if (intent.lastEventAtIso && Date.parse(event.occurredAtIso) < Date.parse(intent.lastEventAtIso)) {
    return { ok: true, outcome: 'stale_ignored', intent, booking, ...SIMULATION };
  }

  // 4. Terminal states are not silently reopened.
  if (intent.status === 'REFUNDED') {
    return reject('Intent is already fully refunded; further events are not applied.');
  }
  if (intent.status === 'SUCCEEDED' && event.type !== 'refund.processed' && event.type !== 'refund.failed') {
    return reject(`Intent already succeeded; a ${event.type} event must not change it.`);
  }
  if (intent.status === 'FAILED' && event.type !== 'payment.captured' && event.type !== 'payment.authorized') {
    return reject(`Intent already failed; a ${event.type} event must not change it.`);
  }

  let nextStatus: PaymentIntentRecord['status'] = intent.status;
  let failureReason = intent.failureReason;

  switch (event.type) {
    case 'payment.authorized':
      nextStatus = 'PENDING';
      break;
    case 'payment.captured':
      nextStatus = 'SUCCEEDED';
      failureReason = undefined;
      break;
    case 'payment.failed':
      nextStatus = 'FAILED';
      failureReason = 'Provider reported the payment failed (sandbox).';
      break;
    case 'refund.processed':
      if (intent.purpose !== 'REFUND') {
        return reject('Rejected: a refund event cannot apply to a deposit intent.');
      }
      nextStatus = 'REFUNDED';
      break;
    case 'refund.failed':
      if (intent.purpose !== 'REFUND') {
        return reject('Rejected: a refund event cannot apply to a deposit intent.');
      }
      nextStatus = 'FAILED';
      failureReason = 'Provider reported the refund failed (sandbox).';
      break;
    default:
      return reject('Rejected: unknown event type.');
  }

  const nextIntent: PaymentIntentRecord = {
    ...intent,
    status: nextStatus,
    updatedAtIso: nowIso,
    appliedEventIds: [...intent.appliedEventIds, event.providerEventId],
    lastEventAtIso: event.occurredAtIso,
    ...(failureReason !== undefined ? { failureReason } : {}),
    providerReference: event.providerReference
  };

  const nextBookingStatus = bookingStatusForIntent(nextIntent.purpose, nextStatus);
  const nextBooking: BookingRecord = {
    ...booking,
    paymentStatus: nextBookingStatus,
    auditLog: [
      ...booking.auditLog,
      {
        id: `evt_${booking.auditLog.length + 1}_${nowIso}`,
        bookingId: booking.id,
        actorId: 'payment_provider_sandbox',
        actorRole: 'admin',
        action: `payment:${event.type.replace('.', '_')}`,
        timestamp: nowIso,
        note: `Synthetic sandbox provider event ${event.providerEventId}. No money moved.`
      }
    ]
  };

  return { ok: true, outcome: 'applied', intent: nextIntent, booking: nextBooking, ...SIMULATION };
}

/**
 * Open a refund intent for a booking whose deposit is recorded.
 *
 * Refund *policy* (when a client may get one, and how much) is `D-006` and is not decided. This only
 * models the mechanic for internal operations at the full recorded deposit amount.
 */
export function createRefundIntent(input: {
  booking: BookingRecord;
  actor: Principal;
  nowIso: string;
  existingIntents: readonly PaymentIntentRecord[];
  provider?: SandboxPaymentProvider;
}): PaymentResult<PaymentIntentRecord> {
  const { booking, actor, nowIso, existingIntents } = input;
  const provider = input.provider ?? createSyntheticSandboxProvider();

  if (!provider.isSandboxOnly) {
    return fail('Refusing to run: only a sandbox-only provider is permitted in this build.');
  }

  const authz = authorizePaymentAction(actor, 'payment:refund', booking);
  if (!authz.allowed) return fail(authz.reason);

  // A refund must be possible while the order is still under capacity review — that is precisely the
  // failed-review path (`D-021` A3). Requiring a "recorded" deposit here would have made the confirmed
  // remedy unreachable, so both post-capture states are refundable.
  const refundable =
    booking.paymentStatus === 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX' ||
    booking.paymentStatus === 'DEPOSIT_RECORDED_SANDBOX';
  if (!refundable) {
    return fail(
      `Refund requires a collected deposit (current: ${booking.paymentStatus}). Refund policy itself is not yet approved (D-006, D-021 B).`
    );
  }

  const idempotencyKey = paymentIdempotencyKey(booking.id, 'REFUND');
  const existing = existingIntents.find((i) => i.idempotencyKey === idempotencyKey);
  if (existing) return succeed(existing);

  const amountPaise = authoritativeAmountPaise(booking, 'REFUND');
  if (amountPaise === null) return fail('Booking has no recorded deposit to refund.');

  const id = `pi_${booking.id}_REFUND`;
  return succeed({
    id,
    bookingId: booking.id,
    purpose: 'REFUND',
    amountPaise,
    currency: 'INR',
    status: 'PENDING',
    idempotencyKey,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
    appliedEventIds: [],
    providerReference: provider.createProviderReference(id)
  } satisfies PaymentIntentRecord);
}

/** Human-readable label that never implies a real capture. */
export function describePaymentStatus(status: PaymentStatus): string {
  switch (status) {
    case 'QUOTE_ONLY_SANDBOX':
      return 'Quote only — no deposit requested yet';
    case 'DEPOSIT_PENDING_SANDBOX':
      return 'Deposit pending (simulated)';
    case 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX':
      return 'Payment received (simulated) — booking NOT confirmed, capacity review pending';
    case 'DEPOSIT_RECORDED_SANDBOX':
      return 'Deposit recorded (simulated — no money moved)';
    case 'DEPOSIT_FAILED_SANDBOX':
      return 'Deposit failed (simulated) — a retry is allowed';
    case 'REFUND_PENDING_SANDBOX':
      return 'Refund pending (simulated)';
    case 'REFUNDED_SANDBOX':
      return 'Refunded (simulated — no money moved)';
  }
}

/** Booking statuses that represent a genuine commitment to deliver. */
const CUSTOMER_CONFIRMING_STATUSES: readonly BookingStatus[] = [
  'VENDOR_ACCEPTED',
  'OPERATIONS_ASSIGNED',
  'PICKUP_COMPLETED',
  'ARRIVED_AT_VENUE',
  'SERVING_STARTED',
  'EQUIPMENT_RETURNED',
  'CLOSED'
];

/**
 * Is this booking genuinely confirmed for the customer?
 *
 * Checkout deliberately happens before capacity review (`D-021`), so a captured payment on its own
 * proves nothing about fulfilment. Confirmation requires BOTH a real commitment status AND a payment
 * that is not still awaiting review. Any surface that shows a "confirmed" state must call this rather
 * than inferring confirmation from `status` or `paymentStatus` alone.
 */
export function isBookingConfirmedForCustomer(booking: {
  status: BookingStatus;
  paymentStatus: PaymentStatus;
}): boolean {
  if (!CUSTOMER_CONFIRMING_STATUSES.includes(booking.status)) return false;
  if (booking.paymentStatus === 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX') return false;
  if (booking.paymentStatus === 'DEPOSIT_PENDING_SANDBOX') return false;
  if (booking.paymentStatus === 'DEPOSIT_FAILED_SANDBOX') return false;
  if (booking.paymentStatus === 'REFUND_PENDING_SANDBOX') return false;
  if (booking.paymentStatus === 'REFUNDED_SANDBOX') return false;
  return true;
}

/**
 * Customer-facing one-liner for the order's confirmation state.
 *
 * Kept in core (not UI) so the "paid ≠ confirmed" rule is testable without a renderer and cannot drift
 * between screens.
 */
export function describeOrderConfirmation(booking: {
  status: BookingStatus;
  paymentStatus: PaymentStatus;
}): string {
  if (booking.paymentStatus === 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX') {
    return 'Payment received (simulated). Your booking is NOT confirmed — we are checking caterer and crew capacity for your date and venue. You will be refunded if we cannot fulfil it.';
  }
  if (booking.paymentStatus === 'REFUND_PENDING_SANDBOX' || booking.paymentStatus === 'REFUNDED_SANDBOX') {
    return 'This order is being refunded (simulated). It is not a confirmed booking.';
  }
  if (isBookingConfirmedForCustomer(booking)) {
    return 'Booking confirmed.';
  }
  if (booking.status === 'VENDOR_REJECTED') {
    return 'The caterer could not take this event. This booking is not confirmed.';
  }
  if (booking.status === 'CANCELLED') {
    return 'This booking was cancelled. It is not confirmed.';
  }
  return 'Awaiting confirmation — this is a request, not a confirmed booking.';
}
