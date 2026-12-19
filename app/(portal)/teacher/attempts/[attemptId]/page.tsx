import Link from "next/link";
import { notFound } from "next/navigation";
import { TeacherGradeForm } from "@/components/teacher-grade-form";
import { getAttemptById } from "@/lib/attempts/store";
import { loadAssignmentById } from "@/lib/assignments/loader";

type PageProps = {
  params: Promise<{ attemptId: string }>;
};

export default async function TeacherAttemptPage({ params }: PageProps) {
  const { attemptId } = await params;
  const attempt = await getAttemptById(attemptId);
  if (!attempt) notFound();

  const assignment = await loadAssignmentById(attempt.assignmentId);
  if (!assignment) notFound();

  return (
    <div className="portal-page space-y-6">
      <div>
        <Link href="/teacher" className="text-sm underline">
          ← Danh sách bài nộp
        </Link>
        <h1 className="mt-3 text-2xl font-semibold text-zinc-900">
          {attempt.studentDisplayName}
        </h1>
        <p className="text-sm text-zinc-600">{assignment.title}</p>
        <p className="mt-1 text-xs text-zinc-500">
          Nộp: {new Date(attempt.completedAt).toLocaleString("vi-VN")} · Tự động:{" "}
          {attempt.autoScore} · Cuối: {attempt.finalGrade}/{assignment.maxScore}
        </p>
      </div>

      <TeacherGradeForm assignment={assignment} attempt={attempt} />
    </div>
  );
}