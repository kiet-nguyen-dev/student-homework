import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import type {
  AnswerValue,
  AssignmentDocument,
  AssignmentAttemptRecord,
  QuestionGrade,
} from "@/lib/assignment-types";
import { canUseDatabase, createDataClient } from "@/lib/supabase/data-client";

const DATA_DIR = path.join(process.cwd(), "data");
const ATTEMPTS_FILE = path.join(DATA_DIR, "attempts.json");
const GRADES_FILE = path.join(DATA_DIR, "question-grades.json");

type GradeStore = Record<string, QuestionGrade[]>;

type AttemptRow = {
  id: string;
  exam_id: string;
  user_id: string;
  student_display_name: string;
  attempted_at: string;
  answers_snapshot: Record<string, AnswerValue>;
  exam_snapshot: AssignmentDocument | null;
  attempt_grades?:
    | {
        auto_score: number;
        auto_max: number;
        teacher_score: number | null;
        teacher_max: number;
        adjustment: number;
        feedback: string | null;
      }
    | {
        auto_score: number;
        auto_max: number;
        teacher_score: number | null;
        teacher_max: number;
        adjustment: number;
        feedback: string | null;
      }[]
    | null;
};

const ATTEMPT_SELECT =
  "id, exam_id, user_id, student_display_name, attempted_at, answers_snapshot, exam_snapshot, attempt_grades ( auto_score, auto_max, teacher_score, teacher_max, adjustment, feedback )";

function useDatabaseOrDevelopmentFiles(): boolean {
  if (canUseDatabase()) return true;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Supabase must be configured in production. Local JSON persistence is disabled.",
    );
  }
  return false;
}

function emptyGrading() {
  return {
    autoScore: 0,
    maxAutoScore: 0,
    teacherScore: null as number | null,
    maxTeacherScore: 0,
    gradeAdjustment: 0,
    feedback: null as string | null,
  };
}

function gradingFromEmbed(row: AttemptRow) {
  const embedded = Array.isArray(row.attempt_grades)
    ? row.attempt_grades[0]
    : row.attempt_grades;
  if (!embedded) return emptyGrading();
  return {
    autoScore: Number(embedded.auto_score),
    maxAutoScore: Number(embedded.auto_max),
    teacherScore:
      embedded.teacher_score === null || embedded.teacher_score === undefined
        ? null
        : Number(embedded.teacher_score),
    maxTeacherScore: Number(embedded.teacher_max),
    gradeAdjustment: Number(embedded.adjustment),
    feedback: embedded.feedback ?? null,
  };
}

function mapAttemptRow(row: AttemptRow): AssignmentAttemptRecord {
  const grading = gradingFromEmbed(row);
  return {
    id: row.id,
    assignmentId: row.exam_id,
    userId: row.user_id,
    studentDisplayName: row.student_display_name,
    answers: row.answers_snapshot ?? {},
    examSnapshot: row.exam_snapshot ?? null,
    completedAt: row.attempted_at,
    ...grading,
  };
}

function normalizeAttempt(record: AssignmentAttemptRecord): AssignmentAttemptRecord {
  return {
    ...record,
    examSnapshot: record.examSnapshot ?? null,
    teacherScore: record.teacherScore ?? null,
    maxTeacherScore: record.maxTeacherScore ?? 0,
    gradeAdjustment: record.gradeAdjustment ?? 0,
    feedback: record.feedback ?? null,
  };
}

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return fallback;
    }
    throw error;
  }
}

