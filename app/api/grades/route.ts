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

  try {
    const grades = await getQuestionGrades(attemptId);
    return NextResponse.json({ grades });
  } catch {
    return NextResponse.json(
      { error: "Could not load grades. Please retry." },
      { status: 503 },
    );
  }
}

type GradeBody = {
  attemptId?: unknown;
  grades?: unknown;
  gradeAdjustment?: unknown;
  feedback?: unknown;
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !canGradeAttempts(session.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: GradeBody;
  try {
    body = (await request.json()) as GradeBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (typeof body.attemptId !== "string" || !Array.isArray(body.grades)) {
    return NextResponse.json({ error: "Invalid grading request." }, { status: 400 });
  }

  try {
    const attempt = await getAttemptById(body.attemptId);
    if (!attempt) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }

    const exam = attempt.examSnapshot;
    if (!exam) {
      return NextResponse.json(
        { error: "The stored exam snapshot is unavailable; grading was not saved." },
        { status: 409 },
      );
    }

    const manualQuestions = exam.questions.filter(isTeacherGradedQuestion);
    const manualById = new Map(manualQuestions.map((question) => [question.id, question]));
    if (body.grades.length !== manualQuestions.length) {
      return NextResponse.json(
        { error: "Submit one grade for every teacher-graded question." },
        { status: 400 },
      );
    }

    const seen = new Set<string>();
    const normalizedGrades: QuestionGrade[] = [];

    for (const raw of body.grades) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return NextResponse.json({ error: "Invalid question grade." }, { status: 400 });
      }
      const grade = raw as Record<string, unknown>;
      if (typeof grade.questionId !== "string" || seen.has(grade.questionId)) {
        return NextResponse.json(
          { error: "Question grade IDs must be valid and unique." },
          { status: 400 },
        );
      }

      const question = manualById.get(grade.questionId);
      if (!question) {
        return NextResponse.json(
          { error: "A submitted grade does not belong to this exam." },
          { status: 400 },
        );
      }
      seen.add(question.id);

      const score = grade.teacherScore;
      if (
        score !== null &&
        (!isFiniteNumber(score) ||
          score < 0 ||
          score > question.points ||
          Math.round(score * 100) !== score * 100)
      ) {
        return NextResponse.json(
          { error: `Score for question ${question.id} must be between 0 and ${question.points} (maximum 2 decimals).` },
          { status: 400 },
        );
      }

      const questionFeedback = grade.teacherFeedback;
      if (
        questionFeedback !== null &&
        (typeof questionFeedback !== "string" || questionFeedback.length > 4000)
      ) {
        return NextResponse.json(
          { error: `Feedback for question ${question.id} is invalid or too long.` },
          { status: 400 },
        );
      }

      normalizedGrades.push({
        questionId: question.id,
        questionType: question.type,
        teacherScore: score as number | null,
        teacherFeedback: questionFeedback as string | null,
        // Always derive the maximum from the server-stored exam definition.
        maxPoints: question.points,
      });
    }

    const maxTeacherScore = computeTeacherMaxScore(exam);
    const teacherScore = normalizedGrades.some((grade) => grade.teacherScore !== null)
      ? normalizedGrades.reduce((sum, grade) => sum + (grade.teacherScore ?? 0), 0)
      : null;

    if (teacherScore !== null && teacherScore > maxTeacherScore) {
      return NextResponse.json(
        { error: "Teacher score exceeds the maximum score for this exam." },
        { status: 400 },
      );
    }

    const adjustment = body.gradeAdjustment ?? 0;
    if (
      !isFiniteNumber(adjustment) ||
      Math.abs(adjustment) > maxTeacherScore ||
      Math.round(adjustment * 100) !== adjustment * 100
    ) {
      return NextResponse.json(
        { error: `Grade adjustment must be between ${-maxTeacherScore} and ${maxTeacherScore}, with at most 2 decimals.` },
        { status: 400 },
      );
    }

    const feedback = body.feedback ?? null;
    if (feedback !== null && (typeof feedback !== "string" || feedback.length > 5000)) {
      return NextResponse.json(
        { error: "Overall feedback must be at most 5000 characters." },
        { status: 400 },
      );
    }

    await saveQuestionGrades(body.attemptId, normalizedGrades, {
      gradeAdjustment: adjustment,
      feedback: typeof feedback === "string" && feedback.trim() ? feedback.trim() : null,
      gradedBy: session.id,
      maxTeacherScore,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Could not save grades because the database operation failed. No success was recorded." },
      { status: 503 },
    );
  }
}
