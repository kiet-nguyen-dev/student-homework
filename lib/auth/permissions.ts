import type { UserRole } from "@/lib/assignment-types";

export function canTakeExam(role: UserRole) {
  return role === "student" || role === "teacher" || role === "admin";
}

export function canManageExams(role: UserRole) {
  return role === "teacher" || role === "admin";
}

export function canGradeAttempts(role: UserRole) {
  return role === "teacher" || role === "admin";
}