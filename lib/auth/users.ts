import bcrypt from "bcryptjs";
import type { SessionUser, UserRole } from "@/lib/assignment-types";
import { canUseDatabase, createDataClient } from "@/lib/supabase/data-client";

export type AppUser = SessionUser & {
  passwordHash: string;
};

function mapUserRow(row: {
  id: string;
  username: string;
  display_name: string;
  password_hash: string;
  role: UserRole;
}): AppUser {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    passwordHash: row.password_hash,
  };
}

/**
 * Authentication must use database-backed accounts.
 *
 * Never fall back to checked-in demo users when Supabase is unavailable or
 * returns an error. That could silently restore publicly known credentials.
 */
export async function findUserByRole(
  role: UserRole,
): Promise<AppUser | undefined> {
  if (!canUseDatabase()) {
    throw new Error(
      "Supabase server configuration is required for authentication.",
    );
  }

  const supabase = createDataClient();
  const { data, error } = await supabase
    .from("app_users")
    .select("id, username, display_name, password_hash, role")
    .eq("role", role)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not query application users: ${error.message}`);
  }

  return data ? mapUserRow(data as Parameters<typeof mapUserRow>[0]) : undefined;
}

export async function verifyPassword(
  user: AppUser,
  password: string,
): Promise<boolean> {
  return bcrypt.compare(password, user.passwordHash);
}

export function toSessionUser(user: AppUser): SessionUser {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
  };
}
