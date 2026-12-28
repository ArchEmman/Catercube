'use client';

import { useCallback, useEffect, useState } from 'react';
import EscalationQueue from '@/components/EscalationQueue';
import NewBookingRequest from '@/components/NewBookingRequest';
import {
  describeOrderConfirmation,
  describePaymentStatus,
  describeVendorResponseSlaState,
  formatInrFromPaise,
  isBookingConfirmedForCustomer,
  type AuditEvent,
  type BookingStatus,
  type Principal,
  type ScopedBookingView,
  type StageCheckpoint,
  type VendorCatalogRecord,
  type VendorVerificationStatus
} from '@catercube/core';

type ActiveTab = 'bookings' | 'vendors' | 'new_request' | 'escalations';

interface SessionResponse {
  authenticated: boolean;
  principal: Principal | null;
  availableSandboxPrincipals: readonly Principal[];
}

interface QuoteConfigResponse {
  logisticsBasePaise: number;
  perGuestServicePaise: number;
  equipmentRentalPaise: number;
  taxRateBps: number;
  depositRateBps: number;
  internalVendorCommissionBps: number;
}

interface WorkspaceResponse {
  principal: Principal;
  bookings: readonly ScopedBookingView[];
  vendors: readonly VendorCatalogRecord[];
  quoteConfig?: QuoteConfigResponse;
  error?: string;
}

function money(paise: number | undefined): string {
  return paise === undefined ? 'Not shared with this role' : formatInrFromPaise(paise);
}

const ROLE_LABELS: Record<Principal['role'], string> = {
  admin: 'Internal Operations Admin',
  supervisor: 'Field Supervisor',
  field_worker: 'Field Pickup & Serving Crew',
  vendor: 'Partner Caterer',
  client: 'Event Host (Client)'
};

