/**
 * D-012 — "who am I?" for a bearer-authenticated native client.
 *
 * `GET /api/v1/auth/me` with `Authorization: Bearer <provider access token>`.
 *
 * ## Why a separate route rather than reusing `resolveRequestPrincipal()`
 *
 * `request-principal.ts` resolves **either** mechanism and is the right seam for the booking routes.
 * This route is deliberately narrower: it accepts **only** a bearer token and never reads the console
 * cookie. Two reasons:
 *
 *   1. **Separation.** A client asking "which principal is this token?" must not accidentally be
 *      answered from a browser cookie that happens to be on the request.
 *   2. **Testability.** `resolveRequestPrincipal()` imports `next/headers`, which throws outside a
 *      request scope, so it cannot be exercised by `node:test`. This route imports only the pure
 *      verifier, so the *real handler* is covered by tests instead of a lookalike.
 *
 * The verification chain is not duplicated — it is `verifyCredential()` from `identity-provider.ts`,
 * the same function the cookie/bearer seam calls.
 *
 * ## What this route must never do
 *
 *   - Never read a role, tenant or phone from the request body, query string or token claims.
 *   - Never return privileged data for an unmapped or suspended subject.
 *   - Never fall back to a sandbox identity when bearer verification fails.
 *   - Never log the token, and never echo it back.
 *
 * ## Status codes
 *
 * | Case | Code | Why |
 * | --- | --- | --- |
 * | no provider configured | 503 | the deployment cannot authenticate anyone yet |
 * | no/!bearer header | 401 | not authenticated |
 * | malformed/bad signature/expired/wrong iss or aud | 401 | one generic refusal |
 * | valid token, subject unmapped or suspended | 200 `unassigned` | authenticated but not enrolled |
 * | valid token, mapped | 200 `principal` | the resolved principal |
 *
 * The unmapped case is 200 rather than 403 on purpose: the caller *is* authenticated, they simply
 * have no assignment. Answering 403 would conflate "no account" with "forbidden", and the app needs
 * to distinguish them to show the pending-role screen instead of a sign-in error.
 */

import { NextResponse } from 'next/server';
import {
  buildJwtConfig,
  describeProvider,
  revocationStore,
  verifyCredential,
  type InMemoryPrincipalDirectory,
  type JwtVerificationConfig,
  type SessionRevocationStore
} from '@/lib/identity-provider.ts';
import {
  outcomeForVerification,
  resolveDirectoryForDeployment,
  type DirectoryFixtureLabel
} from '@/lib/principal-directory.ts';

/** Cache nothing: this response is per-caller and contains identity data. */
const NO_STORE = { 'Cache-Control': 'no-store', Pragma: 'no-cache' } as const;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

/**
 * Dependencies, injectable so the route is testable without a live provider.
 *
 * In production these are left undefined and resolved from `process.env` / the shared directory
 * accessor. Tests pass a signed token and a directory directly.
 */
interface MeDeps {
  directory?: InMemoryPrincipalDirectory | null;
  directoryLabel?: DirectoryFixtureLabel | null;
  jwtConfig?: JwtVerificationConfig | null;
  revocations?: SessionRevocationStore;
  nowEpochSeconds?: number;
  env?: Record<string, string | undefined>;
}

/**
 * Handler body, exported separately from the route so tests can pass dependencies.
 *
 * The HTTP entry point below simply forwards with no dependencies, which is what production does.
 */
export async function handleMe(request: Request, deps: MeDeps = {}): Promise<Response> {
  const env = deps.env ?? process.env;

  const provider = describeProvider(env);
  if (!provider.configured) {
    return json(
      {
        error: 'Authentication is not configured on this deployment.',
        code: 'IDENTITY_PROVIDER_NOT_CONFIGURED'
      },
      503
    );
  }

  // Bearer only. A cookie is not consulted here — see the file comment.
  const header = request.headers.get('authorization');
  const match = header ? /^Bearer\s+(.+)$/i.exec(header.trim()) : null;
  if (!match) {
    return json({ error: 'A bearer token is required.', code: 'BEARER_REQUIRED' }, 401);
  }
  const token = match[1]!.trim();
  if (!token) {
    return json({ error: 'A bearer token is required.', code: 'BEARER_REQUIRED' }, 401);
  }

  const config = deps.jwtConfig ?? buildJwtConfig(env);
  if (!config) {
    // Provider named but its keys are unusable: refuse rather than authenticate optimistically.
    return json(
      {
        error: 'Authentication is not fully configured on this deployment.',
        code: 'IDENTITY_PROVIDER_INCOMPLETE'
      },
      503
    );
  }

  // Directory resolution: a deployment without one cannot map a subject, so bearer auth is closed.
  const resolved = deps.directory !== undefined
    ? { directory: deps.directory, label: deps.directoryLabel ?? null }
    : resolveDirectoryForDeployment(env);

  if (!resolved || !resolved.directory) {
    return json(
      {
        error: 'No principal directory is configured for this deployment.',
        code: 'DIRECTORY_NOT_CONFIGURED'
      },
      503
    );
  }

  const result = verifyCredential(
    token,
    {
      config,
      directory: resolved.directory,
      // Shared process-local store: a revocation must be visible to every request, not just the
      // one that revoked. (Per-request stores made revocation unobservable — a latent defect.)
      revocations: deps.revocations ?? revocationStore
    },
    deps.nowEpochSeconds ?? Math.floor(Date.now() / 1000)
  );

  // The decision (which status, whether a principal is included) lives in the tested mapping so it
  // is not re-derived here. Only one branch of it carries privileged data.
  const outcome =
    result.ok && result.principal
      ? outcomeForVerification({ ok: true, principal: result.principal }, resolved.label)
      : outcomeForVerification({ ok: false, reason: result.reason ?? 'invalid' }, resolved.label);

  return json(outcome.body, outcome.status);
}

export async function GET(request: Request): Promise<Response> {
  return handleMe(request);
}
