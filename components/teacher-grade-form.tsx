"use client";

import { useState } from "react";
import type {
  AssignmentDocument,
  AssignmentAttemptRecord,
  QuestionGrade,
} from "@/lib/assignment-types";
import {
  computeTotalScore,
  isTeacherGradedQuestion,
} from "@/lib/grading";

type TeacherGradeFormProps = {
  assignment: AssignmentDocument;
  attempt: AssignmentAttemptRecord;
  initialGrades: QuestionGrade[];
};

function studentText(
  attempt: AssignmentAttemptRecord,
  questionId: string,
) {
  const raw = attempt.answers[questionId];
  if (raw?.type === "essay" || raw?.type === "short_text") return raw.text;
  return "";
}

export function TeacherGradeForm({
  assignment,
  attempt,
  initialGrades,
}: TeacherGradeFormProps) {
  const manualQuestions = assignment.questions.filter(isTeacherGradedQuestion);
  const [grades, setGrades] = useState<QuestionGrade[]>(() =>
    manualQuestions.map((question) => {
      const existing = initialGrades.find((g) => g.questionId === question.id);
      return {
        questionId: question.id,
        questionType: question.type,
        teacherScore: existing?.teacherScore ?? null,
        teacherFeedback: existing?.teacherFeedback ?? null,
        maxPoints: existing?.maxPoints ?? question.points,
      };
    }),
  );
  const [gradeAdjustment, setGradeAdjustment] = useState(
    attempt.gradeAdjustment,
  );
  const [feedback, setFeedback] = useState(attempt.feedback ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const teacherScore = grades.some((grade) => grade.teacherScore !== null)
    ? grades.reduce((sum, grade) => sum + (grade.teacherScore ?? 0), 0)
    : null;
  const total = computeTotalScore({
    autoScore: attempt.autoScore,
    teacherScore,
    gradeAdjustment,
  });

  async function save() {
    setPending(true);
    setMessage(null);
    const response = await fetch("/api/grades", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        attemptId: attempt.id,
        grades,
        gradeAdjustment,
        feedback,
      }),
    });
    if (!response.ok) {
      setMessage("Không lưu được điểm.");
      setPending(false);
      return;
    }
    setMessage("Đã lưu điểm chấm.");
    setPending(false);
  }

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-zinc-200 bg-white p-4 text-sm">
        <p>
          Tự động (trắc nghiệm):{" "}
          <strong>
            {attempt.autoScore}/{attempt.maxAutoScore}
          </strong>
        </p>
        <p className="mt-1">
          Giáo viên (tự luận / câu ngắn):{" "}
          <strong>
            {teacherScore ?? "—"}/{attempt.maxTeacherScore}
          </strong>
        </p>
        <p className="mt-1">
          Tổng (kèm điều chỉnh): <strong>{total}</strong>
        </p>
      </section>

      {manualQuestions.map((question) => {
        const grade = grades.find((g) => g.questionId === question.id)!;
        return (
          <article
            key={question.id}
            className="rounded-xl border border-zinc-200 bg-white p-4"
          >
            <p className="text-xs text-zinc-500">
              {question.id} · {question.type === "essay" ? "Tự luận" : "Câu ngắn"}
            </p>
            <p className="mt-1 text-sm font-medium whitespace-pre-line">
              {question.prompt}
            </p>
            <p className="mt-3 text-sm whitespace-pre-line text-zinc-700">
              <span className="font-medium">Bài làm: </span>
              {studentText(attempt, question.id) || "(trống)"}
            </p>
            <p className="mt-2 text-xs text-zinc-500 whitespace-pre-line">
              Gợi ý:{" "}
              {question.type === "essay"
                ? question.modelAnswer
                : question.acceptableAnswers.join(" / ")}
            </p>
            <GradeFields
              grade={grade}
              onScore={(value: number | null) =>
                setGrades((prev) =>
                  prev.map((item) =>
                    item.questionId === question.id
                      ? { ...item, teacherScore: value }
                      : item,
                  ),
                )
              }
              onFeedback={(value: string) =>
                setGrades((prev) =>
                  prev.map((item) =>
                    item.questionId === question.id
                      ? { ...item, teacherFeedback: value }
                      : item,
                  ),
                )
              }
            />
          </article>
        );
      })}

      <section className="rounded-xl border border-zinc-200 bg-white p-4">
        <label className="text-xs text-zinc-500">Điều chỉnh điểm (cả bài)</label>
        <input
          type="number"
          step={0.1}
          value={gradeAdjustment}
          onChange={(event) =>
            setGradeAdjustment(
              event.target.value === "" ? 0 : Number(event.target.value),
            )
          }
          className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <label className="mt-3 block text-xs text-zinc-500">
          Nhận xét chung
        </label>
        <textarea
          rows={3}
          value={feedback}
          onChange={(event) => setFeedback(event.target.value)}
          className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
      </section>

      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}

      <button
        type="button"
        disabled={pending}
        onClick={() => void save()}
        className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white"
      >
        {pending ? "Đang lưu..." : "Lưu điểm chấm"}
      </button>
    </div>
  );
}

function GradeFields({
  grade,
  onScore,
  onFeedback,
}: {
  grade: QuestionGrade;
  onScore: (value: number | null) => void;
  onFeedback: (value: string) => void;
}) {
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <div>
        <label className="text-xs text-zinc-500">
          Điểm (tối đa {grade.maxPoints})
        </label>
        <input
          type="number"
          min={0}
          max={grade.maxPoints}
          step={0.1}
          value={grade.teacherScore ?? ""}
          onChange={(event) =>
            onScore(
              event.target.value === ""
                ? null
                : Number(event.target.value),
            )
          }
          className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
      </div>
      <div className="sm:col-span-2">
        <label className="text-xs text-zinc-500">Nhận xét câu</label>
        <textarea
          rows={3}
          value={grade.teacherFeedback ?? ""}
          onChange={(event) => onFeedback(event.target.value)}
          className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
      </div>
    </div>
  );
}