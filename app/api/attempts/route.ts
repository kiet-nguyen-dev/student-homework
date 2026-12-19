import { NextResponse } from "next/server";
import { saveTimedAttempt } from "@/lib/attempts/store";
import { validateAssignmentAnswers } from "@/lib/assignments/answers";
import { toStudentAttempt } from "@/lib/assignments/student-view";
import { loadAssignmentById } from "@/lib/assignments/loader";
import { getSession } from "@/lib/auth/session";
import { computeAutoScore, computeTeacherMaxScore } from "@/lib/grading";

type SubmitBody = {
  assignmentId?: unknown;
  answers?: unknown;
  mode?: unknown;
  sessionId?: unknown;
};

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Only students can submit exams." }, { status: 403 });
  }

  let body: SubmitBody;
  try {
    body = (await request.json()) as SubmitBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (typeof body.assignmentId !== "string" || !body.assignmentId) {
    return NextResponse.json({ error: "Missing assignmentId." }, { status: 400 });
  }

  let assignment;
  try {
    assignment = await loadAssignmentById(body.assignmentId);
  } catch {
    return NextResponse.json({ error: "Could not load the exam. Please retry." }, { status: 503 });
  }
  if (!assignment) {
    return NextResponse.json({ error: "Exam not found." }, { status: 404 });
  }

  const validation = validateAssignmentAnswers(assignment, body.answers);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const { autoScore, maxAutoScore } = computeAutoScore(assignment, validation.answers);

  if (body.mode === "practice") {
    return NextResponse.json({ autoScore, maxAutoScore });
  }

  if (body.mode !== "timed" || typeof body.sessionId !== "string") {
    return NextResponse.json({ error: "A valid server-issued timed session is required." }, { status: 400 });
  }

  try {
    const attempt = await saveTimedAttempt({
      sessionId: body.sessionId,
      assignmentId: assignment.id,
      userId: session.id,
      studentDisplayName: session.displayName,
      answers: validation.answers,
      examSnapshot: assignment,
      autoScore,
      maxAutoScore,
      maxTeacherScore: computeTeacherMaxScore(assignment),
    });

    return NextResponse.json({
      attempt: toStudentAttempt(attempt),
      autoScore,
      maxAutoScore,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const isConflict =
      message.includes("deadline has passed") ||
      message.includes("already submitted");
    return NextResponse.json(
      {
        error: isConflict
          ? "The exam deadline has passed or this session was already submitted."
          : "Could not complete the exam because a required database operation failed. Please contact your teacher.",
      },
      { status: isConflict ? 409 : 503 },
    );
  }
}
