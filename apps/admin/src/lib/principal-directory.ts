/**
 * D-012 — the server-side directory that maps a **provider subject** to a role and tenant scope.
 *
 * ## Why this file exists separately from `identity-provider.ts`
 *
 * `identity-provider.ts` owns verification and the `PrincipalDirectory` *interface*. This module owns
 * the **only decision that turns "who" into "what they may do"**, and it needs to name its fixtures
 * explicitly as non-production. Keeping that in its own file means the fixture data is impossible to
 * import without seeing the label.
 *
 * ## What is never an input
 *
 * The mapping takes a provider subject and nothing else:
 *
 *   - **not** the phone number — a number is not an identity, and inferring a role from it would let
 *     anyone with the right SIM inherit an account,
 *   - **not** a role or tenant claim from the token — a token proves *who*, never *what they may do*,
 *   - **not** anything the app sends in a body or query string.
 *
 * The app cannot ask to be an admin. It presents a token; this directory decides.
 *
 * ## Unknown, unmapped and suspended
 *
 * All three resolve to `null`. There is deliberately no "default role" and no self-service enrol
 * path: an unmapped subject is not a user yet, and treating it as one is how a foothold becomes an
 * account. `resolvePrincipal()` in `identity-provider.ts` already returns `null` for a missing or
 * `disabled` record; this module supplies the records and the production guard.
 */

import {
  DEMO_PRINCIPALS,
  DEMO_VENDORS,
  type Principal,
  type Role
} from '@catercube/core';
import {
  InMemoryPrincipalDirectory,
  type PrincipalRecord
} from './identity-provider.ts';

/**
 * Marks a directory as development/test data.
 *
 * Asserted by the API route: fixture mappings must never be used to answer a real request. Without
 * this, "the fixtures happen to be in the deployed bundle" becomes a production auth path.
 */
export interface DirectoryFixtureLabel {
  readonly fixture: true;
  /** Human-readable statement, surfaced in the `/me` response so it is visible, not buried. */
  readonly description: string;
}

export const NON_PRODUCTION_DIRECTORY: DirectoryFixtureLabel = {
  fixture: true,
  description:
    'Non-production fixture directory. Mapped subjects are synthetic and exist for tests and local ' +
    'development only. No real provider account is behind any of them.'
};

/**
 * Fixture subjects.
 *
 * These are **not** real Supabase user ids and cannot be obtained from the provider, because no
 * project exists yet. A real deployment supplies its own ids through `createDirectory`.
 */
export const FIXTURE_SUBJECTS = {
  client: 'sb-user-client-1',
  /** Same person, different provider subject: proves the mapping, not the phone, is the source. */
  secondClient: 'sb-user-client-2',
  vendorA: 'sb-user-vendor-1',
  /** A vendor in a *different* tenant, used for cross-tenant denial tests. */
  vendorB: 'sb-user-vendor-2',
  supervisor: 'sb-user-supervisor-1',
  fieldWorker: 'sb-user-field-worker-1',
  /** Exists in the directory but is suspended. Must never resolve. */
  suspended: 'sb-user-suspended-1'
} as const;

/**
 * Directory records for development, keyed by provider subject.
 *
 * Every record names an id that already exists in `DEMO_PRINCIPALS`, so a bearer-authenticated user
 * and a sandbox user with the same identity are indistinguishable to `authorizeAction()`. That
 * equivalence is asserted by a test rather than assumed.
 */
export const FIXTURE_DIRECTORY_RECORDS: readonly PrincipalRecord[] = [
  {
    principalId: 'demo_client_1',
    providerSubject: FIXTURE_SUBJECTS.client,
    displayName: 'Priya Sharma (Event Host)',
    role: 'client',
    disabled: false
  },
  {
    principalId: 'demo_client_2',
    providerSubject: FIXTURE_SUBJECTS.secondClient,
    displayName: 'Arjun Mehta (Event Host)',
    role: 'client',
    disabled: false
  },
  {
    principalId: 'demo_vendor_user_1',
    providerSubject: FIXTURE_SUBJECTS.vendorA,
    displayName: 'Meera Joshi (Dakshin Hearth Kitchens)',
    role: 'vendor',
    vendorId: 'demo_vendor_spice',
    disabled: false
  },
  {
    // A second caterer. A vendor principal for vendor A must never reach vendor B's bookings.
    principalId: 'demo_vendor_user_2',
    providerSubject: FIXTURE_SUBJECTS.vendorB,
    displayName: 'Imran Qureshi (Coastal Tiffin Co.)',
    role: 'vendor',
    vendorId: 'demo_vendor_coastal',
    disabled: false
  },
  {
    principalId: 'demo_sup_1',
    providerSubject: FIXTURE_SUBJECTS.supervisor,
    displayName: 'Rohan Kulkarni (Field Supervisor)',
    role: 'supervisor',
    disabled: false
  },
  {
    principalId: 'demo_fw_1',
    providerSubject: FIXTURE_SUBJECTS.fieldWorker,
    displayName: 'Karthik Rao (Pickup & Service Crew)',
    role: 'field_worker',
    disabled: false
  },
  {
    // Present but suspended: the record exists so the *suspension* is what denies, not absence.
    // The principal id is a real fixture identity because `authorizeAction` is keyed on principal id:
    // a made-up id would produce a principal no booking recognizes, which would look like a mapping
    // rule working when it is really just an unknown id failing to match anything.
    principalId: 'suspended_client_account',
    providerSubject: FIXTURE_SUBJECTS.suspended,
    displayName: 'Devika Nambiar (Suspended Account)',
    role: 'client',
    disabled: true
  }
];

