import { notFound } from "next/navigation";
import { AssignmentWorkspace } from "@/components/assignment-workspace";
import { getAttemptForStudent } from "@/lib/attempts/store";
import { loadAssignmentById } from "@/lib/assignments/loader";
import { getSession } from "@/lib/auth/session";
import { parseExamMode } from "@/lib/exam-mode";
import { toStudentAssignment, toStudentAttempt } from "@/lib/assignments/student-view";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mode?: string }>;
};

export default async function StudentAssignmentPage({
  params,
  searchParams,
}: PageProps) {
  const { id } = await params;
  const query = await searchParams;
  const session = await getSession();
  if (!session || session.role !== "student") notFound();

  const previous = await getAttemptForStudent(id, session.id);
  const stored = await loadAssignmentById(id);
  const source =
    query.mode === "view" && previous?.examSnapshot
      ? previous.examSnapshot
      : stored;
  if (!source) notFound();

  // Strip answer keys before the assignment is passed to the client.
  const assignment = toStudentAssignment(source);
  const previousAttempt = previous ? toStudentAttempt(previous) : null;

  return (
    <div className="portal-page">
      <AssignmentWorkspace
        assignment={assignment}
        previousAttempt={previousAttempt}
        mode={parseExamMode(query.mode)}
      />
    </div>
  );
}
