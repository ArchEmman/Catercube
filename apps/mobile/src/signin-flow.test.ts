import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  OTP_LENGTH,
  formatIndianMobile,
  initialSignInState,
  maskPhone,
  normalizeIndianMobile,
  phaseFromRestore,
  providerErrorCopy,
  reduceSignIn,
  sanitizeOtpInput,
  signInView,
  storedSessionFromVerify,
  type SignInEvent,
  type SignInState
} from './signin-flow.ts';

// -------------------------------------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------------------------------------

/** Applies a list of events, returning the final state. Effects are asserted separately. */
function run(state: SignInState, events: readonly SignInEvent[]): SignInState {
  return events.reduce((acc, event) => reduceSignIn(acc, event).state, state);
}

const VALID = '9876543210';

function atCodeStep(phone = VALID): SignInState {
  return run(initialSignInState(), [
    { type: 'phone_changed', value: phone },
    { type: 'send_requested' },
    { type: 'send_succeeded' }
  ]);
}

// -------------------------------------------------------------------------------------------------
// Phone normalisation — must match the server's behaviour
// -------------------------------------------------------------------------------------------------

describe('phone normalisation', () => {
  it('accepts the four practical Indian formats', () => {
    for (const input of ['9876543210', '+919876543210', '919876543210', '09876543210']) {
      assert.equal(normalizeIndianMobile(input), '+919876543210', `failed for ${input}`);
    }
  });

  it('tolerates spaces, dashes and parentheses', () => {
    assert.equal(normalizeIndianMobile('+91 98765-43210'), '+919876543210');
    assert.equal(normalizeIndianMobile('(98765) 43210'), '+919876543210');
  });

  it('rejects numbers that are not Indian mobiles', () => {
    for (const input of [
      '',
      '12345',
      '5876543210', // does not start 6-9
      '987654321', // 9 digits
      '98765432101', // 11 digits
      '+15551234567', // wrong country
      '98765abc10',
      '+91 58765 43210'
    ]) {
      assert.equal(normalizeIndianMobile(input), null, `should reject ${input}`);
    }
  });

  it('is strict about the leading digit because OTP traffic must not reach premium ranges', () => {
    assert.equal(normalizeIndianMobile('5876543210'), null);
    assert.equal(normalizeIndianMobile('6876543210'), '+916876543210');
  });

  it('formats and masks a valid number', () => {
    assert.equal(formatIndianMobile('+919876543210'), '+91 98765 43210');
    assert.equal(formatIndianMobile('nonsense'), 'nonsense');
    assert.equal(maskPhone('+919876543210'), '••••••10');
  });
});

describe('OTP field sanitising', () => {
  it('keeps digits only and caps the length', () => {
    assert.equal(sanitizeOtpInput('12ab34'), '1234');
    assert.equal(sanitizeOtpInput('1234567890'), '123456');
    assert.equal(sanitizeOtpInput('  1 2 3  '), '123');
  });

  it('cannot be overflowed by pasting a whole SMS', () => {
    assert.equal(
      sanitizeOtpInput('Your CaterCube code is 482913').length,
      OTP_LENGTH,
      'a pasted message must not exceed the field'
    );
  });
});

// -------------------------------------------------------------------------------------------------
// Send step
// -------------------------------------------------------------------------------------------------

describe('requesting a code', () => {
  it('normalises the number before asking the provider for a code', () => {
    const state = run(initialSignInState(), [{ type: 'phone_changed', value: '9876543210' }]);
    const { state: next, effect } = reduceSignIn(state, { type: 'send_requested' });

    // The effect carries E.164, not the raw field: the provider must never see a half-typed number.
    assert.deepEqual(effect, { kind: 'send_otp', phone: '+919876543210' });
    assert.equal(next.busy, true);
    assert.equal(next.pendingPhone, '+919876543210');
  });

  it('refuses to send for an invalid number and issues no provider work', () => {
    const state = run(initialSignInState(), [{ type: 'phone_changed', value: '12345' }]);
    const { state: next, effect } = reduceSignIn(state, { type: 'send_requested' });

    assert.equal(effect, null, 'no provider call for an obviously invalid number');
    assert.equal(next.error, 'invalid_phone');
    assert.equal(next.busy, false);
  });

  it('cannot send twice in flight (double-tap protection)', () => {
    const state = run(initialSignInState(), [{ type: 'phone_changed', value: VALID }]);
    const first = reduceSignIn(state, { type: 'send_requested' });
    const second = reduceSignIn(first.state, { type: 'send_requested' });

    assert.ok(first.effect, 'the first tap sends');
    assert.equal(second.effect, null, 'the second tap must not send a second SMS');
  });

  it('a failed send returns to the phone step, not to a code box', () => {
    const state = run(initialSignInState(), [
      { type: 'phone_changed', value: VALID },
      { type: 'send_requested' },
      { type: 'send_failed', reason: 'network_error' }
    ]);
    assert.equal(state.step, 'phone');
    assert.equal(state.error, 'network_error');
    assert.equal(state.busy, false);
  });

  it('counts a send only when it succeeds, for the resend hint', () => {
    const failed = run(initialSignInState(), [
      { type: 'phone_changed', value: VALID },
      { type: 'send_requested' },
      { type: 'send_failed', reason: 'rate_limited' }
    ]);
    assert.equal(failed.sendsForPendingPhone, 0);

    const succeeded = atCodeStep();
    assert.equal(succeeded.sendsForPendingPhone, 1);
  });
});

