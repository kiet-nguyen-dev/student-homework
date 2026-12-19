import { NextResponse } from "next/server";
import type { UserRole } from "@/lib/assignment-types";
import { createSession } from "@/lib/auth/session";
import { findUserByRole, toSessionUser, verifyPassword } from "@/lib/auth/users";

const VALID_ROLES: UserRole[] = ["admin", "teacher", "student"];

type LoginBody = {
  password?: unknown;
  role?: unknown;
};

export async function POST(request: Request) {
  let body: LoginBody;

  try {
    body = (await request.json()) as LoginBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const requestedRole = body?.role ?? "student";
  if (
    typeof requestedRole !== "string" ||
    !VALID_ROLES.includes(requestedRole as UserRole)
  ) {
    return NextResponse.json({ error: "Invalid role." }, { status: 400 });
  }

  const role = requestedRole as UserRole;
  const password = typeof body.password === "string" ? body.password : "";

  if (!password) {
    return NextResponse.json(
      { error: "Enter password..." },
      { status: 400 },
    );
  }

  let user;
  try {
    user = await findUserByRole(role);
  } catch {
    return NextResponse.json(
      { error: "Authentication service is unavailable. Please try again later." },
      { status: 503 },
    );
  }

  if (!user || !(await verifyPassword(user, password))) {
    return NextResponse.json(
      { error: "Invalid role or password." },
      { status: 401 },
    );
  }

  const sessionUser = toSessionUser(user);
  await createSession(sessionUser);

  const redirectTo =
    role === "admin" ? "/admin" : role === "teacher" ? "/teacher" : "/student";

  return NextResponse.json({ ok: true, redirectTo, user: sessionUser });
}
