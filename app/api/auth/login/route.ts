import { NextResponse } from "next/server";
import type { UserRole } from "@/lib/assignment-types";
import { createSession } from "@/lib/auth/session";
import { findUserByRole, toSessionUser, verifyPassword } from "@/lib/auth/users";

type LoginBody = {
  password?: string;
  role?: UserRole;
};

export async function POST(request: Request) {
  const body = (await request.json()) as LoginBody;
  const role = body.role ?? "student";
  const password = String(body.password ?? "");

  if (!password) {
    return NextResponse.json(
      { error: "Enter password..." },
      { status: 400 },
    );
  }

  const user = await findUserByRole(role);
  if (!user || !(await verifyPassword(user, password))) {
    const hint =
      role === "student"
        ? "Wrong password for student."
        : `Wrong password for ${role}.`;
    return NextResponse.json({ error: hint }, { status: 401 });
  }

  const sessionUser = toSessionUser(user);
  await createSession(sessionUser);

  const redirectTo =
    role === "admin" ? "/admin" : role === "teacher" ? "/teacher" : "/student";

  return NextResponse.json({ ok: true, redirectTo, user: sessionUser });
}