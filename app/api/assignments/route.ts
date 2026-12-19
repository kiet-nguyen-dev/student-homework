import { NextResponse } from "next/server";
import type { AssignmentDocument } from "@/lib/assignment-types";
import {
  deleteAssignment,
  loadAllAssignments,
  saveAssignment,
} from "@/lib/assignments/loader";
import { canManageExams } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { toStudentAssignment } from "@/lib/assignments/student-view";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const assignments = await loadAllAssignments();
    return NextResponse.json({
      assignments:
        session.role === "student"
          ? assignments.map(toStudentAssignment)
          : assignments,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not load assignments. Please retry." },
      { status: 503 },
    );
  }
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !canManageExams(session.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const doc = (await request.json()) as AssignmentDocument;
  if (!doc.id || !doc.title || !Array.isArray(doc.questions)) {
    return NextResponse.json({ error: "Invalid assignment" }, { status: 400 });
  }

  try {
    const result = await saveAssignment(doc, session.id);
    return NextResponse.json({
      ok: true,
      id: result.id,
      createdNewVersion: result.createdNewVersion,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not save the exam.",
      },
      { status: 503 },
    );
  }
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session || !canManageExams(session.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const id = new URL(request.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  await deleteAssignment(id);
  return NextResponse.json({ ok: true });
}