export default function OperationsConsolePage() {
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const [principal, setPrincipal] = useState<Principal | null>(null);
  const [availablePrincipals, setAvailablePrincipals] = useState<readonly Principal[]>([]);
  const [bookings, setBookings] = useState<readonly ScopedBookingView[]>([]);
  const [vendors, setVendors] = useState<readonly VendorCatalogRecord[]>([]);
  const [quoteConfig, setQuoteConfig] = useState<QuoteConfigResponse | null>(null);
  const [createdNotice, setCreatedNotice] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('bookings');
  const [selectedBookingId, setSelectedBookingId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Action form inputs
  const [actionNote, setActionNote] = useState<string>('');
  const [assignCrewId, setAssignCrewId] = useState<string>('demo_fw_1');
  const [assignSupervisorId, setAssignSupervisorId] = useState<string>('demo_sup_1');
  const [assignVehicle, setAssignVehicle] = useState<string>('CC-VAN-04 (Insulated)');
  const [platesReturned, setPlatesReturned] = useState<string>('100');
  const [dishesReturned, setDishesReturned] = useState<string>('8');
  const [utensilsReturned, setUtensilsReturned] = useState<string>('16');
  const [vendorVerifyNote, setVendorVerifyNote] = useState<string>('');

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const sessRes = await fetch('/api/v1/session', { cache: 'no-store' });
      if (!sessRes.ok) {
        throw new Error(`Session check failed (HTTP ${sessRes.status}).`);
      }
      const sessData = (await sessRes.json()) as SessionResponse;
      setAvailablePrincipals(sessData.availableSandboxPrincipals);
      setPrincipal(sessData.principal);

      if (!sessData.authenticated || !sessData.principal) {
        setBookings([]);
        setVendors([]);
        setLoading(false);
        return;
      }

      const wsRes = await fetch('/api/v1/bookings', { cache: 'no-store' });
      const wsData = (await wsRes.json()) as WorkspaceResponse;
      if (!wsRes.ok) {
        throw new Error(wsData.error ?? `Failed to load bookings (HTTP ${wsRes.status}).`);
      }
      setBookings(wsData.bookings);
      setVendors(wsData.vendors);
      setQuoteConfig(wsData.quoteConfig ?? null);
      setSelectedBookingId((prev) =>
        wsData.bookings.some((b) => b.id === prev) ? prev : (wsData.bookings[0]?.id ?? '')
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Network error while loading CaterCube Operations Console.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  async function handleSignIn(principalId: string) {
    setSubmitting(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch('/api/v1/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ principalId })
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? 'Failed to establish sandbox session.');
      }
      await loadWorkspace();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    setSubmitting(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      await fetch('/api/v1/session', { method: 'DELETE' });
      await loadWorkspace();
    } catch {
      setErrorMsg('Failed to clear session.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetFixtures() {
    setSubmitting(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch('/api/v1/sandbox/reset', {
        method: 'POST'
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? 'Reset denied.');
      }
      setFeedbackMsg('Sandbox fixtures restored to initial baseline.');
      await loadWorkspace();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function runBookingCommand(bookingId: string, body: Record<string, unknown>, successText: string) {
    setSubmitting(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/v1/bookings/${encodeURIComponent(bookingId)}/actions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = (await res.json()) as { booking?: ScopedBookingView; error?: string };
      if (!res.ok || !data.booking) {
        throw new Error(data.error ?? `Command rejected (HTTP ${res.status}).`);
      }
      setActionNote('');
      setFeedbackMsg(successText);
      await loadWorkspace();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVendorVerification(
    vendorId: string,
    verificationStatus: VendorVerificationStatus,
    defaultEvidence: string
  ) {
    setSubmitting(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/v1/vendors/${encodeURIComponent(vendorId)}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verificationStatus,
          verificationEvidenceNote: vendorVerifyNote.trim() || defaultEvidence
        })
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? `Verification update rejected (HTTP ${res.status}).`);
      }
      setVendorVerifyNote('');
      setFeedbackMsg(`Updated vendor ${vendorId} status to ${verificationStatus}.`);
      await loadWorkspace();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Vendor verification update failed.');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredBookings = bookings.filter((b) =>
    statusFilter === 'ALL' ? true : b.status === statusFilter
  );
  const selected =
    filteredBookings.find((b) => b.id === selectedBookingId) ?? filteredBookings[0] ?? null;

  useEffect(() => {
    if (selected) {
      setPlatesReturned(String(selected.equipment.platesSent));
      setDishesReturned(String(selected.equipment.chafingDishesSent));
      setUtensilsReturned(String(selected.equipment.servingUtensilsSent));
    }
  }, [selected?.id]);

  return (
    <div className="cc-shell">
      {/* Top Bar */}
      <header className="cc-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <img
            src="/brand/catercube-icon.png"
            alt="CaterCube logo mark"
            width={38}
            height={38}
            style={{ borderRadius: '8px', flexShrink: 0 }}
          />
          <div>
            <div style={{ fontWeight: 700, fontSize: '1.05rem', letterSpacing: '-0.01em' }}>
              CaterCube Operations &amp; Role Sandbox
            </div>
            <div style={{ fontSize: '0.78rem', opacity: 0.82 }}>
              Authenticated Internal Console · India Catering Loop · No Indexing
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span
            className="cc-badge"
            style={{
              backgroundColor: 'var(--cc-accent-warn-bg)',
              color: 'var(--cc-accent-warn)'
            }}
          >
            SANDBOX FIXTURES · NO LIVE PAYMENTS
          </span>
          {principal ? (
            <>
              <span style={{ fontSize: '0.84rem' }}>
                Signed in: <strong>{principal.name}</strong> ({principal.role})
              </span>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={submitting}
                className="cc-btn cc-btn-secondary"
                style={{ minHeight: '36px', padding: '6px 12px', fontSize: '0.82rem' }}
              >
                Sign out / Switch role
              </button>
            </>
          ) : null}
        </div>
      </header>

      <main className="cc-container">
        {/* Global Error / Feedback Banners */}
        {errorMsg ? (
          <div
            role="alert"
            style={{
              backgroundColor: 'var(--cc-accent-danger-bg)',
              color: 'var(--cc-accent-danger)',
              border: '1px solid var(--cc-accent-danger)',
              borderRadius: 'var(--cc-radius-md)',
              padding: '12px 16px',
              marginBottom: '16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              flexWrap: 'wrap'
            }}
          >
            <span>
              <strong>Action blocked / error:</strong> {errorMsg}
            </span>
            <button
              type="button"
              className="cc-btn cc-btn-secondary"
              style={{ minHeight: '36px', padding: '4px 12px', fontSize: '0.82rem' }}
              onClick={() => void loadWorkspace()}
            >
              Retry sync
            </button>
          </div>
        ) : null}

        {feedbackMsg ? (
          <div
            role="status"
            style={{
              backgroundColor: 'var(--cc-accent-safe-bg)',
              color: 'var(--cc-accent-safe)',
              border: '1px solid var(--cc-accent-safe)',
              borderRadius: 'var(--cc-radius-md)',
              padding: '12px 16px',
              marginBottom: '16px',
              fontSize: '0.9rem',
              fontWeight: 600
            }}
          >
            {feedbackMsg}
          </div>
        ) : null}

        {/* Loading State */}
        {loading ? (
          <section className="cc-card" aria-busy="true">
            <h1 style={{ fontSize: '1.1rem', marginBottom: '8px' }}>
              Verifying operator session &amp; loading authorized bookings…
            </h1>
            <p style={{ color: 'var(--cc-text-secondary)', fontSize: '0.9rem' }}>
              Checking HttpOnly signed session cookie and server-side access boundaries.
            </p>
          </section>
        ) : !principal ? (
          /* Unauthenticated Gate */
          <section
            className="cc-card"
            aria-labelledby="auth-gate-heading"
            style={{ maxWidth: '760px', margin: '24px auto' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px' }}>
              <img
                src="/brand/catercube-logo.png"
                alt="CaterCube"
                width={64}
                height={80}
                style={{ borderRadius: '10px', objectFit: 'cover' }}
              />
              <div>
                <h1 id="auth-gate-heading" style={{ fontSize: '1.3rem', fontWeight: 700 }}>
                  Sign in to CaterCube Operations Sandbox
                </h1>
                <p style={{ color: 'var(--cc-text-secondary)', fontSize: '0.92rem' }}>
                  Unauthenticated access to `/api/v1/bookings` is blocked (HTTP 401). Choose a
                  synthetic principal below to verify server-enforced authorization, allergy
                  acknowledgments, equipment checklists, and least-privilege redaction.
                </p>
              </div>
            </div>

            <div
              style={{
                backgroundColor: 'var(--cc-bg-subtle)',
                borderRadius: 'var(--cc-radius-md)',
                padding: '12px 14px',
                marginBottom: '18px',
                fontSize: '0.84rem',
                color: 'var(--cc-text-secondary)'
              }}
            >
              <strong>Provider notice:</strong> Production OTP/SSO identity provider for India is
              not yet contracted (`D-007`). This pilot gate issues a server-signed HMAC `HttpOnly`
              cookie strictly for synthetic principals.
            </div>

            <div style={{ display: 'grid', gap: '10px' }}>
              {availablePrincipals.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSignIn(p.id)}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '8px',
                    textAlign: 'left',
                    padding: '14px 16px',
                    minHeight: '54px',
                    borderRadius: 'var(--cc-radius-md)',
                    border: '1px solid var(--cc-border)',
                    backgroundColor: 'var(--cc-bg-surface)',
                    cursor: 'pointer'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{p.name}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--cc-text-secondary)' }}>
                      {ROLE_LABELS[p.role]} · ID: <code>{p.id}</code>
                    </div>
                  </div>
                  <span
                    className="cc-badge"
                    style={{
                      backgroundColor: 'var(--cc-bg-brand)',
                      color: 'var(--cc-text-on-brand)'
                    }}
                  >
                    Enter as {p.role}
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : (
          /* Authenticated Workspace */
          <>
            {/* Navigation & Utility Bar */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
                marginBottom: '20px'
              }}
            >
              <nav aria-label="Console sections" style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setActiveTab('bookings')}
                  className={activeTab === 'bookings' ? 'cc-btn' : 'cc-btn cc-btn-secondary'}
                >
                  Bookings &amp; Field Stages ({bookings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('vendors')}
                  className={activeTab === 'vendors' ? 'cc-btn' : 'cc-btn cc-btn-secondary'}
                >
                  Partner Caterers &amp; Verification ({vendors.length})
                </button>
                {principal.role === 'admin' ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('escalations')}
                    className={activeTab === 'escalations' ? 'cc-btn' : 'cc-btn cc-btn-secondary'}
                  >
                    Caterer Response Queue
                  </button>
                ) : null}
                {principal.role === 'client' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCreatedNotice(null);
                      setActiveTab('new_request');
                    }}
                    className={activeTab === 'new_request' ? 'cc-btn' : 'cc-btn cc-btn-secondary'}
                  >
                    + New event request
                  </button>
                ) : null}
              </nav>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => void loadWorkspace()}
                  disabled={submitting}
                  className="cc-btn cc-btn-secondary"
                >
                  Refresh state
                </button>
                {principal.role === 'admin' ? (
                  <button
                    type="button"
                    onClick={() => void handleResetFixtures()}
                    disabled={submitting}
                    className="cc-btn cc-btn-secondary"
                  >
                    Reset demo fixtures
                  </button>
                ) : null}
              </div>
            </div>

            {activeTab === 'escalations' ? (
              <EscalationQueue
                onOpenBooking={(bookingId) => {
                  setSelectedBookingId(bookingId);
                  setStatusFilter('ALL');
                  setActiveTab('bookings');
                }}
              />
            ) : activeTab === 'new_request' ? (
              createdNotice ? (
                <section className="cc-card" role="status" aria-live="polite">
                  <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Request submitted</h2>
                  <p style={{ marginTop: '6px', color: 'var(--cc-text-secondary)' }}>
                    {createdNotice}
                  </p>
                  <button
                    type="button"
                    className="cc-btn"
                    style={{ marginTop: '14px' }}
                    onClick={() => {
                      setCreatedNotice(null);
                      setActiveTab('bookings');
                    }}
                  >
                    View the request and safety brief
                  </button>
                </section>
              ) : principal.role === 'client' && quoteConfig ? (
                <NewBookingRequest
                  principal={principal}
                  vendors={vendors}
                  quoteConfig={quoteConfig}
                  onCreated={(booking) => {
                    setCreatedNotice(
                      `${booking.id} was created for ${booking.guestCount} guests and is waiting for the caterer to acknowledge the safety brief and accept.`
                    );
                    setSelectedBookingId(booking.id);
                    setStatusFilter('ALL');
                    void loadWorkspace();
                  }}
                  onCancel={() => setActiveTab('bookings')}
                />
              ) : (
                <section className="cc-card">
                  <h2 style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                    Booking creation is a client action
                  </h2>
                  <p style={{ color: 'var(--cc-text-secondary)', marginTop: '6px' }}>
                    Sign in as an event host to create a request. Server authorization enforces this
                    even if the screen were reached another way.
                  </p>
                </section>
              )
            ) : activeTab === 'vendors' ? (
              <section aria-label="Vendor Verification Directory" style={{ display: 'grid', gap: '16px' }}>
                {vendors.length === 0 ? (
                  <div className="cc-card">
                    <h2 style={{ fontSize: '1.05rem', marginBottom: '6px' }}>
                      No vendor records visible for your role
                    </h2>
                    <p style={{ color: 'var(--cc-text-secondary)', fontSize: '0.9rem' }}>
                      Partner caterer profiles are scoped by ownership or verified pilot status.
                    </p>
                  </div>
                ) : (
                  vendors.map((v) => {
                    const isVerified = v.verificationStatus === 'VERIFIED_PILOT_PARTNER';
                    return (
                      <article key={v.id} className="cc-card">
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            flexWrap: 'wrap',
                            gap: '10px',
                            marginBottom: '10px'
                          }}
                        >
                          <div>
                            <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>{v.displayName}</h2>
                            <div style={{ fontSize: '0.85rem', color: 'var(--cc-text-secondary)' }}>
                              {v.city} · Capacity {v.minGuests}–{v.maxGuests} guests · Lead time{' '}
                              {v.leadTimeHours}h · {v.cuisines.join(', ')}
                            </div>
                          </div>
                          <span
                            className="cc-badge"
                            style={{
                              backgroundColor: isVerified
                                ? 'var(--cc-accent-safe-bg)'
                                : 'var(--cc-accent-warn-bg)',
                              color: isVerified
                                ? 'var(--cc-accent-safe)'
                                : 'var(--cc-accent-warn)'
                            }}
                          >
                            {v.verificationStatus}
                          </span>
                        </div>

                        <p style={{ fontSize: '0.88rem', marginBottom: '12px' }}>
                          <strong>Verification evidence record:</strong> {v.verificationEvidenceNote}
                        </p>

                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                            gap: '10px',
                            marginBottom: principal.role === 'admin' ? '16px' : '0'
                          }}
                        >
                          {v.menuItems.map((item) => (
                            <div
                              key={item.id}
                              style={{
                                padding: '10px 12px',
                                borderRadius: 'var(--cc-radius-sm)',
                                backgroundColor: 'var(--cc-bg-subtle)',
                                fontSize: '0.84rem'
                              }}
                            >
                              <div style={{ fontWeight: 600 }}>{item.name}</div>
                              <div style={{ color: 'var(--cc-text-secondary)' }}>
                                {item.category} · {formatInrFromPaise(item.perGuestPaise)}/guest
                              </div>
                              <div style={{ fontSize: '0.78rem', marginTop: '4px' }}>
                                Allergens: {item.declaredAllergens.join(', ') || 'None'}
                              </div>
                            </div>
                          ))}
                        </div>

                        {principal.role === 'admin' ? (
                          <div
                            style={{
                              borderTop: '1px solid var(--cc-border)',
                              paddingTop: '14px',
                              display: 'grid',
                              gap: '10px'
                            }}
                          >
                            <label style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                              Admin verification audit note (required before status change)
                              <input
                                type="text"
                                className="cc-input"
                                style={{ marginTop: '6px' }}
                                value={vendorVerifyNote}
                                onChange={(e) => setVendorVerifyNote(e.target.value)}
                                placeholder="e.g., Inspected synthetic FSSAI & kitchen hygiene checklist"
                              />
                            </label>
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                disabled={submitting}
                                className="cc-btn"
                                onClick={() =>
                                  void handleVendorVerification(
                                    v.id,
                                    'VERIFIED_PILOT_PARTNER',
                                    'Admin verified synthetic FSSAI & kitchen checklist in sandbox.'
                                  )
                                }
                              >
                                Mark Verified Pilot Partner
                              </button>
                              <button
                                type="button"
                                disabled={submitting}
                                className="cc-btn cc-btn-secondary"
                                onClick={() =>
                                  void handleVendorVerification(
                                    v.id,
                                    'DOCUMENTS_UNDER_REVIEW',
                                    'Moved back to document review queue.'
                                  )
                                }
                              >
                                Set Documents Under Review
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </article>
                    );
                  })
                )}
              </section>
            ) : (
              <div className="cc-workspace-grid">
                {/* Left Column: Authorized Booking Queue */}
                <section className="cc-card" aria-label="Authorized Booking Queue">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                      marginBottom: '12px'
                    }}
                  >
                    <h1 style={{ fontSize: '1rem', fontWeight: 700 }}>
                      Authorized Queue ({filteredBookings.length})
                    </h1>
                    <label style={{ fontSize: '0.8rem' }}>
                      <span style={{ marginRight: '6px' }}>Filter:</span>
                      <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        style={{
                          padding: '4px 8px',
                          borderRadius: '6px',
                          border: '1px solid var(--cc-border)'
                        }}
                      >
                        <option value="ALL">All statuses</option>
                        <option value="REQUESTED">REQUESTED</option>
                        <option value="VENDOR_ACCEPTED">VENDOR_ACCEPTED</option>
                        <option value="OPERATIONS_ASSIGNED">OPERATIONS_ASSIGNED</option>
                        <option value="PICKUP_COMPLETED">PICKUP_COMPLETED</option>
                        <option value="ARRIVED_AT_VENUE">ARRIVED_AT_VENUE</option>
                        <option value="SERVING_STARTED">SERVING_STARTED</option>
                        <option value="EQUIPMENT_RETURNED">EQUIPMENT_RETURNED</option>
                        <option value="CLOSED">CLOSED</option>
                      </select>
                    </label>
                  </div>

                  {filteredBookings.length === 0 ? (
                    <div
                      style={{
                        padding: '16px',
                        borderRadius: 'var(--cc-radius-md)',
                        backgroundColor: 'var(--cc-bg-subtle)',
                        fontSize: '0.88rem',
                        color: 'var(--cc-text-secondary)'
                      }}
                    >
                      No bookings match this filter or role assignment. Server-side least-privilege
                      filtering hides unassigned orders.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {filteredBookings.map((booking) => {
                        const isSelected = booking.id === selected?.id;
                        return (
                          <button
                            key={booking.id}
                            type="button"
                            onClick={() => setSelectedBookingId(booking.id)}
                            style={{
                              textAlign: 'left',
                              padding: '12px 14px',
                              minHeight: '64px',
                              borderRadius: 'var(--cc-radius-md)',
                              border: isSelected
                                ? '2px solid var(--cc-border-strong)'
                                : '1px solid var(--cc-border)',
                              backgroundColor: isSelected
                                ? 'var(--cc-bg-subtle)'
                                : 'var(--cc-bg-surface)',
                              cursor: 'pointer'
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '6px',
                                marginBottom: '4px'
                              }}
                            >
                              <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                                {booking.id}
                              </span>
                              <span
                                className="cc-badge"
                                style={{
                                  backgroundColor: '#eae6dc',
                                  color: 'var(--cc-text-primary)'
                                }}
                              >
                                {booking.status}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.82rem', color: 'var(--cc-text-secondary)' }}>
                              {booking.guestCount} guests · {booking.venueSummary}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Right Column: Booking Detail & Role-Scoped Workflow Controls */}
                {selected ? (
                  <section aria-label="Booking Inspector" style={{ display: 'grid', gap: '16px' }}>
                    {/* 1. Header & Stage Controls */}
                    <div className="cc-card">
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          flexWrap: 'wrap',
                          gap: '10px',
                          marginBottom: '12px'
                        }}
                      >
                        <div>
                          <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                            {selected.id} · {selected.guestCount} Guests
                          </h2>
                          <div style={{ fontSize: '0.86rem', color: 'var(--cc-text-secondary)' }}>
                            Venue: {selected.venueSummary} · Event:{' '}
                            {new Date(selected.eventDateIso).toUTCString()}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <span
                            className="cc-badge"
                            style={{
                              backgroundColor: 'var(--cc-bg-brand)',
                              color: 'var(--cc-text-on-brand)'
                            }}
                          >
                            {selected.status}
                          </span>
                          <span
                            className="cc-badge"
                            style={{
                              backgroundColor: 'var(--cc-accent-warn-bg)',
                              color: 'var(--cc-accent-warn)'
                            }}
                          >
                            {describePaymentStatus(selected.paymentStatus)}
                          </span>
                        </div>
                        {/* D-021: money in the door is not a confirmed booking. Surface the review
                            state explicitly so an operator cannot read a paid order as fulfilled. */}
                        <p
                          className="cc-hint"
                          role="status"
                          aria-live="polite"
                          style={{ marginTop: '6px' }}
                          data-testid="order-confirmation-state"
                        >
                          {describeOrderConfirmation(selected)}
                          {isBookingConfirmedForCustomer(selected) ? null : (
                            <strong style={{ display: 'block' }}>
                              Not a confirmed booking — do not treat as guaranteed.
                            </strong>
                          )}
                        </p>
                      </div>

                      {/* Vendor response clock — the same authoritative state the ops queue uses */}
                      {selected.vendorResponseSla ? (
                        <div
                          className={`cc-sla cc-sla--${selected.vendorResponseSla.state.toLowerCase()}`}
                          role="status"
                          aria-live="polite"
                        >
                          <div className="cc-sla-head">
                            <strong>{describeVendorResponseSlaState(selected.vendorResponseSla.state)}</strong>
                            {selected.vendorResponseSla.minutesRemaining !== undefined ? (
                              <span className="cc-sla-clock">
                                {selected.vendorResponseSla.minutesRemaining >= 0
                                  ? `${selected.vendorResponseSla.minutesRemaining} min left`
                                  : `${Math.abs(selected.vendorResponseSla.minutesRemaining)} min past window`}
                              </span>
                            ) : null}
                          </div>
                          <p className="cc-muted">{selected.vendorResponseSla.guidance}</p>
                        </div>
                      ) : null}

                      {/* Role-Scoped Action Panel */}
                      <div
                        style={{
                          backgroundColor: 'var(--cc-bg-subtle)',
                          borderRadius: 'var(--cc-radius-md)',
                          padding: '14px',
                          display: 'grid',
                          gap: '12px'
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                          Server-Authorized Stage Actions (Current role: {principal.role})
                        </div>

                        <label style={{ fontSize: '0.84rem' }}>
                          Audit / stage note (recorded on server audit trail):
                          <input
                            type="text"
                            className="cc-input"
                            style={{ marginTop: '4px' }}
                            value={actionNote}
                            onChange={(e) => setActionNote(e.target.value)}
                            placeholder="Optional operational note for audit log"
                          />
                        </label>

                        {/* Vendor Actions */}
                        {selected.status === 'REQUESTED' &&
                        (principal.role === 'vendor' || principal.role === 'admin') ? (
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            {!selected.safetyBrief.vendorAcknowledgedAt ? (
                              <button
                                type="button"
                                disabled={submitting}
                                className="cc-btn"
                                onClick={() =>
                                  void runBookingCommand(
                                    selected.id,
                                    {
                                      command: 'acknowledge_vendor_allergy',
                                      note:
                                        actionNote ||
                                        'Vendor acknowledged allergen & dietary separation protocol.'
                                    },
                                    'Allergy brief acknowledged by vendor.'
                                  )
                                }
                              >
                                1. Acknowledge Allergy &amp; Safety Brief
                              </button>
                            ) : null}
                            <button
                              type="button"
                              disabled={submitting}
                              className="cc-btn"
                              onClick={() =>
                                void runBookingCommand(
                                  selected.id,
                                  {
                                    command: 'transition_status',
                                    toStatus: 'VENDOR_ACCEPTED' satisfies BookingStatus,
                                    note: actionNote || 'Vendor accepted catering order.'
                                  },
                                  'Order accepted by vendor.'
                                )
                              }
                            >
                              Accept Catering Order
                            </button>
                            <button
                              type="button"
                              disabled={submitting}
                              className="cc-btn cc-btn-danger"
                              onClick={() =>
                                void runBookingCommand(
                                  selected.id,
                                  {
                                    command: 'transition_status',
                                    toStatus: 'VENDOR_REJECTED' satisfies BookingStatus,
                                    note: actionNote || 'Vendor declined due to kitchen capacity.'
                                  },
                                  'Order declined by vendor.'
                                )
                              }
                            >
                              Decline Order
                            </button>
                          </div>
                        ) : null}

                        {/* Admin Operations Assignment */}
                        {selected.status === 'VENDOR_ACCEPTED' && principal.role === 'admin' ? (
                          <div style={{ display: 'grid', gap: '10px' }}>
                            <div
                              style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                                gap: '8px'
                              }}
                            >
                              <label style={{ fontSize: '0.82rem' }}>
                                Field Crew ID
                                <input
                                  type="text"
                                  className="cc-input"
                                  value={assignCrewId}
                                  onChange={(e) => setAssignCrewId(e.target.value)}
                                />
                              </label>
                              <label style={{ fontSize: '0.82rem' }}>
                                Supervisor ID
                                <input
                                  type="text"
                                  className="cc-input"
                                  value={assignSupervisorId}
                                  onChange={(e) => setAssignSupervisorId(e.target.value)}
                                />
                              </label>
                              <label style={{ fontSize: '0.82rem' }}>
                                Vehicle Label
                                <input
                                  type="text"
                                  className="cc-input"
                                  value={assignVehicle}
                                  onChange={(e) => setAssignVehicle(e.target.value)}
                                />
                              </label>
                            </div>
                            <div>
                              <button
                                type="button"
                                disabled={submitting}
                                className="cc-btn"
                                onClick={() =>
                                  void runBookingCommand(
                                    selected.id,
                                    {
                                      command: 'assign_operations',
                                      assignment: {
                                        fieldWorkerIds: [assignCrewId.trim()].filter(Boolean),
                                        supervisorId: assignSupervisorId.trim(),
                                        vehicleLabel: assignVehicle.trim(),
                                        equipment: selected.equipment
                                      },
                                      note: actionNote || undefined
                                    },
                                    'Operations crew, supervisor, and vehicle assigned.'
                                  )
                                }
                              >
                                Dispatch CaterCube Field Crew &amp; Supervisor
                              </button>
                            </div>
                          </div>
                        ) : null}

                        {/* Field & Supervisor Stage Controls */}
                        {(principal.role === 'field_worker' ||
                          principal.role === 'supervisor' ||
                          principal.role === 'admin') &&
                        (selected.status === 'OPERATIONS_ASSIGNED' ||
                          selected.status === 'PICKUP_COMPLETED' ||
                          selected.status === 'ARRIVED_AT_VENUE' ||
                          selected.status === 'SERVING_STARTED' ||
                          selected.status === 'EQUIPMENT_RETURNED') ? (
                          <div style={{ display: 'grid', gap: '10px' }}>
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                              {selected.status === 'OPERATIONS_ASSIGNED' ? (
                                <button
                                  type="button"
                                  disabled={submitting}
                                  className="cc-btn"
                                  onClick={() =>
                                    void runBookingCommand(
                                      selected.id,
                                      {
                                        command: 'transition_status',
                                        toStatus: 'PICKUP_COMPLETED',
                                        note:
                                          actionNote ||
                                          'Collected sealed food pans & CaterCube utensil kit.'
                                      },
                                      'Recorded PICKUP_COMPLETED.'
                                    )
                                  }
                                >
                                  Record Caterer Pickup &amp; Utensil Load
                                </button>
                              ) : null}

                              {selected.status === 'PICKUP_COMPLETED' ? (
                                <button
                                  type="button"
                                  disabled={submitting}
                                  className="cc-btn"
                                  onClick={() =>
                                    void runBookingCommand(
                                      selected.id,
                                      {
                                        command: 'transition_status',
                                        toStatus: 'ARRIVED_AT_VENUE',
                                        note: actionNote || 'Crew arrived at event venue.'
                                      },
                                      'Recorded ARRIVED_AT_VENUE.'
                                    )
                                  }
                                >
                                  Record Venue Arrival
                                </button>
                              ) : null}

                              {(selected.status === 'OPERATIONS_ASSIGNED' ||
                                selected.status === 'PICKUP_COMPLETED' ||
                                selected.status === 'ARRIVED_AT_VENUE') &&
                              !selected.safetyBrief.fieldTeamReadConfirmedAt ? (
                                <button
                                  type="button"
                                  disabled={submitting}
                                  className="cc-btn cc-btn-secondary"
                                  onClick={() =>
                                    void runBookingCommand(
                                      selected.id,
                                      {
                                        command: 'confirm_field_safety_brief',
                                        note:
                                          actionNote ||
                                          'Crew verified allergen tags and separate serving spoons.'
                                      },
                                      'Field team allergy read-confirmation recorded.'
                                    )
                                  }
                                >
                                  Confirm Field Safety Brief Read
                                </button>
                              ) : null}

                              {selected.status === 'ARRIVED_AT_VENUE' ? (
                                <button
                                  type="button"
                                  disabled={submitting}
                                  className="cc-btn"
                                  onClick={() =>
                                    void runBookingCommand(
                                      selected.id,
                                      {
                                        command: 'transition_status',
                                        toStatus: 'SERVING_STARTED',
                                        note:
                                          actionNote ||
                                          'Buffet & dietary-separated counters open for guests.'
                                      },
                                      'Recorded SERVING_STARTED.'
                                    )
                                  }
                                >
                                  Start Guest Serving
                                </button>
                              ) : null}

                              {selected.status === 'EQUIPMENT_RETURNED' &&
                              (principal.role === 'supervisor' || principal.role === 'admin') ? (
                                <button
                                  type="button"
                                  disabled={submitting}
                                  className="cc-btn"
                                  onClick={() =>
                                    void runBookingCommand(
                                      selected.id,
                                      {
                                        command: 'transition_status',
                                        toStatus: 'CLOSED',
                                        note:
                                          actionNote ||
                                          'Supervisor verified equipment return and closed event.'
                                      },
                                      'Supervisor signed off event closeout (CLOSED).'
                                    )
                                  }
                                >
                                  Supervisor Closeout Sign-Off
                                </button>
                              ) : null}
                            </div>

                            {selected.status === 'SERVING_STARTED' ? (
                              <div
                                style={{
                                  borderTop: '1px solid var(--cc-border)',
                                  paddingTop: '10px',
                                  display: 'grid',
                                  gap: '8px'
                                }}
                              >
                                <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                                  Equipment Return Count (Plates sent: {selected.equipment.platesSent},
                                  Chafing dishes: {selected.equipment.chafingDishesSent}, Utensils:{' '}
                                  {selected.equipment.servingUtensilsSent})
                                </div>
                                <div
                                  style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                                    gap: '8px'
                                  }}
                                >
                                  <label style={{ fontSize: '0.8rem' }}>
                                    Plates returned
                                    <input
                                      type="number"
                                      min={0}
                                      className="cc-input"
                                      value={platesReturned}
                                      onChange={(e) => setPlatesReturned(e.target.value)}
                                    />
                                  </label>
                                  <label style={{ fontSize: '0.8rem' }}>
                                    Chafing dishes returned
                                    <input
                                      type="number"
                                      min={0}
                                      className="cc-input"
                                      value={dishesReturned}
                                      onChange={(e) => setDishesReturned(e.target.value)}
                                    />
                                  </label>
                                  <label style={{ fontSize: '0.8rem' }}>
                                    Utensils returned
                                    <input
                                      type="number"
                                      min={0}
                                      className="cc-input"
                                      value={utensilsReturned}
                                      onChange={(e) => setUtensilsReturned(e.target.value)}
                                    />
                                  </label>
                                </div>
                                <div>
                                  <button
                                    type="button"
                                    disabled={submitting}
                                    className="cc-btn"
                                    onClick={() =>
                                      void runBookingCommand(
                                        selected.id,
                                        {
                                          command: 'transition_status',
                                          toStatus: 'EQUIPMENT_RETURNED',
                                          note:
                                            actionNote ||
                                            'Logged returned plates, chafing dishes, and serving utensils.',
                                          equipmentUpdate: {
                                            platesReturned: Number(platesReturned),
                                            chafingDishesReturned: Number(dishesReturned),
                                            servingUtensilsReturned: Number(utensilsReturned)
                                          }
                                        },
                                        'Recorded EQUIPMENT_RETURNED with inventory counts.'
                                      )
                                    }
                                  >
                                    Record Equipment Return
                                  </button>
                                </div>
                              </div>
                            ) : null}
                          </div>
                        ) : null}

                        {/* Client Cancellation Option on Eligible Early States */}
                        {(principal.role === 'client' || principal.role === 'admin') &&
                        (selected.status === 'REQUESTED' ||
                          selected.status === 'VENDOR_ACCEPTED') ? (
                          <div>
                            <button
                              type="button"
                              disabled={submitting}
                              className="cc-btn cc-btn-secondary"
                              onClick={() =>
                                void runBookingCommand(
                                  selected.id,
                                  {
                                    command: 'transition_status',
                                    toStatus: 'CANCELLED',
                                    note: actionNote || 'Cancelled prior to field dispatch.'
                                  },
                                  'Booking marked CANCELLED.'
                                )
                              }
                            >
                              Cancel Booking Request
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {/* 2. Allergy & Safety Brief */}
                    <div className="cc-card">
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '8px',
                          marginBottom: '12px'
                        }}
                      >
                        <h3 style={{ fontSize: '1.02rem', fontWeight: 700 }}>
                          Safety-Critical Dietary &amp; Allergy Brief
                        </h3>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <span
                            className="cc-badge"
                            style={{
                              backgroundColor: selected.safetyBrief.vendorAcknowledgedAt
                                ? 'var(--cc-accent-safe-bg)'
                                : 'var(--cc-accent-danger-bg)',
                              color: selected.safetyBrief.vendorAcknowledgedAt
                                ? 'var(--cc-accent-safe)'
                                : 'var(--cc-accent-danger)'
                            }}
                          >
                            {selected.safetyBrief.vendorAcknowledgedAt
                              ? 'Vendor Acknowledged'
                              : 'Vendor Ack Required'}
                          </span>
                          <span
                            className="cc-badge"
                            style={{
                              backgroundColor: selected.safetyBrief.fieldTeamReadConfirmedAt
                                ? 'var(--cc-accent-safe-bg)'
                                : 'var(--cc-accent-warn-bg)',
                              color: selected.safetyBrief.fieldTeamReadConfirmedAt
                                ? 'var(--cc-accent-safe)'
                                : 'var(--cc-accent-warn)'
                            }}
                          >
                            {selected.safetyBrief.fieldTeamReadConfirmedAt
                              ? 'Field Crew Confirmed'
                              : 'Field Read Pending'}
                          </span>
                        </div>
                      </div>
                      <p style={{ fontSize: '0.9rem', marginBottom: '6px' }}>
                        <strong>Declared Medical/Severe Allergens:</strong>{' '}
                        {selected.safetyBrief.allergens.length > 0
                          ? selected.safetyBrief.allergens.join(', ')
                          : 'None declared'}
                      </p>
                      <p style={{ fontSize: '0.9rem', marginBottom: '6px' }}>
                        <strong>Dietary Counters / Preferences:</strong>{' '}
                        {selected.safetyBrief.dietaryPreferences.join(', ') || 'None'}
                      </p>
                      <p style={{ fontSize: '0.88rem', color: 'var(--cc-text-secondary)' }}>
                        <strong>Handling Instructions:</strong> {selected.safetyBrief.freeTextNotes}
                      </p>
                      <p
                        style={{
                          marginTop: '10px',
                          fontSize: '0.78rem',
                          color: 'var(--cc-text-secondary)'
                        }}
                      >
                        Safety disclaimer: CaterCube enforces vendor and crew acknowledgment
                        workflows, but partner kitchens are not certified medical allergen-free
                        facilities.
                      </p>
                    </div>

                    {/* 3. Transparent Hybrid Quote Snapshot */}
                    <div className="cc-card">
                      <h3 style={{ fontSize: '1.02rem', fontWeight: 700, marginBottom: '12px' }}>
                        Transparent Hybrid Quote Snapshot
                      </h3>
                      <div style={{ display: 'grid', gap: '8px', fontSize: '0.9rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>Partner Caterer Menu Subtotal</span>
                          <span>{money(selected.quoteView.menuSubtotalPaise)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>CaterCube Insulated Pickup &amp; Logistics</span>
                          <span>{money(selected.quoteView.logisticsPaise)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>CaterCube Serving Team ({selected.guestCount} guests)</span>
                          <span>{money(selected.quoteView.servingTeamPaise)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>Plates, Chafing Dishes &amp; Utensils</span>
                          <span>{money(selected.quoteView.equipmentPaise)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>Estimated Taxes (Configurable Sandbox Rate)</span>
                          <span>{money(selected.quoteView.taxPaise)}</span>
                        </div>
                        <hr style={{ border: 'none', borderTop: '1px solid var(--cc-border)' }} />
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontWeight: 700
                          }}
                        >
                          <span>Client Total</span>
                          <span>{money(selected.quoteView.clientTotalPaise)}</span>
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: '0.84rem',
                            color: 'var(--cc-text-secondary)'
                          }}
                        >
                          <span>Configurable Advance / Balance Split</span>
                          <span>
                            {money(selected.quoteView.depositDuePaise)} advance ·{' '}
                            {money(selected.quoteView.balanceDuePaise)} balance
                          </span>
                        </div>

                        {selected.quoteView.internalVendorNetPayoutPaise !== undefined ? (
                          <div
                            style={{
                              marginTop: '6px',
                              padding: '8px 10px',
                              borderRadius: 'var(--cc-radius-sm)',
                              backgroundColor: 'var(--cc-bg-subtle)',
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: '0.82rem'
                            }}
                          >
                            <span>
                              Internal Settlement (visible only to Admin &amp; owning Vendor)
                            </span>
                            <strong>
                              Net Payout:{' '}
                              {formatInrFromPaise(selected.quoteView.internalVendorNetPayoutPaise)}
                            </strong>
                          </div>
                        ) : null}
                      </div>
                      <p
                        style={{
                          marginTop: '10px',
                          fontSize: '0.78rem',
                          color: 'var(--cc-text-secondary)'
                        }}
                      >
                        {selected.quoteView.isConfiguredRateNotice}
                      </p>
                    </div>

                    {/* 4. Checkpoints & Append-Only Audit Trail */}
                    <div className="cc-card">
                      <h3 style={{ fontSize: '1.02rem', fontWeight: 700, marginBottom: '12px' }}>
                        Field Checkpoints ({selected.checkpoints.length}) &amp; Audit Trail (
                        {selected.auditLog.length})
                      </h3>

                      {selected.checkpoints.length > 0 ? (
                        <div style={{ marginBottom: '14px', display: 'grid', gap: '6px' }}>
                          {selected.checkpoints.map((cp: StageCheckpoint, idx: number) => (
                            <div
                              key={`${cp.stage}_${idx}`}
                              style={{
                                padding: '8px 12px',
                                borderRadius: 'var(--cc-radius-sm)',
                                backgroundColor: 'var(--cc-accent-safe-bg)',
                                color: 'var(--cc-accent-safe)',
                                fontSize: '0.83rem'
                              }}
                            >
                              <strong>{cp.stage}</strong> · {cp.summary} ({cp.recordedBy},{' '}
                              {cp.recordedAt})
                            </div>
                          ))}
                        </div>
                      ) : null}

                      {selected.auditLog.length === 0 ? (
                        <p style={{ fontSize: '0.88rem', color: 'var(--cc-text-secondary)' }}>
                          No audit events recorded yet.
                        </p>
                      ) : (
                        <ul style={{ listStyle: 'none', display: 'grid', gap: '8px' }}>
                          {selected.auditLog.map((evt: AuditEvent) => (
                            <li
                              key={evt.id}
                              style={{
                                padding: '10px 12px',
                                backgroundColor: 'var(--cc-bg-canvas)',
                                border: '1px solid var(--cc-border)',
                                borderRadius: 'var(--cc-radius-sm)',
                                fontSize: '0.84rem'
                              }}
                            >
                              <div style={{ fontWeight: 600 }}>{evt.action}</div>
                              <div style={{ color: 'var(--cc-text-secondary)', fontSize: '0.78rem' }}>
                                Actor: {evt.actorId} ({evt.actorRole}) · {evt.timestamp}
                              </div>
                              {evt.note ? <div style={{ marginTop: '4px' }}>{evt.note}</div> : null}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </section>
                ) : null}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
