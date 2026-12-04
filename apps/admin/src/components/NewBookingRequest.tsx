'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BOOKING_TERMS_TEXT,
  BOOKING_TERMS_VERSION,
  calculateQuoteSnapshot,
  describeKnownAllergens,
  evaluateDietarySafety,
  formatInrFromPaise,
  MIN_ADVANCE_BOOKING_HOURS,
  normalizeAllergenInput,
  type Principal,
  type SafetyFlag,
  type ScopedBookingView,
  type VendorCatalogRecord
} from '@catercube/core';

const ALL_ALLERGENS = describeKnownAllergens();
const DIETARY_PREFERENCES = ['Pure Vegetarian', 'Vegan', 'Jain', 'Halal', 'No Beef', 'No Pork'];
const MAX_EVENT_DESCRIPTION = 240;
const MAX_SAFETY_NOTES = 1000;

export interface QuoteConfigView {
  logisticsBasePaise: number;
  perGuestServicePaise: number;
  equipmentRentalPaise: number;
  taxRateBps: number;
  depositRateBps: number;
  internalVendorCommissionBps: number;
}

interface NewBookingRequestProps {
  principal: Principal;
  vendors: readonly VendorCatalogRecord[];
  quoteConfig: QuoteConfigView;
  onCreated: (booking: ScopedBookingView) => void;
  onCancel: () => void;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Local datetime string that the browser can round-trip into a Date. */
function defaultEventDateLocal(): string {
  const d = new Date();
  d.setDate(d.getDate() + 21);
  d.setHours(13, 0, 0, 0);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}`;
}

export default function NewBookingRequest({
  principal,
  vendors,
  quoteConfig,
  onCreated,
  onCancel
}: NewBookingRequestProps) {
  const [vendorId, setVendorId] = useState<string>(vendors[0]?.id ?? '');
  const vendor = vendors.find((v) => v.id === vendorId) ?? null;

  const [eventDateLocal, setEventDateLocal] = useState<string>(defaultEventDateLocal);
  const [guestCount, setGuestCount] = useState<number>(vendor?.minGuests ?? 30);
  const [venueSummary, setVenueSummary] = useState<string>('');
  const [selectedItemIds, setSelectedItemIds] = useState<readonly string[]>([]);
  const [customizations, setCustomizations] = useState<Record<string, readonly string[]>>({});
  const [hasAllergies, setHasAllergies] = useState<boolean>(false);
  const [allergens, setAllergens] = useState<readonly string[]>([]);
  const [dietaryPreferences, setDietaryPreferences] = useState<readonly string[]>([]);
  const [freeTextNotes, setFreeTextNotes] = useState<string>('');
  const [acknowledgedFlagIds, setAcknowledgedFlagIds] = useState<readonly string[]>([]);
  const [termsAccepted, setTermsAccepted] = useState<boolean>(false);

  /**
   * Clock captured once after mount. Reading Date.now() during render would make the server and
   * client markup disagree (hydration mismatch) and re-run validation on every keystroke.
   */
  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    setNowMs(Date.now());
  }, []);

  const [requestKey, setRequestKey] = useState<string>(() =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? `req_${crypto.randomUUID()}`
      : `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
  );

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [touchedSubmit, setTouchedSubmit] = useState<boolean>(false);

  /**
   * The server preview is authoritative because it also knows allergies declared on earlier
   * bookings, which this browser session cannot see. Local evaluation is the immediate fallback.
   */
  const [serverFlags, setServerFlags] = useState<readonly SafetyFlag[] | null>(null);
  const [serverAckIds, setServerAckIds] = useState<readonly string[] | null>(null);
  const [previewState, setPreviewState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewNonce, setPreviewNonce] = useState<number>(0);

  // When the caterer changes, reset menu/guest selections to values valid for that caterer.
  useEffect(() => {
    setSelectedItemIds([]);
    setCustomizations({});
    setGuestCount((current) => {
      if (!vendor) return current;
      return Math.min(Math.max(current, vendor.minGuests), vendor.maxGuests);
    });
    setAcknowledgedFlagIds([]);
  }, [vendorId]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedItems = useMemo(
    () => (vendor ? vendor.menuItems.filter((item) => selectedItemIds.includes(item.id)) : []),
    [vendor, selectedItemIds]
  );

  // Mirrors the exact server rule engine so what the client sees equals what the server enforces.
  const safetyReview = useMemo(
    () =>
      evaluateDietarySafety({
        vendorPureVegOnly: vendor?.pureVegOnly ?? false,
        selectedMenuItems: selectedItems,
        hasAllergies,
        declaredAllergens: normalizeAllergenInput(allergens).accepted,
        dietaryPreferences,
        freeTextNotes
      }),
    [vendor, selectedItems, hasAllergies, allergens, dietaryPreferences, freeTextNotes]
  );

  const menuSubtotalPaise = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.perGuestPaise * guestCount, 0),
    [selectedItems, guestCount]
  );

  const quote = useMemo(() => {
    try {
      return calculateQuoteSnapshot({ menuSubtotalPaise, guestCount }, quoteConfig);
    } catch {
      return null;
    }
  }, [menuSubtotalPaise, guestCount, quoteConfig]);

  // Ask the server for the authoritative safety review, debounced to avoid a request per keystroke.
  useEffect(() => {
    const contract = new AbortController();
    const timer = setTimeout(() => {
      setPreviewState('loading');
      setPreviewError(null);
      fetch('/api/v1/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'preview_safety',
          vendorId,
          menuSelections: selectedItemIds.map((id) => ({ menuItemId: id })),
          hasAllergies,
          allergens,
          dietaryPreferences,
          freeTextNotes
        }),
        signal: contract.signal
      })
        .then(async (res) => {
          const data = (await res.json()) as {
            flags?: SafetyFlag[];
            acknowledgementFlagIds?: string[];
            error?: string;
          };
          if (!res.ok || !data.flags || !data.acknowledgementFlagIds) {
            throw new Error(data.error ?? `Safety review unavailable (HTTP ${res.status}).`);
          }
          setServerFlags(data.flags);
          setServerAckIds(data.acknowledgementFlagIds);
          setPreviewState('ready');
        })
        .catch((err: unknown) => {
          if (err instanceof Error && err.name === 'AbortError') return;
          setServerFlags(null);
          setServerAckIds(null);
          setPreviewState('error');
          setPreviewError(err instanceof Error ? err.message : 'Safety review unavailable.');
        });
    }, 400);
    return () => {
      clearTimeout(timer);
      contract.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    vendorId,
    selectedItemIds.join('|'),
    hasAllergies,
    allergens.join('|'),
    dietaryPreferences.join('|'),
    freeTextNotes,
    previewNonce
  ]);

  const displayedFlags = serverFlags ?? safetyReview.flags;
  const blockingAcknowledgementIds = serverAckIds ?? safetyReview.acknowledgementFlagIds;
  const unacknowledged = blockingAcknowledgementIds.filter(
    (id) => !acknowledgedFlagIds.includes(id)
  );

  const normalizedAllergenCount = normalizeAllergenInput(allergens).accepted.length;

  const localErrors = useMemo(() => {
    const errors: Record<string, string> = {};
    if (!vendor) errors['vendorId'] = 'Select a verified pilot caterer.';
    if (!eventDateLocal) {
      errors['eventDateIso'] = 'Choose the event date and time.';
    } else {
      const t = Date.parse(eventDateLocal);
      if (Number.isNaN(t)) errors['eventDateIso'] = 'Enter a valid event date and time.';
      else if (vendor && nowMs !== null) {
        // Mirror the server floor exactly: max(platform 48h, caterer's own lead time). The browser is
        // a convenience, not the enforcement point — the server rejects short notice regardless.
        const requiredHours = Math.max(MIN_ADVANCE_BOOKING_HOURS, vendor.leadTimeHours);
        if (t < nowMs + requiredHours * 3600_000) {
          errors['eventDateIso'] =
            vendor.leadTimeHours > MIN_ADVANCE_BOOKING_HOURS
              ? `This caterer needs ${requiredHours} hours notice.`
              : `CaterCube needs at least ${MIN_ADVANCE_BOOKING_HOURS} hours notice to arrange a confirmed booking.`;
        }
      }
    }
    if (vendor) {
      if (guestCount < vendor.minGuests || guestCount > vendor.maxGuests) {
        errors['guestCount'] = `Choose ${vendor.minGuests}–${vendor.maxGuests} guests for this caterer.`;
      }
    }
    if (venueSummary.trim().length < 6) {
      errors['venueSummary'] = 'Describe the venue so the crew can plan pickup and setup.';
    }
    if (selectedItemIds.length === 0) {
      errors['menuSelections'] = 'Select at least one dish.';
    }
    if (hasAllergies && normalizedAllergenCount === 0) {
      errors['allergens'] = 'Select at least one allergen. Notes alone are not enough.';
    }
    if (unacknowledged.length > 0) {
      errors['safetyAcknowledgement'] =
        'Acknowledge each safety conflict listed below before submitting.';
    }
    if (!termsAccepted) {
      errors['termsAccepted'] = 'Accept the pilot booking terms to submit.';
    }
    return errors;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    vendor,
    nowMs,
    eventDateLocal,
    guestCount,
    venueSummary,
    selectedItemIds,
    hasAllergies,
    normalizedAllergenCount,
    unacknowledged.length,
    termsAccepted
  ]);

  const previewBlocksSubmit = previewState === 'loading' || previewState === 'error';
  const canSubmit =
    Object.keys(localErrors).length === 0 && !submitting && !previewBlocksSubmit;

  const toggleItem = useCallback((itemId: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
    setAcknowledgedFlagIds([]);
  }, []);

  const toggleCustomization = useCallback((itemId: string, option: string) => {
    setCustomizations((prev) => {
      const current = prev[itemId] ?? [];
      const next = current.includes(option)
        ? current.filter((c) => c !== option)
        : [...current, option];
      return { ...prev, [itemId]: next };
    });
  }, []);

  const toggleAllergen = useCallback((label: string) => {
    setAllergens((prev) =>
      prev.includes(label) ? prev.filter((a) => a !== label) : [...prev, label]
    );
    setAcknowledgedFlagIds([]);
  }, []);

  const togglePreference = useCallback((label: string) => {
    setDietaryPreferences((prev) =>
      prev.includes(label) ? prev.filter((p) => p !== label) : [...prev, label]
    );
  }, []);

  const toggleAcknowledgement = useCallback((flagId: string) => {
    setAcknowledgedFlagIds((prev) =>
      prev.includes(flagId) ? prev.filter((id) => id !== flagId) : [...prev, flagId]
    );
  }, []);

  async function submitRequest() {
    setTouchedSubmit(true);
    setServerError(null);
    setFieldErrors({});
    if (!vendor) return;

    const eventDate = new Date(eventDateLocal);
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          vendorId: vendor.id,
          eventDateIso: eventDate.toISOString(),
          guestCount,
          venueSummary,
          city: vendor.city,
          menuSelections: selectedItemIds.map((id) => ({
            menuItemId: id,
            customizations: customizations[id] ?? []
          })),
          hasAllergies,
          allergens,
          dietaryPreferences,
          freeTextNotes,
          acceptedTermsVersion: BOOKING_TERMS_VERSION,
          safetyAcknowledgement: { acknowledgedFlagIds },
          requestKey
        })
      });
      const data = (await res.json()) as {
        booking?: ScopedBookingView;
        error?: string;
        fieldErrors?: Record<string, string>;
        created?: boolean;
      };
      if (!res.ok || !data.booking) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        throw new Error(data.error ?? `Request rejected (HTTP ${res.status}).`);
      }
      onCreated(data.booking);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Booking request failed.');
      // A new idempotency key keeps a retry from reusing a key the server may have consumed.
      if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
        setRequestKey(`req_${crypto.randomUUID()}`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const visibleErrors = touchedSubmit ? { ...fieldErrors } : {};
  for (const [key, value] of Object.entries(localErrors)) {
    if (!visibleErrors[key]) visibleErrors[key] = value;
  }

  if (vendors.length === 0) {
    return (
      <section className="cc-card" aria-labelledby="no-vendors-heading">
        <h2 id="no-vendors-heading" style={{ fontSize: '1.1rem', fontWeight: 700 }}>
          No verified caterers available yet
        </h2>
        <p style={{ color: 'var(--cc-text-secondary)', marginTop: '8px' }}>
          Booking is only open to caterers whose verification evidence has been recorded by
          operations. Ask your operations contact to complete partner onboarding, then try again.
        </p>
        <button type="button" className="cc-btn cc-btn-secondary" style={{ marginTop: '14px' }} onClick={onCancel}>
          Back to bookings
        </button>
      </section>
    );
  }

  return (
    <form
      aria-labelledby="new-request-heading"
      onSubmit={(e) => {
        e.preventDefault();
        void submitRequest();
      }}
      style={{ display: 'grid', gap: '16px' }}
      noValidate
    >
      <div className="cc-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <h2 id="new-request-heading" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
              New catering request
            </h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--cc-text-secondary)', marginTop: '4px' }}>
              Requesting as {principal.name}. Prices are calculated on the server from the caterer
              menu and pilot rates — anything shown here is indicative until the request is
              submitted.
            </p>
          </div>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
        </div>
      </div>

      {serverError ? (
        <div role="alert" className="cc-alert cc-alert-danger">
          <strong>Request not submitted:</strong> {serverError}
          <div style={{ fontSize: '0.84rem', marginTop: '4px' }}>
            Nothing was booked. Correct the highlighted fields and submit again — your draft is
            kept.
          </div>
        </div>
      ) : null}

      {/* Step 1 — Caterer & event */}
      <section className="cc-card" aria-labelledby="step-event-heading">
        <h3 id="step-event-heading" className="cc-step-heading">
          1 · Event &amp; caterer
        </h3>

        <div style={{ display: 'grid', gap: '14px' }}>
          <fieldset className="cc-fieldset">
            <legend className="cc-legend">Verified pilot caterer</legend>
            <div style={{ display: 'grid', gap: '8px' }}>
              {vendors.map((v) => {
                const checked = v.id === vendorId;
                return (
                  <label
                    key={v.id}
                    className={`cc-radio-card${checked ? ' cc-radio-card--selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="vendor"
                      value={v.id}
                      checked={checked}
                      onChange={() => setVendorId(v.id)}
                      style={{ marginTop: '3px' }}
                    />
                    <span>
                      <span style={{ fontWeight: 700, display: 'block' }}>{v.displayName}</span>
                      <span className="cc-muted">
                        {v.cuisines.join(' · ')} · {v.minGuests}–{v.maxGuests} guests ·{' '}
                        {v.leadTimeHours}h notice · {v.pureVegOnly ? 'Pure vegetarian kitchen' : 'Veg & non-veg'}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
            {visibleErrors['vendorId'] ? <FieldError text={visibleErrors['vendorId']} /> : null}
          </fieldset>

          <div className="cc-form-grid">
            <label className="cc-label">
              Event date &amp; time
              <input
                type="datetime-local"
                className="cc-input"
                value={eventDateLocal}
                onChange={(e) => setEventDateLocal(e.target.value)}
                aria-invalid={Boolean(visibleErrors['eventDateIso'])}
                aria-describedby={visibleErrors['eventDateIso'] ? 'err-eventDate' : 'hint-eventDate'}
                required
              />
              <span id="hint-eventDate" className="cc-hint">
                Needs at least{' '}
                {vendor ? Math.max(MIN_ADVANCE_BOOKING_HOURS, vendor.leadTimeHours) : MIN_ADVANCE_BOOKING_HOURS}{' '}
                hours notice.
              </span>
              {visibleErrors['eventDateIso'] ? (
                <FieldError id="err-eventDate" text={visibleErrors['eventDateIso']} />
              ) : null}
            </label>

            <label className="cc-label">
              Guests
              <input
                type="number"
                inputMode="numeric"
                className="cc-input"
                min={vendor?.minGuests ?? 1}
                max={vendor?.maxGuests ?? 500}
                step={1}
                value={Number.isFinite(guestCount) ? guestCount : ''}
                onChange={(e) => {
                  setGuestCount(Number.parseInt(e.target.value, 10));
                  setAcknowledgedFlagIds([]);
                }}
                aria-invalid={Boolean(visibleErrors['guestCount'])}
                required
              />
              <span className="cc-hint">
                {vendor ? `Range ${vendor.minGuests}–${vendor.maxGuests} guests` : 'Choose a caterer first'}
              </span>
              {visibleErrors['guestCount'] ? <FieldError text={visibleErrors['guestCount']} /> : null}
            </label>
          </div>

          <label className="cc-label">
            Venue (building, area, landmark)
            <input
              type="text"
              className="cc-input"
              value={venueSummary}
              maxLength={MAX_EVENT_DESCRIPTION}
              onChange={(e) => setVenueSummary(e.target.value)}
              placeholder="e.g. Hall B, community club courtyard, off MG Road"
              aria-invalid={Boolean(visibleErrors['venueSummary'])}
              required
            />
            <span className="cc-hint">
              The caterer only sees the city and a CaterCube pickup note — exact venue stays with the
              CaterCube crew.
            </span>
            {visibleErrors['venueSummary'] ? (
              <FieldError text={visibleErrors['venueSummary']} />
            ) : null}
          </label>
        </div>
      </section>

      {/* Step 2 — Menu */}
      <section className="cc-card" aria-labelledby="step-menu-heading">
        <h3 id="step-menu-heading" className="cc-step-heading">
          2 · Menu selection
        </h3>
        <p className="cc-muted" style={{ marginBottom: '12px' }}>
          Choose the dishes for this event. Allergens listed are the caterer&apos;s own declarations.
        </p>
        <fieldset className="cc-fieldset" style={{ border: 'none', padding: 0 }}>
          <legend className="cc-sr-only">Menu dishes</legend>
          <div style={{ display: 'grid', gap: '10px' }}>
            {(vendor?.menuItems ?? []).map((item) => {
              const checked = selectedItemIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={`cc-dish${checked ? ' cc-dish--selected' : ''}`}
                >
                  <label className="cc-checkbox-row">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleItem(item.id)}
                    />
                    <span>
                      <span style={{ fontWeight: 700 }}>{item.name}</span>
                      <span className="cc-muted" style={{ display: 'block' }}>
                        {item.category} · {item.dietaryType.replace('_', ' ')} ·{' '}
                        {formatInrFromPaise(item.perGuestPaise)}/guest
                      </span>
                      <span className="cc-muted" style={{ display: 'block', fontSize: '0.8rem' }}>
                        Declares: {item.declaredAllergens.join(', ') || 'no listed allergens'}
                      </span>
                    </span>
                  </label>
                  {checked && item.customizationOptions.length > 0 ? (
                    <div className="cc-customizations" role="group" aria-label={`Customizations for ${item.name}`}>
                      {item.customizationOptions.map((option) => (
                        <label key={option} className="cc-chip">
                          <input
                            type="checkbox"
                            checked={(customizations[item.id] ?? []).includes(option)}
                            onChange={() => toggleCustomization(item.id, option)}
                          />
                          <span>{option}</span>
                        </label>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </fieldset>
        {visibleErrors['menuSelections'] ? <FieldError text={visibleErrors['menuSelections']} /> : null}
      </section>

      {/* Step 3 — Dietary & allergy safety */}
      <section className="cc-card cc-card--safety" aria-labelledby="step-safety-heading">
        <h3 id="step-safety-heading" className="cc-step-heading">
          3 · Dietary &amp; allergy safety
        </h3>
        <p className="cc-muted" style={{ marginBottom: '12px' }}>
          This is safety-critical information. The caterer must acknowledge it before accepting, and
          the serving crew must read it before serving.
        </p>

        <label className="cc-switch-row">
          <input
            type="checkbox"
            checked={hasAllergies}
            onChange={(e) => {
              setHasAllergies(e.target.checked);
              if (!e.target.checked) setAllergens([]);
              setAcknowledgedFlagIds([]);
            }}
          />
          <span>
            <strong>Someone is allergic to one or more foods</strong>
            <span className="cc-muted" style={{ display: 'block' }}>
              A doctor-diagnosed allergy — not a dislike or a religious preference.
            </span>
          </span>
        </label>

        {hasAllergies ? (
          <fieldset className="cc-fieldset" style={{ marginTop: '12px' }}>
            <legend className="cc-legend">Declared allergens (required)</legend>
            <div className="cc-chip-grid">
              {ALL_ALLERGENS.map((label) => (
                <label
                  key={label}
                  className={`cc-chip${allergens.includes(label) ? ' cc-chip--selected' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={allergens.includes(label)}
                    onChange={() => toggleAllergen(label)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            {visibleErrors['allergens'] ? <FieldError text={visibleErrors['allergens']} /> : null}
            {visibleErrors['hasAllergies'] ? <FieldError text={visibleErrors['hasAllergies']} /> : null}
          </fieldset>
        ) : null}

        <fieldset className="cc-fieldset" style={{ marginTop: '12px' }}>
          <legend className="cc-legend">Dietary preferences (optional)</legend>
          <div className="cc-chip-grid">
            {DIETARY_PREFERENCES.map((label) => (
              <label
                key={label}
                className={`cc-chip${dietaryPreferences.includes(label) ? ' cc-chip--selected' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={dietaryPreferences.includes(label)}
                  onChange={() => togglePreference(label)}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="cc-label" style={{ marginTop: '12px' }}>
          Safety notes for the caterer &amp; crew (optional)
          <textarea
            className="cc-input"
            rows={3}
            maxLength={MAX_SAFETY_NOTES}
            value={freeTextNotes}
            onChange={(e) => {
              setFreeTextNotes(e.target.value);
              setAcknowledgedFlagIds([]);
            }}
            placeholder="e.g. Severe peanut allergy for one guest; keep serving spoons separate."
            aria-invalid={Boolean(visibleErrors['freeTextNotes'])}
          />
          <span className="cc-hint">
            {freeTextNotes.length}/{MAX_SAFETY_NOTES} characters. Notes support the declared
            allergens but never replace them.
          </span>
          {visibleErrors['freeTextNotes'] ? <FieldError text={visibleErrors['freeTextNotes']} /> : null}
        </label>

        {previewState === 'error' ? (
          <div className="cc-alert cc-alert-danger" role="alert" style={{ marginTop: '14px' }}>
            <strong>Safety review could not be confirmed by the server:</strong> {previewError}
            <div style={{ fontSize: '0.84rem', marginTop: '4px' }}>
              Submission stays blocked until the review succeeds, so no allergy conflict can be
              skipped by a network failure.
            </div>
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              style={{ marginTop: '8px' }}
              onClick={() => setPreviewNonce((n) => n + 1)}
            >
              Retry safety review
            </button>
          </div>
        ) : null}

        {displayedFlags.length > 0 ? (
          <div className="cc-safety-review" role="region" aria-label="Safety review" aria-busy={previewState === 'loading'}>
            <h4 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '8px' }}>
              Safety review ({displayedFlags.length}){' '}
              <span className="cc-hint" style={{ display: 'inline', fontWeight: 400 }}>
                {previewState === 'loading'
                  ? '· re-checking with the server…'
                  : previewState === 'ready'
                    ? '· confirmed by the server'
                    : '· local check'}
              </span>
            </h4>
            <ul className="cc-flag-list">
              {displayedFlags.map((flag) => (
                <SafetyFlagRow
                  key={flag.id}
                  flag={flag}
                  acknowledged={acknowledgedFlagIds.includes(flag.id)}
                  onToggle={() => toggleAcknowledgement(flag.id)}
                />
              ))}
            </ul>
            {visibleErrors['safetyAcknowledgement'] ? (
              <FieldError text={visibleErrors['safetyAcknowledgement']} />
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Step 4 — Indicative quote */}
      <section className="cc-card" aria-labelledby="step-quote-heading">
        <h3 id="step-quote-heading" className="cc-step-heading">
          4 · Indicative quote
        </h3>
        {quote ? (
          <div className="cc-quote">
            <QuoteRow label="Partner caterer menu" value={formatInrFromPaise(quote.menuSubtotalPaise)} />
            <QuoteRow label="CaterCube pickup & logistics" value={formatInrFromPaise(quote.logisticsPaise)} />
            <QuoteRow
              label={`CaterCube serving team (${guestCount} guests)`}
              value={formatInrFromPaise(quote.servingTeamPaise)}
            />
            <QuoteRow label="Plates, chafing dishes & utensils" value={formatInrFromPaise(quote.equipmentPaise)} />
            <QuoteRow label="Configurable tax (sandbox rate)" value={formatInrFromPaise(quote.taxPaise)} />
            <div className="cc-quote-total">
              <span>Total estimate</span>
              <span>{formatInrFromPaise(quote.clientTotalPaise)}</span>
            </div>
            <p className="cc-hint" style={{ marginTop: '8px' }}>
              {quote.isConfiguredRateNotice}
            </p>
          </div>
        ) : (
          <p className="cc-muted">Select dishes and guests to see an indicative quote.</p>
        )}
      </section>

      {/* Step 5 — Terms & submit */}
      <section className="cc-card" aria-labelledby="step-submit-heading">
        <h3 id="step-submit-heading" className="cc-step-heading">
          5 · Review &amp; submit
        </h3>
        <label className="cc-switch-row">
          <input
            type="checkbox"
            checked={termsAccepted}
            onChange={(e) => setTermsAccepted(e.target.checked)}
            aria-invalid={Boolean(visibleErrors['termsAccepted'])}
          />
          <span>
            <strong>I accept the pilot booking terms (v{BOOKING_TERMS_VERSION})</strong>
            <span className="cc-muted" style={{ display: 'block' }}>
              {BOOKING_TERMS_TEXT}
            </span>
          </span>
        </label>
        {visibleErrors['termsAccepted'] ? <FieldError text={visibleErrors['termsAccepted']} /> : null}

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '14px' }}>
          <button type="submit" className="cc-btn" disabled={!canSubmit} aria-busy={submitting}>
            {submitting ? 'Submitting request…' : 'Submit catering request'}
          </button>
          <button type="button" className="cc-btn cc-btn-secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
        </div>
        {!canSubmit && !submitting ? (
          <p className="cc-hint" style={{ marginTop: '8px' }}>
            {previewState === 'loading'
              ? 'Waiting for the server safety review…'
              : previewState === 'error'
                ? 'The server safety review must succeed before this request can be submitted.'
                : `${Object.keys(localErrors).length} item(s) still need attention before the request can be submitted.`}
          </p>
        ) : null}
      </section>
    </form>
  );
}

function FieldError({ id, text }: { id?: string; text: string }) {
  return (
    <span id={id} role="alert" className="cc-field-error">
      {text}
    </span>
  );
}

function QuoteRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="cc-quote-row">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

function SafetyFlagRow({
  flag,
  acknowledged,
  onToggle
}: {
  flag: SafetyFlag;
  acknowledged: boolean;
  onToggle: () => void;
}) {
  const toneClass =
    flag.severity === 'critical'
      ? 'cc-flag cc-flag--critical'
      : flag.severity === 'attention'
        ? 'cc-flag cc-flag--attention'
        : 'cc-flag cc-flag--info';

  return (
    <li className={toneClass}>
      <div>
        <div className="cc-flag-title">
          <span className="cc-flag-badge">{flag.severity}</span>
          <code style={{ fontSize: '0.74rem' }}>{flag.code}</code>
        </div>
        <p style={{ fontSize: '0.88rem', marginTop: '4px' }}>{flag.message}</p>
      </div>
      {flag.requiresClientAcknowledgement ? (
        <label className="cc-checkbox-row" style={{ marginTop: '8px' }}>
          <input type="checkbox" checked={acknowledged} onChange={onToggle} />
          <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
            I have read and understand this conflict
          </span>
        </label>
      ) : (
        <p className="cc-hint" style={{ marginTop: '6px' }}>
          Information only — no action required.
        </p>
      )}
    </li>
  );
}
