import { canUseDatabase, createDataClient } from "@/lib/supabase/data-client";

export type ExamSessionRecord = {
  id: string;
  exam_id: string;
  user_id: string;
  started_at: string;
  deadline_at: string;
  submitted_at: string | null;
};

export type ExamSession = {
  id: string;
  assignmentId: string;
  userId: string;
  startedAt: string;
  deadlineAt: string;
  submittedAt: string | null;
};

function requireDatabase() {
  if (!canUseDatabase()) {
    throw new Error("A configured Supabase database is required for timed exams.");
  }
}

function mapSession(row: ExamSessionRecord): ExamSession {
  return {
    id: row.id,
    assignmentId: row.exam_id,
    userId: row.user_id,
    startedAt: row.started_at,
    deadlineAt: row.deadline_at,
    submittedAt: row.submitted_at,
  };
}

export async function startExamSession(input: {
  assignmentId: string;
  userId: string;
  durationMinutes: number;
}): Promise<ExamSession> {
  requireDatabase();
  const supabase = createDataClient();
  const { data, error } = await supabase.rpc("start_exam_session", {
    p_exam_id: input.assignmentId,
    p_user_id: input.userId,
    p_duration_minutes: input.durationMinutes,
  });

  if (error) {
    throw new Error(`Could not start exam session: ${error.message}`);
  }

  const row = (Array.isArray(data) ? data[0] : data) as ExamSessionRecord | null;
  if (!row) throw new Error("The database did not return an exam session.");
  return mapSession(row);
}

export async function getExamSession(
  sessionId: string,
  userId: string,
): Promise<ExamSession | null> {
  requireDatabase();
  const supabase = createDataClient();
  const { data, error } = await supabase
    .from("exam_sessions")
    .select("id, exam_id, user_id, started_at, deadline_at, submitted_at")
    .eq("id", sessionId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error(`Could not read exam session: ${error.message}`);
  return data ? mapSession(data as ExamSessionRecord) : null;
}

export async function markExamSessionSubmitted(
  sessionId: string,
  userId: string,
  submittedAt = new Date().toISOString(),
): Promise<void> {
  requireDatabase();
  const supabase = createDataClient();
  const { data, error } = await supabase
    .from("exam_sessions")
    .update({ submitted_at: submittedAt })
    .eq("id", sessionId)
    .eq("user_id", userId)
    .is("submitted_at", null)
    .gte("deadline_at", submittedAt)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(`Could not complete exam session: ${error.message}`);
  }
  if (!data) {
    throw new Error("This exam session has expired or has already been submitted.");
  }
}
