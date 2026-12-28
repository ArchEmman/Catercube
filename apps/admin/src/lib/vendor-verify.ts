/**
 * D-012 — the POST /api/v1/vendors/[id]/verify decision, as a pure core (Session 23).
 *
 * The route file cannot be imported by `node --test` (`next/server`, `cookies()`), so the decision
 * lives here and the route is a thin wrapper. The sequence is **exactly** what the route has always
 * done, with one change — *who* is resolved:
 *
 *   1. resolve the caller (shared `resolveRequestAccess()` — bearer-authoritative; the cookie is
 *      only read when no `Authorization` header was sent),
 *   2. map a non-authenticated outcome to its refusal (same table as every other bearer route),
 *   3. parse and validate the body (same 400s, same texts, same status allowlist as before — moved
 *      verbatim from the route),
 *   4. `updateVendorVerificationByAdmin()` — the **unchanged** write: the store's admin gate denies
 *      every non-admin (403, exact text), the evidence-note invariant stays (422), and the mutation
 *      happens only after every check passed.
 *
 * Session 23 decision — **fail-closed, no bearer access granted** (same outcome as the escalations
 * investigation): the route is a privileged vendor-verification write, the fixture directory
 * deliberately maps no admin subject, and no token role claim is trusted. Authenticated bearer
 * callers are denied by the untouched store admin gate. If a production directory ever legitimately
 * maps staff/admin subjects, this same path admits them with no route change.
 *
 * This file performs **no authorization of its own** and never writes vendor state outside the
 * store function. Audit semantics are preserved: the store records no audit event for vendor
 * verification — the evidence note IS the evidence record, exactly as before; nothing was added.
 */

import type { VendorVerificationStatus } from '@catercube/core';
import type { RequestAccessOutcome } from './request-access.ts';
import { accessErrorResponse } from './request-access.ts';
import { updateVendorVerificationByAdmin } from './store.ts';

/** The verbatim status allowlist the route has always enforced. */
export const VALID_VERIFICATION_STATUSES: readonly VendorVerificationStatus[] = [
  'UNVERIFIED_DRAFT',
  'DOCUMENTS_UNDER_REVIEW',
  'VERIFIED_PILOT_PARTNER',
  'SUSPENDED'
];

export interface VendorVerifyResponse {
  status: number;
  body: Record<string, unknown>;
}

export interface VendorVerifyRequest {
  vendorId: string;
  /** The outcome of the shared resolver for this request. */
  access: RequestAccessOutcome;
  /**
   * The raw request body text, or `null` when the body is absent. JSON parsing happens here so the
   * 400 texts and ordering (auth before parse) stay exactly as the route always behaved.
   */
  bodyText: string | null;
}

/**
 * Record one vendor verification decision. Pure and synchronous; the route wraps the result in a
 * `NextResponse` (no cache headers — byte-identical to the pre-existing route).
 */
export function handleVendorVerify(req: VendorVerifyRequest): VendorVerifyResponse {
  const { access, vendorId } = req;

  // ---- 1. Refuse anything that is not an authenticated principal -------------------------
  if (access.kind !== 'authenticated') {
    // No header + no cookie is the route's own long-standing 401 body — byte-identical so the web
    // console sees precisely what it saw before this module existed. Every other refusal comes
    // from the shared, tested table (401 / 403 / 503) and never consults a cookie.
    if (access.kind === 'unauthenticated') {
      return { status: 401, body: { error: 'Authentication required.' } };
    }
    const rejection = accessErrorResponse(access)!;
    return { status: rejection.status, body: rejection.body };
  }

  // ---- 2. Parse and validate exactly as before (auth still precedes parsing) --------------
  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(req.bodyText ?? '');
  } catch {
    return { status: 400, body: { error: 'Invalid JSON request body.' } };
  }

  const obj = typeof parsedRaw === 'object' && parsedRaw !== null ? (parsedRaw as Record<string, unknown>) : {};
  const verificationStatus = obj.verificationStatus;
  const verificationEvidenceNote = obj.verificationEvidenceNote;

  if (
    typeof verificationStatus !== 'string' ||
    !VALID_VERIFICATION_STATUSES.includes(verificationStatus as VendorVerificationStatus) ||
    typeof verificationEvidenceNote !== 'string'
  ) {
    return {
      status: 400,
      body: { error: 'Valid verificationStatus and verificationEvidenceNote are required.' }
    };
  }

  // ---- 3. The unchanged store write: admin gate + evidence invariant + mutation ------------
  const res = updateVendorVerificationByAdmin(
    vendorId,
    access.principal,
    verificationStatus as VendorVerificationStatus,
    verificationEvidenceNote
  );

  if (!res.ok) {
    return { status: res.statusHttp, body: { error: res.error } };
  }

  return { status: 200, body: { vendor: res.vendor } };
}