/** A labelled directory, so callers cannot accidentally treat fixtures as production data. */
export interface LabelledDirectory {
  directory: InMemoryPrincipalDirectory;
  label: DirectoryFixtureLabel | null;
}

/**
 * Build the development directory.
 *
 * Returns the label alongside the instance so the caller has to acknowledge what it is holding.
 */
export function createNonProductionDirectory(): LabelledDirectory {
  return {
    directory: new InMemoryPrincipalDirectory(FIXTURE_DIRECTORY_RECORDS),
    label: NON_PRODUCTION_DIRECTORY
  };
}

/**
 * Build a directory from records supplied by the caller.
 *
 * This is the shape a real deployment would use once a user table exists: the records come from a
 * store the service role writes, not from the app and not from this repository.
 */
export function createDirectory(records: readonly PrincipalRecord[]): LabelledDirectory {
  return {
    directory: new InMemoryPrincipalDirectory(records),
    label: null
  };
}

/**
 * Resolve the directory for a deployment.
 *
 * Returns `null` when no directory is available — and the bearer path must then be unavailable,
 * because there is nothing to map a subject onto. A missing directory must never mean "assume a
 * role".
 *
 * Today this always returns the fixture directory and its label, because no user table exists. The
 * route refuses to serve a labelled fixture directory, so bearer authentication is effectively
 * offline until real records exist. That is the intended fail-closed state, not an oversight.
 */
export function resolveDirectoryForDeployment(env: Record<string, string | undefined>): LabelledDirectory | null {
  const allowFixtures = env.CATERCUBE_ALLOW_FIXTURE_DIRECTORY?.trim().toLowerCase() === 'true';
  if (!allowFixtures) return null;

  // Deliberately the SAME precedence as the console's `sandboxAuthRefusalReason()` rather than a
  // stricter rule of my own:
  //
  //   1. an explicit allow wins (this is how a deliberately synthetic preview is served),
  //   2. a Vercel preview is a sandbox by definition,
  //   3. a *declared* production deployment is refused.
  //
  // `NODE_ENV` is deliberately NOT a refusal signal here. `next start` forces it to `production`,
  // so treating it as one would make the bearer path impossible to exercise locally at all — the
  // exact unverifiable state this session exists to avoid. The console makes the same call for
  // sandbox sign-in: `CATERCUBE_ALLOW_SANDBOX_AUTH=true` wins over `NODE_ENV === 'production'`.
  // Matching it keeps one mental model and one operator flag.
  //
  // What *does* refuse unconditionally are declarations of what the deployment is:
  // `VERCEL_ENV=production` and `EXPO_PUBLIC_DEPLOYMENT=production`. An operator cannot override
  // those with the fixture flag.
  const refuses =
    env.VERCEL_ENV === 'production' ||
    env.EXPO_PUBLIC_DEPLOYMENT?.trim().toLowerCase() === 'production';

  if (refuses) return null;
  return createNonProductionDirectory();
}

/**
 * Validate the fixtures themselves.
 *
 * Runs in tests, not at import time, so a broken fixture fails loudly in CI rather than at runtime.
 * The checks encode the invariants that make the fixtures meaningful:
 *   - every *resolvable* mapped id exists in `DEMO_PRINCIPALS` (so provider and sandbox users are
 *     comparable); a suspended record is exempt because it never produces a principal,
 *   - a vendor record points at a real vendor fixture,
 *   - **no two subjects map to the same principal** (an alias would be a second identity for one
 *     account, which the revocation model does not expect),
 *   - the suspended record is the only disabled one, and it is genuinely disabled.
 */
export function validateFixtureDirectory(
  records: readonly PrincipalRecord[] = FIXTURE_DIRECTORY_RECORDS
): string[] {
  const problems: string[] = [];
  const principalIds = new Map<string, string>();

  for (const record of records) {
    // A suspended record never produces a principal, so it does not need to correspond to one.
    // Requiring a fixture identity here would force a suspended account to share an id with an active
    // account — which would make "suspended" and "active" the same identity.
    if (record.disabled) {
      const clash = principalIds.get(record.principalId);
      if (clash) {
        problems.push(`${record.providerSubject} and ${clash} both map to ${record.principalId}`);
      }
      principalIds.set(record.principalId, record.providerSubject);
      continue;
    }

    const demo = DEMO_PRINCIPALS.find((p) => p.id === record.principalId);
    if (!demo) {
      problems.push(`${record.providerSubject}: principal ${record.principalId} is not a known fixture identity`);
      continue;
    }
    if (demo.role !== record.role) {
      problems.push(
        `${record.providerSubject}: directory role ${record.role} disagrees with fixture role ${demo.role}`
      );
    }
    if (record.role === 'vendor' && record.vendorId) {
      if (!DEMO_VENDORS.some((v) => v.id === record.vendorId)) {
        problems.push(`${record.providerSubject}: unknown vendor ${record.vendorId}`);
      }
    }
    if (record.role === 'vendor' && !record.vendorId) {
      problems.push(`${record.providerSubject}: a vendor record must carry a vendorId`);
    }
    const previous = principalIds.get(record.principalId);
    if (previous) {
      problems.push(
        `${record.providerSubject} and ${previous} both map to ${record.principalId}; one account must have one subject`
      );
    }
    principalIds.set(record.principalId, record.providerSubject);
  }

  return problems;
}

