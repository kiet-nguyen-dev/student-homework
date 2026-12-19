import Link from "next/link";
import { Clock3, FileText, Target } from "lucide-react";
import type { ExamWithProgress } from "@/lib/types";

type ExamCardProps = {
  exam: ExamWithProgress;
};

export function ExamCard({ exam }: ExamCardProps) {
  const status = getStatus(exam);

  return (
    <article className="flex h-full flex-col rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs font-medium text-zinc-700">
          {exam.label}
        </span>
        <span
          className={`rounded-md px-2 py-1 text-[11px] font-medium ${status.className}`}
        >
          {status.label}
        </span>
      </div>

      <h3 className="mt-4 text-sm font-semibold leading-6 text-zinc-900">
        {exam.title}
      </h3>

      <ul className="mt-4 space-y-2 text-xs text-zinc-600">
        <li className="flex items-center gap-2">
          <FileText className="h-3.5 w-3.5 text-zinc-400" />
          {exam.questionCount} câu hỏi
        </li>
        <li className="flex items-center gap-2">
          <Clock3 className="h-3.5 w-3.5 text-zinc-400" />
          {exam.durationMinutes} phút
        </li>
        <li className="flex items-center gap-2">
          <Target className="h-3.5 w-3.5 text-zinc-400" />
          Điểm đạt: {exam.passingScore}%
        </li>
      </ul>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <Link
          href={`/exams/${exam.id}/study`}
          className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white hover:bg-zinc-800"
        >
          Học từng câu
        </Link>
        <Link
          href={`/exams/${exam.id}/timed`}
          className="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-900 hover:bg-zinc-100"
        >
          Thi có giờ
        </Link>
      </div>
    </article>
  );
}

function getStatus(exam: ExamWithProgress) {
  if (!exam.attempted || exam.bestScore === null) {
    return {
      label: "Chưa làm",
      className: "bg-zinc-100 text-zinc-600",
    };
  }

  if (exam.passed) {
    return {
      label: `Tốt nhất: ${exam.bestScore}% ✓`,
      className: "bg-emerald-50 text-emerald-700",
    };
  }

  return {
    label: `Tốt nhất: ${exam.bestScore}%`,
    className: "bg-amber-50 text-amber-800",
  };
}