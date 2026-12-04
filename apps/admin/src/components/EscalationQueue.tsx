'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  describeVendorResponseSlaState,
  type VendorResponseEscalation
} from '@catercube/core';

interface EscalationQueueProps {
  /** Opens a booking in the main inspector so staff can act without losing their place. */
  onOpenBooking: (bookingId: string) => void;
}

interface EscalationResponse {
  escalations: readonly VendorResponseEscalation[];
  policy?: { policyNotice: string; responseWindowMinutes: number };
  checkedAt?: string;
  error?: string;
}

/**
 * Operations escalation queue: caterers who have not responded in time.
 *
 * Loading, empty and error states are explicit. The copy deliberately avoids blame and never
 * promises a refund, penalty or service credit — those terms are not approved (`D-006`).
 */
export default function EscalationQueue({ onOpenBooking }: EscalationQueueProps) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [data, setData] = useState<EscalationResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState('loading');
    setErrorMsg(null);
    try {
      const res = await fetch('/api/v1/escalations', { cache: 'no-store' });
      const body = (await res.json()) as EscalationResponse;
      if (!res.ok) {
        throw new Error(body.error ?? `Escalation queue unavailable (HTTP ${res.status}).`);
      }
      setData(body);
      setState('ready');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Escalation queue unavailable.');
      setState('error');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (state === 'loading') {
    return (
      <section className="cc-card" aria-busy="true" aria-live="polite">
        <h2 className="cc-panel-title">Caterer response queue</h2>
        <p className="cc-muted">Checking which requests still need a caterer response…</p>
      </section>
    );
  }

  if (state === 'error') {
    return (
      <section className="cc-card">
        <h2 className="cc-panel-title">Caterer response queue</h2>
        <div className="cc-alert cc-alert-danger" role="alert">
          <strong>Could not load the escalation queue.</strong> {errorMsg}
        </div>
        <button type="button" className="cc-btn cc-btn-secondary" style={{ marginTop: '12px' }} onClick={() => void load()}>
          Retry
        </button>
      </section>
    );
  }

  const escalations = data?.escalations ?? [];

  if (escalations.length === 0) {
    return (
      <section className="cc-card">
        <h2 className="cc-panel-title">Caterer response queue</h2>
        <div className="cc-empty-state">
          <p style={{ fontWeight: 600 }}>No caterer responses need follow-up right now.</p>
          <p className="cc-muted">
            Requests appear here when the caterer has not decided within the response window.
            This list refreshes when you reload or return to this tab.
          </p>
        </div>
        <p className="cc-hint" style={{ marginTop: '12px' }}>
          {data?.policy?.policyNotice ??
            'Response windows are sandbox values, not an approved commercial promise.'}
        </p>
      </section>
    );
  }

  return (
    <section className="cc-card" aria-labelledby="escalation-heading">
      <div className="cc-panel-header">
        <div>
          <h2 id="escalation-heading" className="cc-panel-title">
            Caterer response queue ({escalations.length})
          </h2>
          <p className="cc-muted">
            Requests where the caterer has not decided yet. Work top to bottom — the most overdue
            request is first. Prioritise any booking with a declared allergy.
          </p>
        </div>
        <button type="button" className="cc-btn cc-btn-secondary" onClick={() => void load()}>
          Refresh queue
        </button>
      </div>

      <ul className="cc-escalation-list">
        {escalations.map((escalation) => {
          const isCritical = escalation.severity === 'critical';
          return (
            <li
              key={escalation.bookingId}
              className={`cc-escalation${isCritical ? ' cc-escalation--critical' : ' cc-escalation--warning'}`}
            >
              <div className="cc-escalation-head">
                <span className="cc-escalation-id">{escalation.bookingId}</span>
                <span
                  className={`cc-escalation-state${isCritical ? ' cc-escalation-state--critical' : ''}`}
                >
                  {describeVendorResponseSlaState(escalation.slaState)}
                </span>
                {escalation.hasDeclaredAllergy ? (
                  <span className="cc-escalation-allergy">Allergy declared</span>
                ) : null}
              </div>

              <p className="cc-escalation-summary">{escalation.summary}</p>

              <dl className="cc-escalation-meta">
                <div>
                  <dt>Caterer</dt>
                  <dd>{escalation.vendorId}</dd>
                </div>
                <div>
                  <dt>Safety brief</dt>
                  <dd>
                    {escalation.allergyBriefAcknowledged
                      ? 'Acknowledged by caterer'
                      : 'Not yet acknowledged'}
                  </dd>
                </div>
                {escalation.deadlineIso ? (
                  <div>
                    <dt>Response window closed</dt>
                    <dd>{new Date(escalation.deadlineIso).toLocaleString()}</dd>
                  </div>
                ) : (
                  <div>
                    <dt>Response window</dt>
                    <dd>Unknown — request time not recorded</dd>
                  </div>
                )}
              </dl>

              <div className="cc-escalation-action">
                <p>
                  <strong>Next step:</strong> {escalation.nextAction}
                </p>
                <button
                  type="button"
                  className="cc-btn cc-btn-secondary"
                  onClick={() => onOpenBooking(escalation.bookingId)}
                >
                  Open this booking
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="cc-hint" style={{ marginTop: '12px' }}>
        {data?.policy?.policyNotice ??
          'Response windows are sandbox values, not an approved commercial promise.'}{' '}
        No refund, penalty or service credit is applied automatically.
      </p>
    </section>
  );
}
