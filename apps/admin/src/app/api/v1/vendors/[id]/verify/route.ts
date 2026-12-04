import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import type { VendorVerificationStatus } from '@catercube/core';
import { SESSION_COOKIE_NAME, verifySignedSessionToken } from '@/lib/session';
import { updateVendorVerificationByAdmin } from '@/lib/store';

const VALID_VERIFICATION_STATUSES: readonly VendorVerificationStatus[] = [
  'UNVERIFIED_DRAFT',
  'DOCUMENTS_UNDER_REVIEW',
  'VERIFIED_PILOT_PARTNER',
  'SUSPENDED'
];

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const cookieStore = await cookies();
  const principal = verifySignedSessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!principal) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const obj = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  const verificationStatus = obj.verificationStatus;
  const verificationEvidenceNote = obj.verificationEvidenceNote;

  if (
    typeof verificationStatus !== 'string' ||
    !VALID_VERIFICATION_STATUSES.includes(verificationStatus as VendorVerificationStatus) ||
    typeof verificationEvidenceNote !== 'string'
  ) {
    return NextResponse.json(
      { error: 'Valid verificationStatus and verificationEvidenceNote are required.' },
      { status: 400 }
    );
  }

  const res = updateVendorVerificationByAdmin(
    id,
    principal,
    verificationStatus as VendorVerificationStatus,
    verificationEvidenceNote
  );

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.statusHttp });
  }

  return NextResponse.json({ vendor: res.vendor }, { status: 200 });
}
