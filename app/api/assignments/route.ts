import { NextResponse } from "next/server";
import type { AssignmentDocument } from "@/lib/assignment-types";
import {
  deleteAssignmentFile,
  loadAllAssignments,
  saveAssignment,
} from "@/lib/assignments/loader";
import { canManageExams } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const assignments = await loadAllAssignments();
  return NextResponse.json({ assignments });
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

  await saveAssignment(doc, session.id);
  return NextResponse.json({ ok: true });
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

  await deleteAssignmentFile(id);
  return NextResponse.json({ ok: true });
}