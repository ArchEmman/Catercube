import { createHmac, timingSafeEqual } from 'node:crypto';
import { DEMO_PRINCIPALS, type Principal } from '@catercube/core';

export const SESSION_COOKIE_NAME = 'cc_sandbox_session';
const DEFAULT_DEV_SECRET = 'catercube-local-sandbox-dev-secret-not-for-prod-32b';
const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 hours

interface SessionPayload {
  principalId: string;
  iat: number;
  exp: number;
}

function getSigningSecret(): string {
  const configured = process.env.CATERCUBE_SESSION_SECRET?.trim();
  if (configured && configured.length >= 32) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production' && !process.env.VERCEL_ENV) {
    // Fail closed if someone deploys outside preview/dev without a 32-char secret
    throw new Error(
      'CATERCUBE_SESSION_SECRET (>= 32 chars) must be configured in production environments.'
    );
  }
  return DEFAULT_DEV_SECRET;
}

function signData(data: string, secret: string): string {
  return createHmac('sha256', secret).update(data).digest('base64url');
}

export function createSignedSessionToken(
  principalId: string,
  nowMs: number = Date.now(),
  secretOverride?: string
): string {
  const principal = DEMO_PRINCIPALS.find((p) => p.id === principalId);
  if (!principal) {
    throw new Error(`Unknown sandbox principal: ${principalId}`);
  }

  const iat = Math.floor(nowMs / 1000);
  const payload: SessionPayload = {
    principalId: principal.id,
    iat,
    exp: iat + SESSION_TTL_SECONDS
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signData(encodedPayload, secretOverride ?? getSigningSecret());
  return `${encodedPayload}.${signature}`;
}

export function verifySignedSessionToken(
  token: string | undefined | null,
  nowMs: number = Date.now(),
  secretOverride?: string
): Principal | null {
  if (!token || typeof token !== 'string') {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) {
    return null;
  }

  const expectedSig = signData(encodedPayload, secretOverride ?? getSigningSecret());
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const raw = Buffer.from(encodedPayload, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw) as Partial<SessionPayload>;
    if (
      typeof parsed.principalId !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Math.floor(nowMs / 1000)
    ) {
      return null;
    }

    return DEMO_PRINCIPALS.find((p) => p.id === parsed.principalId) ?? null;
  } catch {
    return null;
  }
}
