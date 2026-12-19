import type {
  AnswerValue,
  AssignmentAttemptRecord,
} from "@/lib/assignment-types";
import { canUseDatabase, createDataClient } from "@/lib/supabase/data-client";

type AttemptRow = {
  id: string;
  exam_id: string;
  user_id: string;
  student_display_name: string;
  attempted_at: string;
  answers_snapshot: Record<string, AnswerValue>;
  exams?: { max_score: number } | { max_score: number }[] | null;
  attempt_grades?:
    | {
        auto_score: number;
        teacher_score: number | null;
        final_grade: number;
        feedback: string | null;
      }
    | {
        auto_score: number;
        teacher_score: number | null;
        final_grade: number;
        feedback: string | null;
      }[]
    | null;
};

const ATTEMPT_SELECT =
  "id, exam_id, user_id, student_display_name, attempted_at, answers_snapshot, exams ( max_score ), attempt_grades ( auto_score, teacher_score, final_grade, feedback )";

function requireDatabase() {
  if (!canUseDatabase()) {
    throw new Error("Supabase must be configured.");
  }
}

function first<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function mapAttemptRow(row: AttemptRow): AssignmentAttemptRecord {
  const grading = first(row.attempt_grades);
  const exam = first(row.exams);
  return {
    id: row.id,
    assignmentId: row.exam_id,
    userId: row.user_id,
    studentDisplayName: row.student_display_name,
    answers: row.answers_snapshot ?? {},
    autoScore: Number(grading?.auto_score ?? 0),
    teacherScore:
      grading?.teacher_score === null || grading?.teacher_score === undefined
        ? null
        : Number(grading.teacher_score),
    finalGrade: Number(grading?.final_grade ?? 0),
    maxScore: Number(exam?.max_score ?? 0),
    feedback: grading?.feedback ?? null,
    completedAt: row.attempted_at,
  };
}

export async function saveTimedAttempt(input: {
  sessionId: string;
  assignmentId: string;
  userId: string;
  studentDisplayName: string;
  answers: Record<string, AnswerValue>;
  autoScore: number;
  maxScore: number;
}): Promise<AssignmentAttemptRecord> {
  requireDatabase();
  const supabase = createDataClient();
  const { data, error } = await supabase.rpc("submit_exam_attempt", {
    p_session_id: input.sessionId,
    p_exam_id: input.assignmentId,
    p_user_id: input.userId,
    p_student_display_name: input.studentDisplayName,
    p_answers: input.answers,
    p_auto_score: input.autoScore,
  });

  if (error) {
    throw new Error(`Could not submit the timed exam: ${error.message}`);
  }

  const row = (Array.isArray(data) ? data[0] : data) as {
    id: string;
    exam_id: string;
    user_id: string;
    student_display_name: string;
    attempted_at: string;
    answers_snapshot: Record<string, AnswerValue>;
  } | null;

  if (!row) throw new Error("The database did not return a saved attempt.");

  return {
    id: row.id,
    assignmentId: row.exam_id,
    userId: row.user_id,
    studentDisplayName: row.student_display_name,
    answers: row.answers_snapshot ?? input.answers,
    autoScore: input.autoScore,
    teacherScore: null,
    finalGrade: Math.min(input.autoScore, input.maxScore),
    maxScore: input.maxScore,
    feedback: null,
    completedAt: row.attempted_at,
  };
}

export async function getAttemptForStudent(
  assignmentId: string,
  userId: string,
): Promise<AssignmentAttemptRecord | null> {
  requireDatabase();
  const supabase = createDataClient();
  const { data, error } = await supabase
    .from("attempts")
    .select(ATTEMPT_SELECT)
    .eq("exam_id", assignmentId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error(`Could not load student attempt: ${error.message}`);
  return data ? mapAttemptRow(data as AttemptRow) : null;
}

export async function listAttemptsForTeacher(): Promise<AssignmentAttemptRecord[]> {
  requireDatabase();
  const supabase = createDataClient();
  const { data, error } = await supabase
    .from("attempts")
    .select(ATTEMPT_SELECT)
    .order("attempted_at", { ascending: false });

  if (error) throw new Error(`Could not load attempts for teacher: ${error.message}`);
  return (data ?? []).map((row) => mapAttemptRow(row as AttemptRow));
}

export async function getAttemptById(
  attemptId: string,
): Promise<AssignmentAttemptRecord | null> {
  requireDatabase();
  const supabase = createDataClient();
  const { data, error } = await supabase
    .from("attempts")
    .select(ATTEMPT_SELECT)
    .eq("id", attemptId)
    .maybeSingle();

  if (error) throw new Error(`Could not load attempt: ${error.message}`);
  return data ? mapAttemptRow(data as AttemptRow) : null;
}

export async function saveAttemptGrade(input: {
  attemptId: string;
  teacherScore: number | null;
  finalGrade: number;
  feedback: string | null;
  gradedBy: string;
}) {
  requireDatabase();
  const supabase = createDataClient();
  const { error } = await supabase.rpc("save_attempt_grading", {
    p_attempt_id: input.attemptId,
    p_teacher_score: input.teacherScore,
    p_final_grade: input.finalGrade,
    p_feedback: input.feedback,
    p_graded_by: input.gradedBy,
    p_graded_at: new Date().toISOString(),
  });

  if (error) {
    throw new Error(`Could not save attempt grades: ${error.message}`);
  }
}