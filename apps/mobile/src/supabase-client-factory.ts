/**
 * D-012 — constructs the real `@supabase/supabase-js` client for the mobile app.
 *
 * Kept in its own module so that everything else (the adapter, the session manager, every test) can be
 * exercised without importing a networking SDK. Only `App.tsx` / the app bootstrap should import this.
 *
 * ## Options chosen, and why
 *
 * | Option | Value | Reason |
 * | --- | --- | --- |
 * | `persistSession` | `false` | `SecureSessionManager` is the only persistence owner. The SDK's default storage on React Native is **unencrypted**, so letting it persist would put a refresh token outside the keychain. |
 * | `autoRefreshToken` | `false` | Refresh is driven explicitly by `SecureSessionManager`, so expiry/refresh behaviour is deterministic and testable rather than a background timer. |
 * | `detectSessionInUrl` | `false` | There is no URL on native; leaving it on makes sign-in appear to hang. |
 * | `flowType` | `'pkce'` | Irrelevant for OTP (no redirect), but the safe default if a browser-based provider is added later. |
 *
 * ## What this file does NOT do
 *
 * It never receives, stores or reads a secret. Only the publishable (anon) key is used, which is public
 * by design and embedded in the app bundle. The `service_role` key must never appear here.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ProviderConfig } from './secure-session';
import type { SupabaseAuthLike, SupabaseClientFactory } from './supabase-session-provider';

/**
 * Real factory. Passed to `createSupabaseSessionProvider` by the app bootstrap.
 *
 * The return value is narrowed to `SupabaseAuthLike` so the adapter only ever sees the methods it uses.
 */
export const createSupabaseClientFactory: SupabaseClientFactory = (
  config: ProviderConfig
): SupabaseAuthLike => {
  const client: SupabaseClient = createClient(config.projectUrl, config.publishableKey, {
    auth: {
      // See the table above: persistence belongs to SecureStore via SecureSessionManager.
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      flowType: 'pkce'
    }
  });

  // `client.auth` already satisfies `SupabaseAuthLike`; the cast documents that we depend on the
  // subset, not the whole surface.
  return client.auth as unknown as SupabaseAuthLike;
};
