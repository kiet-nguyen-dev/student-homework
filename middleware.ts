import { NextResponse, type NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/auth/edge-session";
import type { SessionUser } from "@/lib/assignment-types";
import {
  copyResponseCookies,
  updateSession,
} from "@/lib/supabase/middleware";

const PUBLIC_PATHS = ["/", "/api/auth/login", "/api/supabase/health"];

function homeForRole(role: SessionUser["role"]) {
  if (role === "admin") return "/admin";
  if (role === "teacher") return "/teacher";
  return "/student";
}

function redirectWithCookies(
  request: NextRequest,
  supabaseResponse: NextResponse,
  targetPath: string,
) {
  const redirect = NextResponse.redirect(new URL(targetPath, request.url));
  copyResponseCookies(supabaseResponse, redirect);
  return redirect;
}

export async function middleware(request: NextRequest) {
  const supabaseResponse = await updateSession(request);
  const { pathname } = request.nextUrl;
  const session = await getSessionFromRequest(request);

  if (pathname === "/" && session) {
    return redirectWithCookies(
      request,
      supabaseResponse,
      homeForRole(session.role),
    );
  }

  if (PUBLIC_PATHS.some((path) => pathname === path)) {
    return supabaseResponse;
  }

  if (!session) {
    if (pathname.startsWith("/api/")) {
      const unauthorized = NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
      copyResponseCookies(supabaseResponse, unauthorized);
      return unauthorized;
    }
    return redirectWithCookies(request, supabaseResponse, "/");
  }

  if (
    pathname.startsWith("/admin") &&
    session.role !== "admin" &&
    session.role !== "teacher"
  ) {
    return redirectWithCookies(
      request,
      supabaseResponse,
      homeForRole(session.role),
    );
  }

  if (
    pathname.startsWith("/teacher") &&
    session.role !== "teacher" &&
    session.role !== "admin"
  ) {
    return redirectWithCookies(
      request,
      supabaseResponse,
      homeForRole(session.role),
    );
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};