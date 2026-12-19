import { NextResponse } from "next/server";
import { startExamSession } from "@/lib/attempts/session-store";
import { loadAssignmentById } from "@/lib/assignments/loader";
import { getSession } from "@/lib/auth/session";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Only students can start timed exams." }, { status: 403 });
  }

  let body: { assignmentId?: unknown };
  try {
    body = (await request.json()) as { assignmentId?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (typeof body.assignmentId !== "string" || !body.assignmentId) {
    return NextResponse.json({ error: "Missing assignmentId." }, { status: 400 });
  }

  try {
    const assignment = await loadAssignmentById(body.assignmentId);
    if (!assignment) {
      return NextResponse.json({ error: "Exam not found." }, { status: 404 });
    }

    const examSession = await startExamSession({
      assignmentId: assignment.id,
      userId: session.id,
      durationMinutes: assignment.durationMinutes,
    });

    return NextResponse.json({
      session: {
        id: examSession.id,
        startedAt: examSession.startedAt,
        deadlineAt: examSession.deadlineAt,
        submittedAt: examSession.submittedAt,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Timed exams require a working Supabase connection and the latest database migration." },
      { status: 503 },
    );
  }
}
