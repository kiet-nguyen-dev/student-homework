import {
  getSupabaseAnonKey,
  getSupabaseUrl,
  isSupabaseConfigured,
  isSupabaseServiceRoleConfigured,
} from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export type SupabaseConnectionStatus = {
  configured: boolean;
  connected: boolean;
  authHealthOk: boolean;
  serverClientOk: boolean;
  serviceRoleConfigured: boolean;
  url?: string;
  error?: string;
};

async function checkAuthHealth(): Promise<{ ok: boolean; error?: string }> {
  const url = getSupabaseUrl();
  const key = getSupabaseAnonKey();

  try {
    const response = await fetch(`${url}/auth/v1/health`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `Auth API returned HTTP ${response.status}`,
      };
    }

    return { ok: true };
  } catch (cause) {
    const message =
      cause instanceof Error ? cause.message : "Failed to reach Supabase Auth";
    return { ok: false, error: message };
  }
}

async function checkServerClient(): Promise<{ ok: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.getSession();
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (cause) {
    const message =
      cause instanceof Error ? cause.message : "Server client check failed";
    return { ok: false, error: message };
  }
}

/** Verifies env vars and connectivity without querying application tables. */
export async function testSupabaseConnection(): Promise<SupabaseConnectionStatus> {
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      connected: false,
      authHealthOk: false,
      serverClientOk: false,
      serviceRoleConfigured: isSupabaseServiceRoleConfigured(),
      error:
        "Missing NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)",
    };
  }

  const url = getSupabaseUrl();
  const [authHealth, serverClient] = await Promise.all([
    checkAuthHealth(),
    checkServerClient(),
  ]);

  const connected = authHealth.ok && serverClient.ok;
  const error = !authHealth.ok
    ? authHealth.error
    : !serverClient.ok
      ? serverClient.error
      : undefined;

  return {
    configured: true,
    connected,
    authHealthOk: authHealth.ok,
    serverClientOk: serverClient.ok,
    serviceRoleConfigured: isSupabaseServiceRoleConfigured(),
    url,
    error,
  };
}