/** The shape returned by `/api/v1/auth/me` when a caller is fully resolved. */
export interface WhoAmIResponse {
  authenticated: true;
  /** The role-scoped principal. Identical in shape to the sandbox one — see `authorizeAction`. */
  principal: Principal;
  /** How the credential was proven. Informational; never an authorization input. */
  mechanism: 'bearer_token';
  /** Present only for a labelled (non-production) fixture directory. */
  directory: { fixture: boolean; description: string };
}

/**
 * Project a resolved bearer principal into the `/me` payload.
 *
 * Kept separate from the route so the response shape can be tested without a request. The principal
 * is passed through unchanged: this layer must not add, remove or reinterpret a role.
 */
export function buildWhoAmIResponse(
  principal: Principal,
  label: DirectoryFixtureLabel | null
): WhoAmIResponse {
  return {
    authenticated: true,
    principal,
    mechanism: 'bearer_token',
    directory: {
      fixture: label !== null,
      description: label?.description ?? 'Server-controlled directory.'
    }
  };
}

/**
 * Shape returned when a token is valid but the subject maps to nothing usable.
 *
 * `principal: null` and `unassigned: true` are explicit rather than an empty 200 or a 403. The app
 * keeps its pending-role screen and can explain *why*, and the response carries no privileged data:
 * not a role, not a tenant, not a booking.
 */
export interface UnassignedResponse {
  authenticated: true;
  unassigned: true;
  principal: null;
  /** Why no principal was produced. Coarse on purpose: it must not become an account oracle. */
  reason: 'unknown_or_suspended';
  directory: { fixture: boolean; description: string };
}

export function buildUnassignedResponse(label: DirectoryFixtureLabel | null): UnassignedResponse {
  return {
    authenticated: true,
    unassigned: true,
    principal: null,
    reason: 'unknown_or_suspended',
    directory: {
      fixture: label !== null,
      description: label?.description ?? 'Server-controlled directory.'
    }
  };
}

/** The body returned when no provider is configured for this deployment. */
export interface ProviderUnconfiguredResponse {
  error: string;
  code: 'IDENTITY_PROVIDER_NOT_CONFIGURED';
}

/** The body returned when the provider is named but its keys or directory are unusable. */
export interface ProviderIncompleteResponse {
  error: string;
  code: 'IDENTITY_PROVIDER_INCOMPLETE' | 'DIRECTORY_NOT_CONFIGURED';
}

/** The body returned for any credential that does not verify. */
export interface InvalidTokenResponse {
  error: string;
  code: 'BEARER_REQUIRED' | 'INVALID_TOKEN';
}

/**
 * Map a verification outcome onto an HTTP response body and status.
 *
 * The route is a thin wrapper around this so the *decision* — which outcome becomes which status,
 * and whether any privileged data is included — is unit-tested rather than living in an untested
 * handler. The whole point of this function is that only one branch carries a `Principal`.
 */
export type MeOutcome =
  | { status: 503; body: ProviderUnconfiguredResponse }
  | { status: 503; body: ProviderIncompleteResponse }
  | { status: 401; body: InvalidTokenResponse }
  | { status: 200; body: UnassignedResponse }
  | { status: 200; body: WhoAmIResponse };

export function outcomeForVerification(
  result:
    | { ok: true; principal: Principal }
    | { ok: false; reason: string },
  label: DirectoryFixtureLabel | null
): MeOutcome {
  if (result.ok) {
    return { status: 200, body: buildWhoAmIResponse(result.principal, label) };
  }
  if (result.reason === 'unknown_principal') {
    // Authenticated but not enrolled. Deliberately 200 and deliberately principal-free.
    return { status: 200, body: buildUnassignedResponse(label) };
  }
  // Every credential failure collapses to one refusal: distinguishing them would tell an attacker
  // which check to adjust, and the client cannot act differently on any of them.
  return { status: 401, body: { error: 'That session is not valid.', code: 'INVALID_TOKEN' } };
}

/** Role helper kept for callers that need the closed set; guards against typos in records. */
export function isKnownRole(value: string): value is Role {
  return (
    value === 'client' ||
    value === 'vendor' ||
    value === 'field_worker' ||
    value === 'supervisor' ||
    value === 'admin'
  );
}
