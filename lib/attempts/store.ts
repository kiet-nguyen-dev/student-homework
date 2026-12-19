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
  } catch {
    return fallback;
  }
}

async function writeJsonFile<T>(filePath: string, value: T) {
  await ensureDataDir();
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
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

  if (canUseDatabase()) {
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

    if (!error && data) {
      const attempt = mapAttemptRow(data as AttemptRow);
      await supabase.from("attempt_question_grades").delete().eq("attempt_id", attempt.id);
      await supabase.from("attempt_grades").upsert({
        attempt_id: attempt.id,
        auto_score: input.autoScore,
        auto_max: input.maxAutoScore,
        teacher_score: null,
        teacher_max: input.maxTeacherScore,
        adjustment: 0,
        feedback: null,
        graded_by: null,
        graded_at: null,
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
  if (canUseDatabase()) {
    const supabase = createDataClient();
    const { data } = await supabase
      .from("attempts")
      .select(ATTEMPT_SELECT)
      .eq("exam_id", assignmentId)
      .eq("user_id", userId)
      .maybeSingle();
    if (data) return mapAttemptRow(data as AttemptRow);
  }

  const attempts = await readJsonFile<AssignmentAttemptRecord[]>(ATTEMPTS_FILE, []);
  const found = attempts.find(
    (item) => item.assignmentId === assignmentId && item.userId === userId,
  );
  return found ? normalizeAttempt(found) : null;
}

export async function listAttemptsForTeacher(): Promise<AssignmentAttemptRecord[]> {
  if (canUseDatabase()) {
    const supabase = createDataClient();
    const { data } = await supabase
      .from("attempts")
      .select(ATTEMPT_SELECT)
      .order("attempted_at", { ascending: false });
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
  if (canUseDatabase()) {
    const supabase = createDataClient();
    const { data } = await supabase
      .from("attempts")
      .select(ATTEMPT_SELECT)
      .eq("id", attemptId)
      .maybeSingle();
    if (!data) return null;
    return mapAttemptRow(data as AttemptRow);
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

  if (canUseDatabase()) {
    const supabase = createDataClient();
    await supabase.from("attempt_question_grades").delete().eq("attempt_id", attemptId);
    if (grades.length > 0) {
      await supabase.from("attempt_question_grades").insert(
        grades.map((grade) => ({
          attempt_id: attemptId,
          question_id: grade.questionId,
          question_type: grade.questionType ?? "essay",
          teacher_score: grade.teacherScore,
          teacher_feedback: grade.teacherFeedback,
          max_points: grade.maxPoints,
        })),
      );
    }
    await supabase
      .from("attempt_grades")
      .update({
        teacher_score: teacherScore,
        teacher_max: extras.maxTeacherScore,
        adjustment: extras.gradeAdjustment,
        feedback: extras.feedback,
        graded_by: extras.gradedBy,
        graded_at: new Date().toISOString(),
      })
      .eq("attempt_id", attemptId);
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
  if (canUseDatabase()) {
    const supabase = createDataClient();
    const { data } = await supabase
      .from("attempt_question_grades")
      .select("*")
      .eq("attempt_id", attemptId);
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