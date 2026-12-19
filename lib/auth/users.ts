import bcrypt from "bcryptjs";
import type { SessionUser, UserRole } from "@/lib/assignment-types";
import { canUseDatabase, createDataClient } from "@/lib/supabase/data-client";

export type AppUser = SessionUser & {
  passwordHash: string;
};

/** Pre-seeded accounts (passwords verified with bcrypt). Used when DB is offline. */
export const SEED_USERS: AppUser[] = [
  {
    id: "user-admin",
    username: "admin",
    displayName: "Admin",
    role: "admin",
    passwordHash:
      "$2b$10$9I/1ifyHfKkVHjpxguGd.OhSkTmCiTg4K5nan/RqC.QlHSEQ9w8p2",
  },
  {
    id: "user-teacher",
    username: "Kiet Nguyen",
    displayName: "Kiet Nguyen",
    role: "teacher",
    passwordHash:
      "$2b$10$9I/1ifyHfKkVHjpxguGd.OhSkTmCiTg4K5nan/RqC.QlHSEQ9w8p2",
  },
  {
    id: "user-student",
    username: "Ngọc Trúc",
    displayName: "Ngoc Truc",
    role: "student",
    passwordHash:
      "$2b$10$t9vOp189mYK58U7agrXEdOTS/jAic1gM0AgSJS4kU.RcynmmGCT5a",
  },
];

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

export async function findUserByRole(
  role: UserRole,
): Promise<AppUser | undefined> {
  if (canUseDatabase()) {
    const supabase = createDataClient();
    const { data, error } = await supabase
      .from("app_users")
      .select("id, username, display_name, password_hash, role")
      .eq("role", role)
      .maybeSingle();
    if (!error && data) {
      return mapUserRow(data as Parameters<typeof mapUserRow>[0]);
    }
  }

  return SEED_USERS.find((user) => user.role === role);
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