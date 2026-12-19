import { canUseDatabase, createDataClient } from "@/lib/supabase/data-client";

export type ExamSession = {
  id: string;
  assignmentId: string;
  userId: string;
  startedAt: string;
  deadlineAt: string;
  submittedAt: string | null;
};

type ExamSessionRecord = {
  id: string;
  exam_id: string;
  user_id: string;
  started_at: string;
  deadline_at: string;
  submitted_at: string | null;
};

function requireDatabase() {
  if (!canUseDatabase()) {
    throw new Error("A configured Supabase database is required for timed exams.");
  }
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

  return {
    id: row.id,
    assignmentId: row.exam_id,
    userId: row.user_id,
    startedAt: row.started_at,
    deadlineAt: row.deadline_at,
    submittedAt: row.submitted_at,
  };
}
