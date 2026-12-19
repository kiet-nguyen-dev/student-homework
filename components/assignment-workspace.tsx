"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CircleCheck, Clock3, UserRound } from "lucide-react";
import type {
  AnswerValue,
  AssignmentAttemptRecord,
  AssignmentDocument,
  AssignmentQuestion,
} from "@/lib/assignment-types";
import { displayAssignmentTitle } from "@/lib/display-titles";
import type { ExamMode } from "@/lib/exam-mode";
import {
  clearTimedDraft,
  readTimedDraft,
  writeTimedDraft,
} from "@/lib/exam-session-storage";
import { computeAutoScore, getCorrectAnswerLabel, isAnswerCorrect } from "@/lib/grading";
import { ConfirmDialog } from "@/components/confirm-dialog";

type AssignmentWorkspaceProps = {
  assignment: AssignmentDocument;
  previousAttempt: AssignmentAttemptRecord | null;
  mode: ExamMode;
};

type ReviewSnapshot = {
  answers: Record<string, AnswerValue>;
  autoScore: number;
  maxAutoScore: number;
  completedAt: string;
  saved: boolean;
};

const TYPE_LABEL: Record<AssignmentQuestion["type"], string> = {
  single_choice: "Single choice",
  multiple_choice: "Multiple choice",
  short_text: "Short answer",
  essay: "Essay",
};

