import type { SupabaseClient } from "@supabase/supabase-js";
import {
  isSupabaseConfigured,
  isSupabaseServiceRoleConfigured,
} from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Server-only client that bypasses RLS. Required because this app uses
 * cookie sessions, not Supabase Auth (so auth.uid() is never set).
 */
export function canUseDatabase(): boolean {
  return isSupabaseConfigured() && isSupabaseServiceRoleConfigured();
}

export function createDataClient(): SupabaseClient {
  return createAdminClient();
}