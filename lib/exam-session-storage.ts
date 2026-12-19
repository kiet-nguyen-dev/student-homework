import type { AnswerValue } from "@/lib/assignment-types";

const PREFIX = "hp-exam:";

export type TimedDraft = {
  startedAt: number;
  answers: Record<string, AnswerValue>;
};

function timedKey(assignmentId: string) {
  return `${PREFIX}timed:${assignmentId}`;
}

function readJson<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode / quota */
  }
}

export function readTimedDraft(assignmentId: string): TimedDraft | null {
  const draft = readJson<TimedDraft>(timedKey(assignmentId));
  if (!draft || typeof draft.startedAt !== "number") return null;
  return draft;
}

export function writeTimedDraft(assignmentId: string, draft: TimedDraft) {
  writeJson(timedKey(assignmentId), draft);
}

export function clearTimedDraft(assignmentId: string) {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(timedKey(assignmentId));
}

export function clearExamSessionStorage() {
  if (typeof window === "undefined") return;
  const toRemove: string[] = [];
  for (let i = 0; i < sessionStorage.length; i += 1) {
    const key = sessionStorage.key(i);
    if (key?.startsWith(PREFIX)) toRemove.push(key);
  }
  toRemove.forEach((key) => sessionStorage.removeItem(key));
}
