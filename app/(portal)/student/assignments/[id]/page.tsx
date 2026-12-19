import { notFound } from "next/navigation";
import { AssignmentWorkspace } from "@/components/assignment-workspace";
import { getAttemptForStudent } from "@/lib/attempts/store";
import { loadAssignmentById } from "@/lib/assignments/loader";
import { getSession } from "@/lib/auth/session";
import { parseExamMode } from "@/lib/exam-mode";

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
  const previousAttempt =
    session ? await getAttemptForStudent(id, session.id) : null;
  const stored = await loadAssignmentById(id);
  const assignment =
    query.mode === "view" && previousAttempt?.examSnapshot
      ? previousAttempt.examSnapshot
      : stored;
  if (!assignment) notFound();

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
