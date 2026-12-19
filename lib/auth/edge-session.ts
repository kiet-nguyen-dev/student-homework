import { jwtVerify } from "jose";
import type { NextRequest } from "next/server";
import type { SessionUser } from "@/lib/assignment-types";

const COOKIE_NAME = "app_session";

function getSecret() {
  const secret =
    process.env.AUTH_SECRET ?? "dev-only-change-in-production-secret";
  return new TextEncoder().encode(secret);
}

export async function getSessionFromRequest(
  request: NextRequest,
): Promise<SessionUser | null> {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecret());
    return {
      id: String(payload.id),
      username: String(payload.username),
      displayName: String(payload.displayName),
      role: payload.role as SessionUser["role"],
    };
  } catch {
    return null;
  }
}