function formatScore(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function formatClock(totalSeconds: number) {
  const clamped = Math.max(0, totalSeconds);
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function timerTone(secondsLeft: number): "ok" | "warn" | "danger" {
  if (secondsLeft <= 2 * 60) return "danger";
  if (secondsLeft <= 10 * 60) return "warn";
  return "ok";
}

export function AssignmentWorkspace({
  assignment,
  previousAttempt,
  mode,
}: AssignmentWorkspaceProps) {
  const displayTitle = displayAssignmentTitle(assignment.id, assignment.title);
  const totalPoints = assignment.questions.reduce((sum, q) => sum + q.points, 0);

  const [answers, setAnswers] = useState<Record<string, AnswerValue>>(
    mode === "view" && previousAttempt ? previousAttempt.answers : {},
  );
  const [submitted, setSubmitted] = useState(
    mode === "view" && Boolean(previousAttempt),
  );
  const [review, setReview] = useState<ReviewSnapshot | null>(
    mode === "view" && previousAttempt
      ? {
          answers: previousAttempt.answers,
          autoScore: previousAttempt.autoScore,
          maxAutoScore: previousAttempt.maxAutoScore,
          completedAt: previousAttempt.completedAt,
          saved: true,
        }
      : null,
  );
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [hydrated, setHydrated] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetNonce, setResetNonce] = useState(0);

  const questionsBySection = useMemo(() => {
    return assignment.sections.map((section) => ({
      section,
      questions: assignment.questions.filter((q) => q.sectionId === section.id),
    }));
  }, [assignment]);

  useEffect(() => {
    if (mode === "view") {
      if (previousAttempt) {
        setAnswers(previousAttempt.answers);
        setSubmitted(true);
        setReview({
          answers: previousAttempt.answers,
          autoScore: previousAttempt.autoScore,
          maxAutoScore: previousAttempt.maxAutoScore,
          completedAt: previousAttempt.completedAt,
          saved: true,
        });
      } else {
        setAnswers({});
        setSubmitted(false);
        setReview(null);
      }
      setStartedAt(null);
      setHydrated(true);
      return;
    }

    if (mode === "rewind") {
      setAnswers({});
      setSubmitted(false);
      setReview(null);
      setStartedAt(null);
      setHydrated(true);
      return;
    }

    const draft = readTimedDraft(assignment.id);
    setAnswers(draft?.answers ?? {});
    setSubmitted(false);
    setReview(null);
    setStartedAt(draft?.startedAt ?? Date.now());
    setHydrated(true);
  }, [assignment.id, mode, previousAttempt, resetNonce]);

  useEffect(() => {
    if (mode !== "timed" || submitted || !hydrated || startedAt === null) return;
    writeTimedDraft(assignment.id, { startedAt, answers });
  }, [answers, assignment.id, hydrated, mode, startedAt, submitted]);

  useEffect(() => {
    if (mode !== "timed" || submitted) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [mode, submitted]);

  const secondsLeft =
    mode === "timed" && startedAt
      ? Math.max(
          0,
          Math.ceil(
            (startedAt + assignment.durationMinutes * 60 * 1000 - now) / 1000,
          ),
        )
      : assignment.durationMinutes * 60;
  const tone = timerTone(secondsLeft);
  const timeUp = mode === "timed" && secondsLeft <= 0 && hydrated;

  const answeredCount = assignment.questions.filter((q) => answers[q.id]).length;

  function setSingleChoice(questionId: string, optionId: string) {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { type: "single_choice", optionId },
    }));
  }

  function toggleMultipleChoice(questionId: string, optionId: string) {
    setAnswers((prev) => {
      const current = prev[questionId];
      const selected =
        current?.type === "multiple_choice" ? [...current.optionIds] : [];
      const index = selected.indexOf(optionId);
      if (index >= 0) selected.splice(index, 1);
      else selected.push(optionId);
      return {
        ...prev,
        [questionId]: { type: "multiple_choice", optionIds: selected },
      };
    });
  }

  function setTextAnswer(
    questionId: string,
    type: "short_text" | "essay",
    text: string,
  ) {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { type, text },
    }));
  }

  async function confirmSubmit() {
    setPending(true);
    setError(null);

    if (mode === "rewind") {
      const scored = computeAutoScore(assignment, answers);
      setReview({
        answers,
        autoScore: scored.autoScore,
        maxAutoScore: scored.maxAutoScore,
        completedAt: new Date().toISOString(),
        saved: false,
      });
      setSubmitted(true);
      setConfirmOpen(false);
      setPending(false);
      return;
    }

    const response = await fetch("/api/attempts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assignmentId: assignment.id,
        answers,
        mode: "timed",
      }),
    });
    const payload = (await response.json()) as {
      error?: string;
      attempt?: AssignmentAttemptRecord;
    };
    if (!response.ok || !payload.attempt) {
      setError(payload.error ?? "Could not submit the exam.");
      setPending(false);
      return;
    }

    clearTimedDraft(assignment.id);
    setReview({
      answers: payload.attempt.answers,
      autoScore: payload.attempt.autoScore,
      maxAutoScore: payload.attempt.maxAutoScore,
      completedAt: payload.attempt.completedAt,
      saved: true,
    });
    setSubmitted(true);
    setConfirmOpen(false);
    setPending(false);
  }

  function restart() {
    if (mode === "timed") clearTimedDraft(assignment.id);
    setAnswers({});
    setSubmitted(false);
    setReview(null);
    setError(null);
    setConfirmOpen(false);
    setStartedAt(null);
    setHydrated(false);
    setResetNonce((value) => value + 1);
  }

  if (mode === "view" && !previousAttempt) {
    return (
      <div className="exam-shell">
        <section className="exam-empty">
          <h1>No saved result yet</h1>
          <p>
            View mode shows your latest timed exam. Take a timed exam first to
            save progress.
          </p>
          <div className="exam-empty-actions">
            <Link
              href={`/student/assignments/${assignment.id}?mode=timed`}
              className="btn btn-primary"
            >
              Start timed exam
            </Link>
            <Link href="/student" className="btn btn-secondary">
              Back to exams
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const modeLabel =
    mode === "timed" ? "Timed exam" : mode === "rewind" ? "Rewind mode" : "View result";

  return (
    <div className="exam-shell">
      <div className={`exam-toolbar${mode === "timed" && !submitted ? ` ${tone}` : ""}`}>
        <div className="exam-toolbar-copy">
          <p className="exam-mode-pill">{modeLabel}</p>
          <h1>{displayTitle}</h1>
          <p className="exam-toolbar-meta">
            {assignment.questions.length} questions · {formatScore(totalPoints)} pts ·
            pass {formatScore(assignment.passingScore)} pts
            {mode === "rewind" ? " · practice only, not saved" : null}
            {mode === "view" ? " · latest saved attempt" : null}
          </p>
        </div>

        {mode === "timed" && !submitted ? (
          <div className={`exam-timer ${tone}`} aria-live="polite">
            <Clock3 size={18} />
            <div>
              <span className="exam-timer-label">
                {timeUp ? "Time is up" : "Time left"}
              </span>
              <strong>{formatClock(secondsLeft)}</strong>
            </div>
          </div>
        ) : null}

        {review ? (
          <div className="exam-score-box">
            <span className="exam-timer-label">
              {review.saved ? "Saved result" : "Session review"}
            </span>
            <strong>
              {formatScore(review.autoScore)}/{formatScore(review.maxAutoScore)}
            </strong>
            <span className="exam-score-note">auto-scored</span>
          </div>
        ) : null}
      </div>

      {assignment.instructions ? (
        <p className="exam-instructions">{assignment.instructions}</p>
      ) : null}

      {timeUp && !submitted ? (
        <p className="exam-timeup-note">
          Time is up. You can still review your answers and submit.
        </p>
      ) : null}

      {questionsBySection.map(({ section, questions }) => {
        const startIndex = assignment.questions.findIndex(
          (q) => q.sectionId === section.id,
        );
        return (
          <section key={section.id} className="exam-section">
            <div className="exam-section-head">
              <h2>{section.title}</h2>
              {section.description ? <p>{section.description}</p> : null}
            </div>

            {questions.map((question, index) => (
              <QuestionCard
                key={question.id}
                question={question}
                index={startIndex + index + 1}
                answer={answers[question.id]}
                submitted={submitted}
                disabled={submitted || mode === "view"}
                onSingleChoice={setSingleChoice}
                onMultipleChoice={toggleMultipleChoice}
                onTextAnswer={setTextAnswer}
              />
            ))}
          </section>
        );
      })}

      {error ? <p className="exam-error">{error}</p> : null}

      {mode !== "view" && !submitted ? (
        <div className="exam-submit-bar">
          <p>
            Answered {answeredCount} / {assignment.questions.length}
          </p>
          <button
            type="button"
            className="btn btn-primary"
            disabled={pending}
            onClick={() => setConfirmOpen(true)}
          >
            {mode === "timed" ? "Submit exam" : "Check answers"}
          </button>
        </div>
      ) : null}

      {submitted && review ? (
        <div className="exam-afterword">
          <p>
            {review.saved
              ? `Saved on ${new Date(review.completedAt).toLocaleString()}. Auto-scored ${formatScore(review.autoScore)}/${formatScore(review.maxAutoScore)}. Short answers and essays are graded by the teacher.`
              : `Practice review only — this attempt is not saved. Auto-scored ${formatScore(review.autoScore)}/${formatScore(review.maxAutoScore)}.`}
          </p>
          <div className="exam-afterword-actions">
            {mode !== "view" ? (
              <button type="button" className="btn btn-secondary" onClick={restart}>
                {mode === "timed" ? "Take exam again" : "Practice again"}
              </button>
            ) : null}
            {mode === "timed" ? (
              <Link
                href={`/student/assignments/${assignment.id}?mode=view`}
                className="btn btn-outline"
              >
                Open view mode
              </Link>
            ) : null}
            <Link href="/student" className="btn btn-outline">
              Back to exams
            </Link>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        title={mode === "timed" ? "Submit this exam?" : "Check your answers?"}
        message={
          mode === "timed"
            ? `You answered ${answeredCount} of ${assignment.questions.length} questions. Your latest timed result will be saved.`
            : `You answered ${answeredCount} of ${assignment.questions.length} questions. Rewind answers are not saved.`
        }
        confirmLabel={mode === "timed" ? "Submit and save" : "Show answers"}
        pending={pending}
        onCancel={() => {
          if (!pending) setConfirmOpen(false);
        }}
        onConfirm={() => void confirmSubmit()}
      />
    </div>
  );
}

function QuestionCard({
  question,
  index,
  answer,
  submitted,
  disabled,
  onSingleChoice,
  onMultipleChoice,
  onTextAnswer,
}: {
  question: AssignmentQuestion;
  index: number;
  answer?: AnswerValue;
  submitted: boolean;
  disabled: boolean;
  onSingleChoice: (questionId: string, optionId: string) => void;
  onMultipleChoice: (questionId: string, optionId: string) => void;
  onTextAnswer: (
    questionId: string,
    type: "short_text" | "essay",
    text: string,
  ) => void;
}) {
  const correct = submitted && question.type !== "essay" ? isAnswerCorrect(question, answer) : null;

  return (
    <article className="exam-question">
      <p className="exam-question-kicker">
        Question {index} · {formatScore(question.points)} pts · {TYPE_LABEL[question.type]}
      </p>
      <p className="exam-question-prompt">{question.prompt}</p>

      <QuestionInputs
        question={question}
        answer={answer}
        submitted={submitted}
        disabled={disabled}
        onSingleChoice={onSingleChoice}
        onMultipleChoice={onMultipleChoice}
        onTextAnswer={onTextAnswer}
      />

      {submitted ? (
        <div className={`exam-review ${correct === true ? "ok" : correct === false ? "miss" : ""}`}>
          {question.type !== "essay" ? (
            <p>
              <strong>Result: </strong>
              {correct ? "Correct" : "Not correct"}
            </p>
          ) : (
            <p>
              <strong>Essay — </strong>
              teacher graded
            </p>
          )}
          <p className="exam-review-line">
            <CircleCheck
              size={18}
              className="exam-review-icon correct"
              aria-hidden
            />
            <span>
              <strong>Correct answer: </strong>
              {getCorrectAnswerLabel(question)}
            </span>
          </p>
          <p className="exam-review-line">
            <UserRound size={18} className="exam-review-icon yours" aria-hidden />
            <span>
              <strong>Your answer: </strong>
              {answer ? (
                <UserAnswerText question={question} answer={answer} />
              ) : (
                "Not answered"
              )}
            </span>
          </p>
        </div>
      ) : null}
    </article>
  );
}

function QuestionInputs(props: {
  question: AssignmentQuestion;
  answer?: AnswerValue;
  submitted: boolean;
  disabled: boolean;
  onSingleChoice: (questionId: string, optionId: string) => void;
  onMultipleChoice: (questionId: string, optionId: string) => void;
  onTextAnswer: (
    questionId: string,
    type: "short_text" | "essay",
    text: string,
  ) => void;
}) {
  const {
    question,
    answer,
    submitted,
    disabled,
    onSingleChoice,
    onMultipleChoice,
    onTextAnswer,
  } = props;

  if (question.type === "single_choice") {
    return (
      <div className="exam-options">
        {question.options.map((option) => {
          const selected =
            answer?.type === "single_choice" && answer.optionId === option.id;
          const isCorrect = option.id === question.correctOptionId;
          return (
            <label
              key={option.id}
              className={optionClass(selected, isCorrect, submitted)}
            >
              <input
                type="radio"
                name={question.id}
                disabled={disabled}
                checked={selected}
                onChange={() => onSingleChoice(question.id, option.id)}
              />
              <span>
                {option.id.toUpperCase()}. {option.text}
              </span>
            </label>
          );
        })}
      </div>
    );
  }

  if (question.type === "multiple_choice") {
    return (
      <div className="exam-options">
        {question.options.map((option) => {
          const selected =
            answer?.type === "multiple_choice" &&
            answer.optionIds.includes(option.id);
          const isCorrect = question.correctOptionIds.includes(option.id);
          return (
            <label
              key={option.id}
              className={optionClass(selected, isCorrect, submitted)}
            >
              <input
                type="checkbox"
                disabled={disabled}
                checked={Boolean(selected)}
                onChange={() => onMultipleChoice(question.id, option.id)}
              />
              <span>
                {option.id.toUpperCase()}. {option.text}
              </span>
            </label>
          );
        })}
      </div>
    );
  }

  if (question.type === "short_text") {
    return (
      <input
        type="text"
        disabled={disabled}
        value={answer?.type === "short_text" ? answer.text : ""}
        onChange={(event) =>
          onTextAnswer(question.id, "short_text", event.target.value)
        }
        className="exam-text-input"
        placeholder="Type your answer"
      />
    );
  }

  return (
    <textarea
      disabled={disabled}
      rows={6}
      value={answer?.type === "essay" ? answer.text : ""}
      onChange={(event) =>
        onTextAnswer(question.id, "essay", event.target.value)
      }
      className="exam-text-input exam-textarea"
      placeholder="Write your response"
    />
  );
}

function optionClass(selected: boolean, isCorrect: boolean, submitted: boolean) {
  if (!submitted) {
    return `exam-option${selected ? " selected" : ""}`;
  }
  if (isCorrect) return "exam-option correct";
  if (selected) return "exam-option wrong";
  return "exam-option";
}

function UserAnswerText({
  question,
  answer,
}: {
  question: AssignmentQuestion;
  answer: AnswerValue;
}) {
  if (answer.type === "single_choice" && question.type === "single_choice") {
    const opt = question.options.find((o) => o.id === answer.optionId);
    return opt ? `${opt.id.toUpperCase()}. ${opt.text}` : answer.optionId;
  }
  if (answer.type === "multiple_choice" && question.type === "multiple_choice") {
    if (answer.optionIds.length === 0) return "Not answered";
    return answer.optionIds
      .map((id) => {
        const opt = question.options.find((o) => o.id === id);
        return opt ? `${opt.id.toUpperCase()}. ${opt.text}` : id;
      })
      .join("; ");
  }
  if (answer.type === "short_text" || answer.type === "essay") {
    return answer.text.trim() ? answer.text : "Not answered";
  }
  return "—";
}
