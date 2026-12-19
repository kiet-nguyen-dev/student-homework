import { NextResponse } from "next/server";
import type { AnswerValue } from "@/lib/assignment-types";
import { saveLatestAttempt } from "@/lib/attempts/store";
import { loadAssignmentById } from "@/lib/assignments/loader";
import { canTakeExam } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { computeAutoScore, computeTeacherMaxScore } from "@/lib/grading";

type SubmitBody = {
  assignmentId: string;
  answers: Record<string, AnswerValue>;
  mode?: string;
};

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !canTakeExam(session.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as SubmitBody;
  if (body.mode !== "timed") {
    return NextResponse.json(
      { error: "Only timed exams are saved." },
      { status: 400 },
    );
  }

  const assignment = await loadAssignmentById(body.assignmentId);
  if (!assignment) {
    return NextResponse.json({ error: "Không tìm thấy bài." }, { status: 404 });
  }

  const { autoScore, maxAutoScore } = computeAutoScore(assignment, body.answers);
  const maxTeacherScore = computeTeacherMaxScore(assignment);
  const completedAt = new Date().toISOString();

  const attempt = await saveLatestAttempt({
    assignmentId: body.assignmentId,
    userId: session.id,
    studentDisplayName: session.displayName,
    answers: body.answers,
    examSnapshot: assignment,
    autoScore,
    maxAutoScore,
    maxTeacherScore,
    completedAt,
  });

  return NextResponse.json({ attempt, autoScore, maxAutoScore });
}