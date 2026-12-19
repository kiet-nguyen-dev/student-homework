"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Exam, ExamMode, Question } from "@/lib/types";

type ExamSessionProps = {
  exam: Exam;
  questions: Question[];
  mode: ExamMode;
};

type SubmitResult = {
  correct: number;
  total: number;
  percent: number;
  passed: boolean;
  saved: boolean;
  message?: string;
};

export function ExamSession({ exam, questions, mode }: ExamSessionProps) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(exam.durationMinutes * 60);
  const [startedAt] = useState(() => Date.now());

  const current = questions[index];
  const selectedChoiceId = current ? answers[current.id] : undefined;
  const selectedChoice = current?.choices.find(
    (choice) => choice.id === selectedChoiceId,
  );

  const progressLabel = useMemo(() => {
    const answered = Object.keys(answers).length;
    return `${answered}/${questions.length} đã trả lời`;
  }, [answers, questions.length]);

  useEffect(() => {
    if (mode !== "timed" || submitted) return;

    if (secondsLeft <= 0) {
      void finishExam();
      return;
    }

    const timer = window.setTimeout(() => setSecondsLeft((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, secondsLeft, submitted]);

  async function finishExam() {
    if (submitted) return;
    setSubmitted(true);

    const durationSeconds = Math.round((Date.now() - startedAt) / 1000);
    const response = await fetch("/api/attempts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        examId: exam.id,
        mode,
        answers,
        durationSeconds,
      }),
    });

    const payload = (await response.json()) as SubmitResult & { error?: string };
    if (!response.ok) {
      setResult({
        correct: 0,
        total: questions.length,
        percent: 0,
        passed: false,
        saved: false,
        message: payload.error ?? "Không thể nộp bài",
      });
      return;
    }

    setResult(payload);
  }

  if (!current) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-6">
        <p className="text-sm text-zinc-600">Chưa có câu hỏi.</p>
      </div>
    );
  }

  if (result) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8">
        <p className="text-sm font-medium text-zinc-500">Kết quả</p>
        <h1 className="mt-2 text-2xl font-semibold text-zinc-900">
          {result.percent}% — {result.passed ? "Đạt" : "Cần luyện thêm"}
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          Đúng {result.correct}/{result.total} câu
        </p>
        {result.message ? (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {result.message}
          </p>
        ) : null}
        <p className="mt-3 text-xs text-zinc-500">
          {result.saved
            ? "Đã lưu vào tài khoản của bạn."
            : "Chưa lưu kết quả. Hãy đăng nhập và cấu hình Supabase để theo dõi điểm."}
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
        >
          Về danh sách bài thi
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
            {mode === "study" ? "Học từng câu" : "Thi có giờ"}
          </p>
          <h1 className="mt-1 text-lg font-semibold text-zinc-900">{exam.title}</h1>
        </div>
        <div className="text-right text-xs text-zinc-500">
          <p>
            Câu {index + 1} / {questions.length}
          </p>
          <p>{progressLabel}</p>
          {mode === "timed" ? (
            <p className="mt-1 font-medium text-zinc-800">
              Còn {formatTime(secondsLeft)}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
        <p className="text-sm font-medium leading-6 text-zinc-900">{current.body}</p>
      </div>

      <div className="mt-4 space-y-2">
        {current.choices.map((choice) => {
          const active = selectedChoiceId === choice.id;
          const showFeedback =
            mode === "study" && selectedChoiceId !== undefined && active;
          return (
            <button
              key={choice.id}
              type="button"
              onClick={() =>
                setAnswers((prev) => ({ ...prev, [current.id]: choice.id }))
              }
              className={`w-full rounded-lg border px-3 py-3 text-left text-sm transition ${
                active
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-200 bg-white text-zinc-800 hover:border-zinc-300"
              }`}
            >
              {choice.body}
              {showFeedback ? (
                <span className="mt-2 block text-xs opacity-90">
                  {choice.isCorrect ? "Đúng" : "Sai"}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {mode === "study" && selectedChoice && current.explanation ? (
        <p className="mt-4 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-blue-900">
          {current.explanation}
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setIndex((value) => Math.max(0, value - 1))}
          disabled={index === 0}
          className="rounded-lg border border-zinc-200 px-3 py-2 text-sm disabled:opacity-40"
        >
          Câu trước
        </button>

        {index < questions.length - 1 ? (
          <button
            type="button"
            onClick={() => setIndex((value) => value + 1)}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Câu sau
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void finishExam()}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            {mode === "study" ? "Hoàn tất" : "Nộp bài"}
          </button>
        )}
      </div>
    </div>
  );
}

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}