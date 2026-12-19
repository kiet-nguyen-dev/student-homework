import Link from "next/link";
import type { Course } from "@/lib/types";

type CourseTabsProps = {
  courses: Course[];
  activeSlug: string;
};

export function CourseTabs({ courses, activeSlug }: CourseTabsProps) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {courses.map((course) => {
        const active = course.slug === activeSlug;
        return (
          <Link
            key={course.id}
            href={`/dashboard?course=${course.slug}`}
            className={`rounded-2xl border bg-white p-5 shadow-sm transition hover:shadow-md ${
              active
                ? "border-zinc-900 ring-2 ring-zinc-900/10"
                : "border-zinc-200 hover:border-zinc-300"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-zinc-900">
                  {course.title}
                </h2>
                <p className="mt-1 text-sm text-zinc-500">{course.subtitle}</p>
              </div>
              {active ? (
                <span className="rounded-md bg-zinc-900 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
                  Đang chọn
                </span>
              ) : null}
            </div>
            <p className="mt-4 text-xs text-zinc-500">
              {course.totalQuestions} câu hỏi • {course.examCount} bài thi
            </p>
          </Link>
        );
      })}
    </div>
  );
}