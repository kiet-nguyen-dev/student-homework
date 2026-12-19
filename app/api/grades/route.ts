import { NextResponse } from "next/server";
import type { QuestionGrade } from "@/lib/assignment-types";
import {
  getAttemptById,
  getQuestionGrades,
  saveQuestionGrades,
} from "@/lib/attempts/store";
import { canGradeAttempts } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { computeTeacherMaxScore, isTeacherGradedQuestion } from "@/lib/grading";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !canGradeAttempts(session.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const attemptId = new URL(request.url).searchParams.get("attemptId");
  if (!attemptId) {
    return NextResponse.json({ error: "Missing attemptId" }, { status: 400 });
  }

  const grades = await getQuestionGrades(attemptId);
  return NextResponse.json({ grades });
}

type GradeBody = {
  attemptId: string;
  grades: QuestionGrade[];
  gradeAdjustment?: number;
  feedback?: string | null;
};

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !canGradeAttempts(session.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as GradeBody;
  const attempt = await getAttemptById(body.attemptId);
  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
  }

  const exam = attempt.examSnapshot;
  const maxTeacherScore = exam
    ? computeTeacherMaxScore(exam)
    : attempt.maxTeacherScore;
  const allowedIds = new Set(
    exam?.questions.filter(isTeacherGradedQuestion).map((question) => question.id) ??
      body.grades.map((grade) => grade.questionId),
  );

  await saveQuestionGrades(
    body.attemptId,
    body.grades.filter((grade) => allowedIds.has(grade.questionId)),
    {
      gradeAdjustment: Number(body.gradeAdjustment ?? 0),
      feedback: body.feedback?.trim() ? body.feedback.trim() : null,
      gradedBy: session.id,
      maxTeacherScore,
    },
  );
  return NextResponse.json({ ok: true });
}