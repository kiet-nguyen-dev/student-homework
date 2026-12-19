"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Layers, Lock } from "lucide-react";
import type { UserRole } from "@/lib/assignment-types";
import { SITE_NAME } from "@/lib/display-titles";
import { clearExamSessionStorage } from "@/lib/exam-session-storage";

const COPY: Record<
  UserRole,
  { title: string; subtitle: string; submit: string }
> = {
  student: {
    title: "Welcome, Ngoc Truc",
    subtitle: "",
    submit: "Unlock Portal",
  },
  teacher: {
    title: "Welcome, teacher",
    subtitle: "Enter the teacher passcode to view and grade student attempts.",
    submit: "Unlock Portal",
  },
  admin: {
    title: "Welcome, admin",
    subtitle: "Enter the admin passcode to manage assignments.",
    submit: "Unlock Portal",
  },
};

export function LoginScreen() {
  const passwordRef = useRef<HTMLInputElement>(null);
  const [activeRole, setActiveRole] = useState<UserRole>("student");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [shake, setShake] = useState(false);

  const copy = COPY[activeRole];

  useEffect(() => {
    clearExamSessionStorage();
  }, []);

  function selectRole(role: UserRole) {
    setActiveRole(role);
    setError(null);
    passwordRef.current?.focus();
  }

  async function login() {
    const password = passwordRef.current?.value ?? "";
    setPending(true);
    setError(null);

    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password, role: activeRole }),
    });

    const payload = (await response.json()) as {
      error?: string;
      redirectTo?: string;
    };

    if (!response.ok) {
      setError(payload.error ?? "Incorrect passcode. Please try again.");
      setShake(true);
      window.setTimeout(() => setShake(false), 400);
      setPending(false);
      passwordRef.current?.select();
      return;
    }

    window.location.href = payload.redirectTo ?? "/student";
  }

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="header-left">
          <div className="brand">
            <span className="brand-icon">
              <Layers size={18} />
            </span>
            <span className="brand-text">
              <span className="brand-title">{SITE_NAME}</span>
            </span>
          </div>
        </div>
      </header>

      <main className="app-main">
        <section className="auth-wrapper">
          <div className={`auth-card${shake ? " shake" : ""}`}>
            <div className="auth-icon-wrap">
              <Lock size={28} />
            </div>
            <h2 className="auth-title">{copy.title}</h2>
            {copy.subtitle ? (
              <p className="auth-subtitle">{copy.subtitle}</p>
            ) : null}

            <form
              className="auth-form"
              autoComplete="off"
              onSubmit={(event) => {
                event.preventDefault();
                void login();
              }}
            >
              <div className="auth-input-group">
                <label htmlFor="auth-passcode">Access Passcode</label>
                <div className="auth-input-inner">
                  <input
                    id="auth-passcode"
                    ref={passwordRef}
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter access code..."
                    required
                    autoFocus
                    disabled={pending}
                  />
                  <button
                    type="button"
                    className="btn-input-eye"
                    title="Show/Hide Passcode"
                    onClick={() => setShowPassword((value) => !value)}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {error ? <div className="auth-error-msg">{error}</div> : null}

              <button
                type="submit"
                className="btn btn-primary w-100 btn-auth-submit"
                disabled={pending}
              >
                {pending ? "Verifying..." : copy.submit}
              </button>

              <div className="auth-role-row">
                <button
                  type="button"
                  className={`btn btn-sm ${activeRole === "teacher" ? "btn-primary" : "btn-secondary"}`}
                  disabled={pending}
                  onClick={() => selectRole("teacher")}
                >
                  Login as teacher
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${activeRole === "admin" ? "btn-primary" : "btn-secondary"}`}
                  disabled={pending}
                  onClick={() => selectRole("admin")}
                >
                  Login as admin
                </button>
              </div>

              {activeRole !== "student" ? (
                <button
                  type="button"
                  className="auth-back-student"
                  onClick={() => selectRole("student")}
                >
                  Back to student (Ngoc Truc)
                </button>
              ) : null}
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}