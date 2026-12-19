import { connection } from "next/server";
import { StudentDashboard } from "@/components/student-dashboard";
import { loadAllAssignments } from "@/lib/assignments/loader";
import { getAttemptForStudent } from "@/lib/attempts/store";
import { getSession } from "@/lib/auth/session";
import { toStudentAssignment, toStudentAttempt } from "@/lib/assignments/student-view";

export const instant = false;

type StudentHomePageProps = {
  searchParams: Promise<{ course?: string }>;
};

export default async function StudentHomePage({
  searchParams,
}: StudentHomePageProps) {
  await connection();

  const params = await searchParams;
  const session = await getSession();
  const fullAssignments = await loadAllAssignments();
  const assignments = fullAssignments.map(toStudentAssignment);
  const activeId = params.course ?? assignments[0]?.id ?? "";

  const attempts: Record<
    string,
    Awaited<ReturnType<typeof getAttemptForStudent>>
  > = {};

  if (session) {
    await Promise.all(
      assignments.map(async (assignment) => {
        const attempt = await getAttemptForStudent(assignment.id, session.id);
        attempts[assignment.id] = attempt ? toStudentAttempt(attempt) : null;
      }),
    );
  }

  return (
    <StudentDashboard
      assignments={assignments}
      attempts={attempts}
      activeId={activeId}
    />
  );
}
