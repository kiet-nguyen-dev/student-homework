import { StudentDashboard } from "@/components/student-dashboard";
import { loadAllAssignments } from "@/lib/assignments/loader";
import { getAttemptForStudent } from "@/lib/attempts/store";
import { getSession } from "@/lib/auth/session";

export const instant = false;

type StudentHomePageProps = {
  searchParams: Promise<{ course?: string }>;
};

export default async function StudentHomePage({
  searchParams,
}: StudentHomePageProps) {
  const params = await searchParams;
  const session = await getSession();
  const assignments = await loadAllAssignments();
  const activeId = params.course ?? assignments[0]?.id ?? "";

  const attempts: Record<
    string,
    Awaited<ReturnType<typeof getAttemptForStudent>>
  > = {};

  if (session) {
    await Promise.all(
      assignments.map(async (assignment) => {
        attempts[assignment.id] = await getAttemptForStudent(
          assignment.id,
          session.id,
        );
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