async function writeJsonFile<T>(filePath: string, value: T) {
  await ensureDataDir();
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function saveAggregateAndQuestionGrades(input: {
  attemptId: string;
  autoScore: number;
  maxAutoScore: number;
  teacherScore: number | null;
  maxTeacherScore: number;
  gradeAdjustment: number;
  feedback: string | null;
  gradedBy: string | null;
  gradedAt: string | null;
  grades: QuestionGrade[];
}) {
  const supabase = createDataClient();
  const { error } = await supabase.rpc("save_attempt_grading", {
    p_attempt_id: input.attemptId,
    p_auto_score: input.autoScore,
    p_auto_max: input.maxAutoScore,
    p_teacher_score: input.teacherScore,
    p_teacher_max: input.maxTeacherScore,
    p_adjustment: input.gradeAdjustment,
    p_feedback: input.feedback,
    p_graded_by: input.gradedBy,
    p_graded_at: input.gradedAt,
    p_question_grades: input.grades,
  });

  if (error) {
    throw new Error(`Could not save attempt grades: ${error.message}`);
  }
}

export async function saveTimedAttempt(input: {
  sessionId: string;
  assignmentId: string;
  userId: string;
  studentDisplayName: string;
  answers: Record<string, AnswerValue>;
  examSnapshot: AssignmentDocument;
  autoScore: number;
  maxAutoScore: number;
  maxTeacherScore: number;
}): Promise<AssignmentAttemptRecord> {
  if (!canUseDatabase()) {
    throw new Error("Timed exam submission requires a configured Supabase database.");
  }

  const supabase = createDataClient();
  const { data, error } = await supabase.rpc("submit_exam_attempt", {
    p_session_id: input.sessionId,
    p_exam_id: input.assignmentId,
    p_user_id: input.userId,
    p_student_display_name: input.studentDisplayName,
    p_answers: input.answers,
    p_exam_snapshot: input.examSnapshot,
    p_auto_score: input.autoScore,
    p_auto_max: input.maxAutoScore,
    p_teacher_max: input.maxTeacherScore,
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
    exam_snapshot: AssignmentDocument | null;
  } | null;

  if (!row) throw new Error("The database did not return a saved attempt.");

  return {
    id: row.id,
    assignmentId: row.exam_id,
    userId: row.user_id,
    studentDisplayName: row.student_display_name,
    answers: row.answers_snapshot ?? input.answers,
    examSnapshot: null,
    autoScore: input.autoScore,
    maxAutoScore: input.maxAutoScore,
    teacherScore: null,
    maxTeacherScore: input.maxTeacherScore,
    gradeAdjustment: 0,
    feedback: null,
    completedAt: row.attempted_at,
  };
}

export async function saveLatestAttempt(input: {
  assignmentId: string;
  userId: string;
  studentDisplayName: string;
  answers: Record<string, AnswerValue>;
  examSnapshot: AssignmentDocument;
  autoScore: number;
  maxAutoScore: number;
  maxTeacherScore: number;
  completedAt: string;
}): Promise<AssignmentAttemptRecord> {
  const record: AssignmentAttemptRecord = {
    id: randomUUID(),
    assignmentId: input.assignmentId,
    userId: input.userId,
    studentDisplayName: input.studentDisplayName,
    answers: input.answers,
    examSnapshot: input.examSnapshot,
    autoScore: input.autoScore,
    maxAutoScore: input.maxAutoScore,
    teacherScore: null,
    maxTeacherScore: input.maxTeacherScore,
    gradeAdjustment: 0,
    feedback: null,
    completedAt: input.completedAt,
  };

  if (useDatabaseOrDevelopmentFiles()) {
    const supabase = createDataClient();
    const { data, error } = await supabase
      .from("attempts")
      .upsert(
        {
          exam_id: input.assignmentId,
          user_id: input.userId,
          student_display_name: input.studentDisplayName,
          answers_snapshot: input.answers,
          exam_snapshot: input.examSnapshot,
          attempted_at: input.completedAt,
        },
        { onConflict: "exam_id,user_id" },
      )
      .select(ATTEMPT_SELECT)
      .single();

    if (error || !data) {
      throw new Error(
        `Could not save the exam attempt: ${error?.message ?? "No row returned"}`,
      );
    }

    const attempt = mapAttemptRow(data as AttemptRow);
    await saveAggregateAndQuestionGrades({
      attemptId: attempt.id,
      autoScore: input.autoScore,
      maxAutoScore: input.maxAutoScore,
      teacherScore: null,
      maxTeacherScore: input.maxTeacherScore,
      gradeAdjustment: 0,
      feedback: null,
      gradedBy: null,
      gradedAt: null,
      grades: [],
    });

    return {
      ...attempt,
      autoScore: input.autoScore,
      maxAutoScore: input.maxAutoScore,
      teacherScore: null,
      maxTeacherScore: input.maxTeacherScore,
      gradeAdjustment: 0,
      feedback: null,
      examSnapshot: input.examSnapshot,
    };
  }

  const attempts = await readJsonFile<AssignmentAttemptRecord[]>(ATTEMPTS_FILE, []);
  const previous = attempts.find(
    (item) =>
      item.assignmentId === input.assignmentId && item.userId === input.userId,
  );
  const withoutPrevious = attempts.filter((item) => item !== previous);
  withoutPrevious.push(record);
  await writeJsonFile(ATTEMPTS_FILE, withoutPrevious);

  const gradeStore = await readJsonFile<GradeStore>(GRADES_FILE, {});
  if (previous) delete gradeStore[previous.id];
  await writeJsonFile(GRADES_FILE, gradeStore);

  return record;
}

export async function getAttemptForStudent(
  assignmentId: string,
  userId: string,
): Promise<AssignmentAttemptRecord | null> {
  if (useDatabaseOrDevelopmentFiles()) {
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

  const attempts = await readJsonFile<AssignmentAttemptRecord[]>(ATTEMPTS_FILE, []);
  const found = attempts.find(
    (item) => item.assignmentId === assignmentId && item.userId === userId,
  );
  return found ? normalizeAttempt(found) : null;
}

export async function listAttemptsForTeacher(): Promise<AssignmentAttemptRecord[]> {
  if (useDatabaseOrDevelopmentFiles()) {
    const supabase = createDataClient();
    const { data, error } = await supabase
      .from("attempts")
      .select(ATTEMPT_SELECT)
      .order("attempted_at", { ascending: false });

    if (error) throw new Error(`Could not load attempts for teacher: ${error.message}`);
    return (data ?? []).map((row) => mapAttemptRow(row as AttemptRow));
  }

  const attempts = await readJsonFile<AssignmentAttemptRecord[]>(ATTEMPTS_FILE, []);
  return attempts
    .map(normalizeAttempt)
    .sort(
      (a, b) =>
        new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
    );
}

export async function getAttemptById(
  attemptId: string,
): Promise<AssignmentAttemptRecord | null> {
  if (useDatabaseOrDevelopmentFiles()) {
    const supabase = createDataClient();
    const { data, error } = await supabase
      .from("attempts")
      .select(ATTEMPT_SELECT)
      .eq("id", attemptId)
      .maybeSingle();

    if (error) throw new Error(`Could not load attempt: ${error.message}`);
    return data ? mapAttemptRow(data as AttemptRow) : null;
  }

  const attempts = await readJsonFile<AssignmentAttemptRecord[]>(ATTEMPTS_FILE, []);
  const found = attempts.find((item) => item.id === attemptId);
  return found ? normalizeAttempt(found) : null;
}

export async function saveQuestionGrades(
  attemptId: string,
  grades: QuestionGrade[],
  extras: {
    gradeAdjustment: number;
    feedback: string | null;
    gradedBy: string;
    maxTeacherScore: number;
  },
) {
  const teacherScore = grades.some((grade) => grade.teacherScore !== null)
    ? grades.reduce((sum, grade) => sum + (grade.teacherScore ?? 0), 0)
    : null;

  if (useDatabaseOrDevelopmentFiles()) {
    const supabase = createDataClient();
    const { data, error } = await supabase
      .from("attempt_grades")
      .select("auto_score, auto_max")
      .eq("attempt_id", attemptId)
      .single();

    if (error || !data) {
      throw new Error(
        `Could not load auto-score before saving teacher grades: ${error?.message ?? "No grade row"}`,
      );
    }

    await saveAggregateAndQuestionGrades({
      attemptId,
      autoScore: Number(data.auto_score),
      maxAutoScore: Number(data.auto_max),
      teacherScore,
      maxTeacherScore: extras.maxTeacherScore,
      gradeAdjustment: extras.gradeAdjustment,
      feedback: extras.feedback,
      gradedBy: extras.gradedBy,
      gradedAt: new Date().toISOString(),
      grades,
    });
    return;
  }

  const store = await readJsonFile<GradeStore>(GRADES_FILE, {});
  store[attemptId] = grades;
  await writeJsonFile(GRADES_FILE, store);

  const attempts = await readJsonFile<AssignmentAttemptRecord[]>(ATTEMPTS_FILE, []);
  const next = attempts.map((item) =>
    item.id === attemptId
      ? {
          ...normalizeAttempt(item),
          teacherScore,
          maxTeacherScore: extras.maxTeacherScore,
          gradeAdjustment: extras.gradeAdjustment,
          feedback: extras.feedback,
        }
      : item,
  );
  await writeJsonFile(ATTEMPTS_FILE, next);
}

export async function getQuestionGrades(
  attemptId: string,
): Promise<QuestionGrade[]> {
  if (useDatabaseOrDevelopmentFiles()) {
    const supabase = createDataClient();
    const { data, error } = await supabase
      .from("attempt_question_grades")
      .select("*")
      .eq("attempt_id", attemptId);

    if (error) throw new Error(`Could not load question grades: ${error.message}`);
    return (data ?? []).map((row) => ({
      questionId: row.question_id,
      questionType: row.question_type,
      teacherScore:
        row.teacher_score === null || row.teacher_score === undefined
          ? null
          : Number(row.teacher_score),
      teacherFeedback: row.teacher_feedback,
      maxPoints: Number(row.max_points),
    }));
  }

  const store = await readJsonFile<GradeStore>(GRADES_FILE, {});
  return store[attemptId] ?? [];
}
