"use client";

import Link from "next/link";
import {
  Bookmark,
  CircleHelp,
  Grid2x2,
  Layers,
  Search,
  SunMedium,
} from "lucide-react";
import type { SessionUser } from "@/lib/assignment-types";
import { SITE_NAME } from "@/lib/display-titles";
import { clearExamSessionStorage } from "@/lib/exam-session-storage";

type PortalHeaderProps = {
  user: SessionUser;
};

function homeHref(role: SessionUser["role"]) {
  if (role === "admin") return "/admin";
  if (role === "teacher") return "/teacher";
  return "/student";
}

export function PortalHeader({ user }: PortalHeaderProps) {
  async function logout() {
    clearExamSessionStorage();
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  return (
    <header className="app-header">
      <div className="header-left">
        <Link href={homeHref(user.role)} className="brand">
          <span className="brand-icon">
            <Layers size={18} />
          </span>
          <span className="brand-text">
            <span className="brand-title">{SITE_NAME}</span>
            <span className="brand-subtitle">
              {user.displayName} · {user.role}
            </span>
          </span>
        </Link>
      </div>

      <div className="header-right">
        <button type="button" className="btn-icon" aria-label="Search">
          <Search size={16} />
        </button>
        <button type="button" className="btn-icon" aria-label="Bookmarks">
          <Bookmark size={16} />
          <span className="badge-count">0</span>
        </button>
        <button type="button" className="btn-icon" aria-label="Theme">
          <SunMedium size={16} />
        </button>
        <button type="button" className="btn-icon" aria-label="Help">
          <CircleHelp size={16} />
        </button>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => void logout()}>
          Logout
        </button>
        <Link href="/student" className="btn btn-outline btn-sm">
          <Grid2x2 size={14} />
          Exams
        </Link>
        {user.role !== "student" ? (
          <Link href="/teacher" className="btn btn-outline btn-sm">
            Grade
          </Link>
        ) : null}
        {user.role !== "student" ? (
          <Link href="/admin" className="btn btn-outline btn-sm">
            Manage
          </Link>
        ) : null}
      </div>
    </header>
  );
}