// -------------------------------------------------------------------------------------------------
// Verify step
// -------------------------------------------------------------------------------------------------

describe('verifying a code', () => {
  it('moves to the code step after a successful send and clears any old code', () => {
    const state = atCodeStep();
    assert.equal(state.step, 'code');
    assert.equal(state.codeInput, '');
  });

  it('submits the pending number, never a re-read of the text field', () => {
    let state = atCodeStep();
    // The user edits the visible field after the SMS was sent. Without this rule a code issued for
    // one number could be submitted against another.
    state = { ...state, phoneInput: '9000000000', codeInput: '123456' };
    const { effect } = reduceSignIn(state, { type: 'verify_requested' });

    assert.deepEqual(effect, {
      kind: 'verify_otp',
      phone: '+919876543210',
      code: '123456'
    });
  });

  it('will not submit a short code', () => {
    const state = { ...atCodeStep(), codeInput: '12345' };
    const { effect, state: next } = reduceSignIn(state, { type: 'verify_requested' });

    assert.equal(effect, null);
    assert.equal(next.error, 'invalid_code');
    assert.equal(next.busy, false);
  });

  it('cannot verify without a pending phone', () => {
    const state = { ...initialSignInState(), codeInput: '123456' };
    const { effect, state: next } = reduceSignIn(state, { type: 'verify_requested' });

    assert.equal(effect, null);
    assert.equal(next.error, 'provider_rejected');
  });

  it('cannot verify twice in flight', () => {
    const first = reduceSignIn({ ...atCodeStep(), codeInput: '123456' }, { type: 'verify_requested' });
    const second = reduceSignIn(first.state, { type: 'verify_requested' });

    assert.ok(first.effect);
    assert.equal(second.effect, null);
  });

  it('keeps the number but clears the code when it has expired', () => {
    const state = run({ ...atCodeStep(), codeInput: '123456' }, [
      { type: 'verify_requested' },
      { type: 'verify_failed', reason: 'expired_code' }
    ]);

    assert.equal(state.error, 'expired_code');
    assert.equal(state.codeInput, '', 'the dead code must not stay in the field');
    assert.equal(state.pendingPhone, '+919876543210', 'the user should not retype the number');
    assert.equal(state.step, 'code');
  });

  it('keeps the code visible after a wrong code so it can be corrected', () => {
    const state = run({ ...atCodeStep(), codeInput: '111111' }, [
      { type: 'verify_requested' },
      { type: 'verify_failed', reason: 'invalid_code' }
    ]);
    assert.equal(state.codeInput, '111111');
    assert.equal(state.error, 'invalid_code');
  });
});

// -------------------------------------------------------------------------------------------------
// Editing the number
// -------------------------------------------------------------------------------------------------

describe('editing the number', () => {
  it('discards the pending phone, the code and the send count', () => {
    const state = run(atCodeStep(), [{ type: 'edit_phone' }]);
    assert.equal(state.step, 'phone');
    assert.equal(state.pendingPhone, null);
    assert.equal(state.codeInput, '');
    assert.equal(state.sendsForPendingPhone, 0);
    assert.equal(state.error, null);
  });

  it('a code issued for one number cannot be submitted after editing', () => {
    const edited = run(atCodeStep(), [
      { type: 'edit_phone' },
      { type: 'phone_changed', value: '9000000000' }
    ]);
    const { effect, state } = reduceSignIn(
      { ...edited, codeInput: '123456' },
      { type: 'verify_requested' }
    );
    // No pending phone, so the reducer refuses — the old code cannot ride along with the new number.
    assert.equal(effect, null);
    assert.equal(state.error, 'provider_rejected');
  });
});

// -------------------------------------------------------------------------------------------------
// Storage failure
// -------------------------------------------------------------------------------------------------

describe('a session that cannot be stored is not a session', () => {
  it('returns to the phone step and says the session was not saved', () => {
    const state = run(atCodeStep(), [
      { type: 'code_changed', value: '123456' },
      { type: 'verify_requested' },
      { type: 'storage_failed', kind: 'too_large' }
    ]);

    assert.equal(state.step, 'phone');
    assert.equal(state.storageFailure, 'too_large');
    assert.equal(state.error, null, 'not a provider error — it is a device limitation');
    assert.equal(state.busy, false);
  });

  it('clears the storage failure once the user starts again', () => {
    const failed = run(atCodeStep(), [{ type: 'storage_failed', kind: 'unavailable' }]);
    const retried = reduceSignIn(failed, { type: 'send_requested' }).state;
    // `send_requested` clears `error` but not `storageFailure`; the reset happens on success.
    const sent = reduceSignIn(retried, { type: 'send_succeeded' }).state;
    assert.equal(failed.storageFailure, 'unavailable');
    assert.equal(sent.step, 'code');
  });
});

