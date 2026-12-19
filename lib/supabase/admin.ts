import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getSupabaseServiceRoleKey,
  getSupabaseUrl,
  isSupabaseServiceRoleConfigured,
} from "@/lib/env";

/**
 * Privileged Supabase client for trusted server tasks (migrations, admin APIs).
 * Requires SUPABASE_SERVICE_ROLE_KEY — never expose to the browser.
 */
export function createAdminClient(): SupabaseClient {
  if (!isSupabaseServiceRoleConfigured()) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured");
  }

  return createClient(getSupabaseUrl(), getSupabaseServiceRoleKey(), {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}