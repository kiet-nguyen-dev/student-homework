"use client";

import { useMemo, useState } from "react";
import type {
  AssignmentDocument,
  AssignmentAttemptRecord,
} from "@/lib/assignment-types";
import {
  capFinalGrade,
  defaultFinalGrade,
  isTeacherGradedQuestion,
} from "@/lib/grading";

type TeacherGradeFormProps = {
  assignment: AssignmentDocument;
  attempt: AssignmentAttemptRecord;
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
}: TeacherGradeFormProps) {
  const manualQuestions = assignment.questions.filter(isTeacherGradedQuestion);
  const [teacherScore, setTeacherScore] = useState<number | "">(
    attempt.teacherScore ?? "",
  );
  const [finalGrade, setFinalGrade] = useState(attempt.finalGrade);
  const [feedback, setFeedback] = useState(attempt.feedback ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const suggested = useMemo(
    () =>
      defaultFinalGrade({
        autoScore: attempt.autoScore,
        teacherScore: teacherScore === "" ? null : Number(teacherScore),
        maxScore: assignment.maxScore,
      }),
    [attempt.autoScore, teacherScore, assignment.maxScore],
  );

  async function save() {
    setPending(true);
    setMessage(null);
    const response = await fetch("/api/grades", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        attemptId: attempt.id,
        teacherScore: teacherScore === "" ? null : Number(teacherScore),
        finalGrade: capFinalGrade(Number(finalGrade), assignment.maxScore),
        feedback,
      }),
    });
    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      setMessage(payload?.error ?? "Không lưu được điểm.");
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
          Tự động (trắc nghiệm): <strong>{attempt.autoScore}</strong>
        </p>
        <p className="mt-1">
          Điểm tối đa đề: <strong>{assignment.maxScore}</strong>
        </p>
      </section>

      {manualQuestions.map((question) => (
        <article
          key={question.id}
          className="rounded-xl border border-zinc-200 bg-white p-4"
        >
          <p className="text-xs text-zinc-500">
            {question.id} · {question.type === "essay" ? "Tự luận" : "Câu ngắn"} ·{" "}
            {question.points} pts
          </p>
          <p className="mt-1 text-sm font-medium whitespace-pre-line">
            {question.prompt}
          </p>
          <p className="mt-3 text-sm whitespace-pre-line text-zinc-700">
            <span className="font-medium">Bài làm: </span>
            {studentText(attempt, question.id) || "(trống)"}
          </p>
        </article>
      ))}

      <section className="rounded-xl border border-zinc-200 bg-white p-4 space-y-3">
        <div>
          <label className="text-xs text-zinc-500">
            Điểm giáo viên (tự luận / câu ngắn)
          </label>
          <input
            type="number"
            min={0}
            max={assignment.maxScore}
            step={0.1}
            value={teacherScore}
            onChange={(event) =>
              setTeacherScore(
                event.target.value === "" ? "" : Number(event.target.value),
              )
            }
            className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-xs text-zinc-500">
            Điểm cuối (không vượt quá {assignment.maxScore}; gợi ý {suggested})
          </label>
          <input
            type="number"
            min={0}
            max={assignment.maxScore}
            step={0.1}
            value={finalGrade}
            onChange={(event) =>
              setFinalGrade(
                event.target.value === "" ? 0 : Number(event.target.value),
              )
            }
            className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-xs text-zinc-500">Nhận xét</label>
          <textarea
            rows={3}
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
        </div>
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