import Link from "next/link";
import { connection } from "next/server";
import { listAttemptsForTeacher } from "@/lib/attempts/store";
import { loadAssignmentById } from "@/lib/assignments/loader";

export default async function TeacherPage() {
  await connection();

  const attempts = await listAttemptsForTeacher();

  const rows = await Promise.all(
    attempts.map(async (attempt) => {
      const assignment = await loadAssignmentById(attempt.assignmentId);
      return { attempt, assignment };
    }),
  );

  return (
    <div className="portal-page">
      <h1 className="text-2xl font-semibold text-zinc-900">
        Bài nộp của học sinh
      </h1>
      <p className="mt-1 text-sm text-zinc-500">
        Chấm tự luận / câu ngắn, rồi ghi điểm cuối (không vượt quá điểm tối đa của đề).
      </p>

      <div className="mt-6 overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-zinc-50 text-xs uppercase text-zinc-500">
            <tr>
              <th className="px-4 py-3">Học sinh</th>
              <th className="px-4 py-3">Bài thi</th>
              <th className="px-4 py-3">Tự động</th>
              <th className="px-4 py-3">Điểm cuối</th>
              <th className="px-4 py-3">Nộp lúc</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ attempt, assignment }) => (
              <tr key={attempt.id} className="border-t border-zinc-100">
                <td className="px-4 py-3">{attempt.studentDisplayName}</td>
                <td className="px-4 py-3">
                  {assignment?.title ?? attempt.assignmentId}
                </td>
                <td className="px-4 py-3">{attempt.autoScore}</td>
                <td className="px-4 py-3">
                  {attempt.finalGrade}/{attempt.maxScore}
                </td>
                <td className="px-4 py-3 text-xs text-zinc-500">
                  {new Date(attempt.completedAt).toLocaleString("vi-VN")}
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/teacher/attempts/${attempt.id}`}
                    className="text-sm font-medium underline"
                  >
                    Chấm bài
                  </Link>
                </td>
              </tr>
            ))}
            {!rows.length ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                  Chưa có bài nộp.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
