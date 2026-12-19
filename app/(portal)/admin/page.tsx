import Link from "next/link";
import { connection } from "next/server";
import { loadAllAssignments } from "@/lib/assignments/loader";

export default async function AdminPage() {
  // Assignment data is request-time data; do not query Supabase at build time.
  await connection();
  const assignments = await loadAllAssignments();

  return (
    <div className="portal-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900">
            Quản lý đề (CRUD)
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Dán JSON đề vào form. Lưu thẳng vào database, không tạo file local.
          </p>
        </div>
        <Link
          href="/admin/assignments/new"
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white"
        >
          + Tạo đề mới
        </Link>
      </div>

      <ul className="mt-6 space-y-3">
        {assignments.map((assignment) => (
          <li
            key={assignment.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4"
          >
            <div>
              <p className="font-medium">{assignment.title}</p>
              <p className="text-xs text-zinc-500">
                {assignment.id} · tối đa {assignment.maxScore} điểm
              </p>
            </div>
            <Link
              href={`/admin/assignments/${assignment.id}`}
              className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm hover:bg-zinc-50"
            >
              Sửa JSON
            </Link>
          </li>
        ))}
        {!assignments.length ? (
          <li className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500">
            Chưa có đề. Bấm Tạo đề mới và dán JSON.
          </li>
        ) : null}
      </ul>
    </div>
  );
}
