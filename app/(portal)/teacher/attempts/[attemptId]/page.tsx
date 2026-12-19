import Link from "next/link";
import { notFound } from "next/navigation";
import { TeacherGradeForm } from "@/components/teacher-grade-form";
import {
  getAttemptById,
  getQuestionGrades,
} from "@/lib/attempts/store";
import { loadAssignmentById } from "@/lib/assignments/loader";
import { computeTotalScore } from "@/lib/grading";

type PageProps = {
  params: Promise<{ attemptId: string }>;
};

export default async function TeacherAttemptPage({ params }: PageProps) {
  const { attemptId } = await params;
  const attempt = await getAttemptById(attemptId);
  if (!attempt) notFound();

  const assignment =
    attempt.examSnapshot ?? (await loadAssignmentById(attempt.assignmentId));
  if (!assignment) notFound();

  const grades = await getQuestionGrades(attemptId);
  const total = computeTotalScore(attempt);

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
          Nộp: {new Date(attempt.completedAt).toLocaleString("vi-VN")} · TN:{" "}
          {attempt.autoScore}/{attempt.maxAutoScore} · Tổng: {total}
        </p>
      </div>

      <TeacherGradeForm
        assignment={assignment}
        attempt={attempt}
        initialGrades={grades}
      />
    </div>
  );
}