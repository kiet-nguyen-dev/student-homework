import { NextResponse } from "next/server";
import { getAttemptById, saveAttemptGrade } from "@/lib/attempts/store";
import { loadAssignmentById } from "@/lib/assignments/loader";
import { canGradeAttempts } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { capFinalGrade } from "@/lib/grading";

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
    const attempt = await getAttemptById(attemptId);
    if (!attempt) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }
    return NextResponse.json({
      autoScore: attempt.autoScore,
      teacherScore: attempt.teacherScore,
      finalGrade: attempt.finalGrade,
      maxScore: attempt.maxScore,
      feedback: attempt.feedback,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not load grades. Please retry." },
      { status: 503 },
    );
  }
}

type GradeBody = {
  attemptId?: unknown;
  teacherScore?: unknown;
  finalGrade?: unknown;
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

  if (typeof body.attemptId !== "string") {
    return NextResponse.json({ error: "Invalid grading request." }, { status: 400 });
  }

  try {
    const attempt = await getAttemptById(body.attemptId);
    if (!attempt) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }

    const exam = await loadAssignmentById(attempt.assignmentId);
    if (!exam) {
      return NextResponse.json({ error: "Exam not found." }, { status: 404 });
    }

    const teacherScore = body.teacherScore ?? null;
    if (
      teacherScore !== null &&
      (!isFiniteNumber(teacherScore) ||
        teacherScore < 0 ||
        teacherScore > exam.maxScore ||
        Math.round(teacherScore * 100) !== teacherScore * 100)
    ) {
      return NextResponse.json(
        { error: `Teacher score must be between 0 and ${exam.maxScore} (maximum 2 decimals).` },
        { status: 400 },
      );
    }

    if (!isFiniteNumber(body.finalGrade) || Math.round(body.finalGrade * 100) !== body.finalGrade * 100) {
      return NextResponse.json(
        { error: "Final grade must be a number with at most 2 decimals." },
        { status: 400 },
      );
    }

    const finalGrade = capFinalGrade(body.finalGrade, exam.maxScore);
    if (body.finalGrade > exam.maxScore) {
      return NextResponse.json(
        { error: `Final grade cannot exceed the exam max score (${exam.maxScore}).` },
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

    await saveAttemptGrade({
      attemptId: body.attemptId,
      teacherScore: teacherScore as number | null,
      finalGrade,
      feedback: typeof feedback === "string" && feedback.trim() ? feedback.trim() : null,
      gradedBy: session.id,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Could not save grades because the database operation failed. No success was recorded." },
      { status: 503 },
    );
  }
}