import {
  SEED_COURSES,
  SEED_EXAMS,
  getSeedQuestionsForExam,
} from "@/lib/seed-data";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type {
  Course,
  Exam,
  ExamAttemptSummary,
  ExamWithProgress,
  Profile,
  Question,
} from "@/lib/types";

function mapCourseRow(row: {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  badge_label: string;
  total_questions: number;
  exam_count: number;
  domain_count: number;
}): Course {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    description: row.description,
    badgeLabel: row.badge_label,
    totalQuestions: row.total_questions,
    examCount: row.exam_count,
    domainCount: row.domain_count,
  };
}

function mapExamRow(row: {
  id: string;
  course_id: string;
  label: string;
  title: string;
  question_count: number;
  duration_minutes: number;
  passing_score: number;
  sort_order: number;
}): Exam {
  return {
    id: row.id,
    courseId: row.course_id,
    label: row.label,
    title: row.title,
    questionCount: row.question_count,
    durationMinutes: row.duration_minutes,
    passingScore: row.passing_score,
    sortOrder: row.sort_order,
  };
}

export async function getCourses(): Promise<Course[]> {
  if (!isSupabaseConfigured()) {
    return SEED_COURSES;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("courses")
    .select("*")
    .order("title");

  if (error || !data?.length) {
    return SEED_COURSES;
  }

  return data.map(mapCourseRow);
}

export async function getCourseBySlug(slug: string): Promise<Course | null> {
  const courses = await getCourses();
  return courses.find((course) => course.slug === slug) ?? null;
}

export async function getExamsForCourse(courseId: string): Promise<Exam[]> {
  if (!isSupabaseConfigured()) {
    return SEED_EXAMS.filter((exam) => exam.courseId === courseId).sort(
      (a, b) => a.sortOrder - b.sortOrder,
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("exams")
    .select("*")
    .eq("course_id", courseId)
    .order("sort_order");

  if (error || !data?.length) {
    return SEED_EXAMS.filter((exam) => exam.courseId === courseId).sort(
      (a, b) => a.sortOrder - b.sortOrder,
    );
  }

  return data.map(mapExamRow);
}

export async function getExamById(examId: string): Promise<Exam | null> {
  if (!isSupabaseConfigured()) {
    return SEED_EXAMS.find((exam) => exam.id === examId) ?? null;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("exams")
    .select("*")
    .eq("id", examId)
    .maybeSingle();

  if (error || !data) {
    return SEED_EXAMS.find((exam) => exam.id === examId) ?? null;
  }

  return mapExamRow(data);
}

export async function getQuestionsForExam(examId: string): Promise<Question[]> {
  if (!isSupabaseConfigured()) {
    return getSeedQuestionsForExam(examId);
  }

  const supabase = await createClient();
  const { data: questions, error } = await supabase
    .from("questions")
    .select(
      "id, exam_id, body, explanation, sort_order, choices ( id, question_id, body, is_correct )",
    )
    .eq("exam_id", examId)
    .order("sort_order");

  if (error || !questions?.length) {
    return getSeedQuestionsForExam(examId);
  }

  return questions.map((question) => ({
    id: question.id,
    examId: question.exam_id,
    body: question.body,
    explanation: question.explanation,
    sortOrder: question.sort_order,
    choices: (question.choices ?? []).map(
      (choice: {
        id: string;
        question_id: string;
        body: string;
        is_correct: boolean;
      }) => ({
        id: choice.id,
        questionId: choice.question_id,
        body: choice.body,
        isCorrect: choice.is_correct,
      }),
    ),
  }));
}

export async function getCurrentProfile(): Promise<Profile | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    return {
      id: user.id,
      email: user.email ?? "",
      fullName: user.user_metadata?.full_name ?? "Student",
      role: (user.user_metadata?.role as Profile["role"]) ?? "student",
    };
  }

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    role: profile.role,
  };
}

export async function getAttemptSummaries(
  userId: string | null,
  examIds: string[],
): Promise<Record<string, ExamAttemptSummary>> {
  const empty = Object.fromEntries(
    examIds.map((id) => [
      id,
      { examId: id, bestScore: null, passed: false, attemptCount: 0 },
    ]),
  ) as Record<string, ExamAttemptSummary>;

  if (!userId || !isSupabaseConfigured() || examIds.length === 0) {
    return empty;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("exam_attempts")
    .select("exam_id, score_percent, passed")
    .eq("user_id", userId)
    .in("exam_id", examIds);

  if (error || !data) {
    return empty;
  }

  for (const row of data) {
    const current = empty[row.exam_id];
    if (!current) continue;
    current.attemptCount += 1;
    if (current.bestScore === null || row.score_percent > current.bestScore) {
      current.bestScore = row.score_percent;
      current.passed = row.passed;
    }
  }

  return empty;
}

export async function getExamsWithProgress(
  courseId: string,
  userId: string | null,
): Promise<ExamWithProgress[]> {
  const exams = await getExamsForCourse(courseId);
  const summaries = await getAttemptSummaries(
    userId,
    exams.map((exam) => exam.id),
  );

  return exams.map((exam) => {
    const summary = summaries[exam.id];
    return {
      ...exam,
      bestScore: summary.bestScore,
      passed: summary.passed,
      attempted: summary.attemptCount > 0,
    };
  });
}

export function computeScore(
  questions: Question[],
  answers: Record<string, string>,
): { correct: number; total: number; percent: number } {
  let correct = 0;
  for (const question of questions) {
    const choiceId = answers[question.id];
    const match = question.choices.find((choice) => choice.id === choiceId);
    if (match?.isCorrect) correct += 1;
  }
  const total = questions.length;
  const percent = total === 0 ? 0 : Math.round((correct / total) * 100);
  return { correct, total, percent };
}