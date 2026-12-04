'use client';

import { useState } from 'react';
import { DEMO_BOOKINGS, formatInrFromPaise } from '@/lib/demo-data';

export default function OperationsConsolePage() {
  const [selectedId, setSelectedId] = useState<string>(DEMO_BOOKINGS[0]?.id ?? '');
  const selected = DEMO_BOOKINGS.find((b) => b.id === selectedId) ?? DEMO_BOOKINGS[0];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top Bar */}
      <header
        style={{
          backgroundColor: 'var(--cc-bg-brand)',
          color: 'var(--cc-text-on-brand)',
          padding: '14px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <img
            src="/brand/catercube-icon.png"
            alt="CaterCube"
            width={36}
            height={36}
            style={{ borderRadius: '8px' }}
          />
          <div>
            <div style={{ fontWeight: 700, fontSize: '1.05rem', letterSpacing: '-0.01em' }}>
              CaterCube Operations Console
            </div>
            <div style={{ fontSize: '0.78rem', opacity: 0.78 }}>
              Internal Pilot &amp; Catering Lifecycle · No Indexing
            </div>
          </div>
        </div>
        <div
          style={{
            backgroundColor: 'var(--cc-accent-warn-bg)',
            color: 'var(--cc-accent-warn)',
            padding: '4px 10px',
            borderRadius: '999px',
            fontSize: '0.75rem',
            fontWeight: 600
          }}
        >
          SYNTHETIC DEMO DATA · SANDBOX MODE
        </div>
      </header>

      {/* Main Content */}
      <main
        style={{
          flex: 1,
          maxWidth: '1280px',
          width: '100%',
          margin: '0 auto',
          padding: '24px',
          display: 'grid',
          gridTemplateColumns: 'minmax(280px, 360px) 1fr',
          gap: '24px',
          alignItems: 'start'
        }}
      >
        {/* Booking Queue */}
        <section
          aria-label="Booking Queue"
          style={{
            backgroundColor: 'var(--cc-bg-surface)',
            border: '1px solid var(--cc-border)',
            borderRadius: 'var(--cc-radius-lg)',
            padding: '16px'
          }}
        >
          <h1 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '12px' }}>
            Active Catering Queue ({DEMO_BOOKINGS.length})
          </h1>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {DEMO_BOOKINGS.map((booking) => {
              const isSelected = booking.id === selected?.id;
              return (
                <button
                  key={booking.id}
                  type="button"
                  onClick={() => setSelectedId(booking.id)}
                  style={{
                    textAlign: 'left',
                    padding: '12px',
                    borderRadius: 'var(--cc-radius-md)',
                    border: isSelected
                      ? '2px solid var(--cc-bg-brand)'
                      : '1px solid var(--cc-border)',
                    backgroundColor: isSelected ? '#f4f1ea' : '#ffffff',
                    cursor: 'pointer'
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '4px'
                    }}
                  >
                    <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>{booking.id}</span>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        backgroundColor: '#eceae4',
                        color: 'var(--cc-text-primary)'
                      }}
                    >
                      {booking.status}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--cc-text-secondary)' }}>
                    {booking.guestCount} guests · {booking.city}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Booking Inspector */}
        {selected ? (
          <section
            aria-label="Booking Detail"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '16px'
            }}
          >
            {/* Allergy & Safety Brief */}
            <div
              style={{
                backgroundColor: 'var(--cc-bg-surface)',
                border: '1px solid var(--cc-border)',
                borderRadius: 'var(--cc-radius-lg)',
                padding: '20px'
              }}
            >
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
                <h2 style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                  Dietary &amp; Allergy Safety Brief — {selected.id}
                </h2>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    padding: '4px 10px',
                    borderRadius: '999px',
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
                    : 'Pending Vendor Acknowledgment'}
                </span>
              </div>
              <p style={{ fontSize: '0.9rem', marginBottom: '8px' }}>
                <strong>Allergens:</strong>{' '}
                {selected.safetyBrief.allergens.length > 0
                  ? selected.safetyBrief.allergens.join(', ')
                  : 'None declared'}
              </p>
              <p style={{ fontSize: '0.9rem', marginBottom: '8px' }}>
                <strong>Preferences:</strong>{' '}
                {selected.safetyBrief.dietaryPreferences.join(', ') || 'None'}
              </p>
              <p style={{ fontSize: '0.88rem', color: 'var(--cc-text-secondary)' }}>
                {selected.safetyBrief.freeTextNotes}
              </p>
            </div>

            {/* Transparent Hybrid Quote */}
            <div
              style={{
                backgroundColor: 'var(--cc-bg-surface)',
                border: '1px solid var(--cc-border)',
                borderRadius: 'var(--cc-radius-lg)',
                padding: '20px'
              }}
            >
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '12px' }}>
                Transparent Hybrid Quote Snapshot
              </h2>
              <div style={{ display: 'grid', gap: '8px', fontSize: '0.9rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Menu Subtotal</span>
                  <span>{formatInrFromPaise(selected.quoteSnapshot.menuSubtotalPaise)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>CaterCube Logistics</span>
                  <span>{formatInrFromPaise(selected.quoteSnapshot.logisticsPaise)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Serving Team ({selected.guestCount} guests)</span>
                  <span>{formatInrFromPaise(selected.quoteSnapshot.servingTeamPaise)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Plates &amp; Equipment</span>
                  <span>{formatInrFromPaise(selected.quoteSnapshot.equipmentPaise)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Taxes (Configurable)</span>
                  <span>{formatInrFromPaise(selected.quoteSnapshot.taxPaise)}</span>
                </div>
                <hr style={{ border: 'none', borderTop: '1px solid var(--cc-border)' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                  <span>Client Total</span>
                  <span>{formatInrFromPaise(selected.quoteSnapshot.clientTotalPaise)}</span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.82rem',
                    color: 'var(--cc-text-secondary)'
                  }}
                >
                  <span>Internal Vendor Net Payout (after commission)</span>
                  <span>
                    {formatInrFromPaise(selected.quoteSnapshot.internalVendorNetPayoutPaise)}
                  </span>
                </div>
              </div>
              <p
                style={{
                  marginTop: '12px',
                  fontSize: '0.78rem',
                  color: 'var(--cc-text-secondary)'
                }}
              >
                {selected.quoteSnapshot.isConfiguredRateNotice}
              </p>
            </div>

            {/* Audit Trail */}
            <div
              style={{
                backgroundColor: 'var(--cc-bg-surface)',
                border: '1px solid var(--cc-border)',
                borderRadius: 'var(--cc-radius-lg)',
                padding: '20px'
              }}
            >
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '12px' }}>
                Append-Only Audit Trail ({selected.auditLog.length})
              </h2>
              {selected.auditLog.length === 0 ? (
                <p style={{ fontSize: '0.88rem', color: 'var(--cc-text-secondary)' }}>
                  No transitions recorded yet.
                </p>
              ) : (
                <ul style={{ listStyle: 'none', display: 'grid', gap: '8px' }}>
                  {selected.auditLog.map((evt) => (
                    <li
                      key={evt.id}
                      style={{
                        padding: '10px',
                        backgroundColor: 'var(--cc-bg-canvas)',
                        borderRadius: 'var(--cc-radius-md)',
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
      </main>
    </div>
  );
}
