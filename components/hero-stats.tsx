import type { Course, ExamWithProgress } from "@/lib/types";

type HeroStatsProps = {
  course: Course;
  exams: ExamWithProgress[];
};

export function HeroStats({ course, exams }: HeroStatsProps) {
  const attempted = exams.filter((exam) => exam.attempted).length;
  const passed = exams.filter((exam) => exam.passed).length;
  const mastery =
    exams.length === 0 ? 0 : Math.round((passed / exams.length) * 100);

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="inline-flex rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700">
        {course.badgeLabel}
      </div>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
        Nắm vững {course.title}
      </h1>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-zinc-600 sm:text-base">
        {course.description}
      </p>

      <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <Stat label="Tổng câu hỏi" value={String(course.totalQuestions)} />
        <Stat label="Bài luyện" value={String(course.examCount)} />
        <Stat label="Chủ đề" value={String(course.domainCount)} />
        <Stat
          label="Tiến độ của bạn"
          value={exams.length ? `${attempted}/${exams.length} đã làm` : "—"}
          hint={exams.length ? `${mastery}% hoàn thành` : undefined}
        />
      </dl>
    </section>
  );
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3">
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd className="mt-1 text-xl font-semibold text-zinc-900">{value}</dd>
      {hint ? <p className="mt-1 text-[11px] text-zinc-500">{hint}</p> : null}
    </div>
  );
}