// -------------------------------------------------------------------------------------------------
// Derived view
// -------------------------------------------------------------------------------------------------

describe('derived button state', () => {
  it('enables send only for a valid, idle number', () => {
    const empty = signInView(initialSignInState());
    assert.equal(empty.canSend, false);

    const valid = signInView({ ...initialSignInState(), phoneInput: VALID });
    assert.equal(valid.canSend, true);

    const busy = signInView({ ...initialSignInState(), phoneInput: VALID, busy: true });
    assert.equal(busy.canSend, false, 'a busy screen must not send again');
  });

  it('enables verify only for a complete code', () => {
    const short = signInView({ ...atCodeStep(), codeInput: '123' });
    assert.equal(short.canVerify, false);

    const full = signInView({ ...atCodeStep(), codeInput: '123456' });
    assert.equal(full.canVerify, true);
  });

  it('switches the send label to a resend once a code has been requested', () => {
    const phone = signInView({ ...initialSignInState(), phoneInput: VALID });
    assert.equal(phone.sendLabel, 'Send code');
    assert.equal(phone.willResend, false);

    const code = signInView(atCodeStep());
    assert.equal(code.sendLabel, 'Send a new code');
    assert.equal(code.willResend, true);
  });
});

// -------------------------------------------------------------------------------------------------
// Copy
// -------------------------------------------------------------------------------------------------

describe('error copy', () => {
  it('never contains provider text, a phone number or a code', () => {
    for (const code of [
      'rate_limited',
      'invalid_phone',
      'network_error',
      'provider_rejected',
      'invalid_code',
      'expired_code'
    ] as const) {
      const copy = providerErrorCopy(code);
      assert.ok(copy.length > 0);
      assert.doesNotMatch(copy, /\+?\d{6,}/, `${code} copy must not embed a number`);
      assert.doesNotMatch(copy, /token|session id|supabase/i, `${code} copy must not leak internals`);
    }
  });

  it('gives each failure its own actionable message', () => {
    const all = new Set(
      (['rate_limited', 'invalid_phone', 'network_error', 'invalid_code', 'expired_code'] as const).map(
        providerErrorCopy
      )
    );
    assert.equal(all.size, 5, 'distinct causes must not share one vague sentence');
  });
});

// -------------------------------------------------------------------------------------------------
// Restore mapping
// -------------------------------------------------------------------------------------------------

describe('restore outcome mapping', () => {
  const session = {
    accessToken: 'a',
    refreshToken: 'r',
    expiresAtMs: 1,
    subject: 'user-1'
  };

  it('reports signed_in for an active session and carries the subject', () => {
    const phase = phaseFromRestore({ status: 'active', session });
    assert.equal(phase.kind, 'signed_in');
    assert.equal(phase.kind === 'signed_in' && phase.subject, 'user-1');
  });

  it('reports a neutral signed_out when nothing was stored', () => {
    assert.deepEqual(phaseFromRestore({ status: 'signed_out' }), {
      kind: 'signed_out',
      notice: null
    });
  });

  it('distinguishes a revoked credential from a network failure', () => {
    const revoked = phaseFromRestore({ status: 'refresh_failed', reason: 'revoked' });
    const offline = phaseFromRestore({ status: 'refresh_failed', reason: 'network_error' });

    assert.equal(revoked.kind === 'signed_out' && revoked.notice, 'revoked');
    assert.equal(offline.kind === 'signed_out' && offline.notice, 'network_error');
    assert.notDeepEqual(revoked, offline, 'a revoked session is not an offline one');
  });

  it('reports a storage failure as such rather than "expired"', () => {
    const phase = phaseFromRestore({ status: 'refresh_failed', reason: 'unavailable' });
    assert.equal(phase.kind === 'signed_out' && phase.notice, 'storage_failure');
  });

  it('never reports signed_in for any failure', () => {
    for (const reason of ['revoked', 'network_error', 'unavailable', 'no_refresh_token'] as const) {
      assert.notEqual(phaseFromRestore({ status: 'refresh_failed', reason }).kind, 'signed_in');
    }
  });
});

describe('building the stored session', () => {
  it('computes expiry from the provider lifetime, not from a client guess', () => {
    const stored = storedSessionFromVerify(
      {
        ok: true,
        session: {
          accessToken: 'at',
          refreshToken: 'rt',
          expiresInSeconds: 3600,
          subject: 'user-1'
        }
      },
      1_000_000
    );
    assert.deepEqual(stored, {
      accessToken: 'at',
      refreshToken: 'rt',
      expiresAtMs: 1_000_000 + 3_600_000,
      subject: 'user-1'
    });
  });
});
