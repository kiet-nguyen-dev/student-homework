"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Clock3 } from "lucide-react";
import type {
  AnswerValue,
  AssignmentAttemptRecord,
} from "@/lib/assignment-types";
import type {
  StudentAssignmentDocument,
  StudentAssignmentQuestion,
} from "@/lib/assignments/student-view";
import type { ExamMode } from "@/lib/exam-mode";
import {
  clearTimedDraft,
  readTimedDraft,
  writeTimedDraft,
} from "@/lib/exam-session-storage";
import { ConfirmDialog } from "@/components/confirm-dialog";

type AssignmentWorkspaceProps = {
  assignment: StudentAssignmentDocument;
  previousAttempt: AssignmentAttemptRecord | null;
  mode: ExamMode;
};

type ReviewSnapshot = {
  autoScore: number;
  maxScore: number;
  finalGrade: number;
  completedAt: string;
  saved: boolean;
};

type ServerExamSession = {
  id: string;
  startedAt: string;
  deadlineAt: string;
  submittedAt: string | null;
};

const TYPE_LABEL: Record<StudentAssignmentQuestion["type"], string> = {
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
  const displayTitle = assignment.title;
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
          autoScore: previousAttempt.autoScore,
          maxScore: previousAttempt.maxScore,
          finalGrade: previousAttempt.finalGrade,
          completedAt: previousAttempt.completedAt,
          saved: true,
        }
      : null,
  );
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [deadlineAt, setDeadlineAt] = useState<number | null>(null);
  const [examSessionId, setExamSessionId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [hydrated, setHydrated] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetNonce, setResetNonce] = useState(0);

  const questionsBySection = useMemo(
    () =>
      assignment.sections.map((section) => ({
        section,
        questions: assignment.questions.filter((q) => q.sectionId === section.id),
      })),
    [assignment],
  );

  useEffect(() => {
    let active = true;

    if (mode === "view") {
      setAnswers(previousAttempt?.answers ?? {});
      setSubmitted(Boolean(previousAttempt));
      setReview(
        previousAttempt
          ? {
              autoScore: previousAttempt.autoScore,
              maxScore: previousAttempt.maxScore,
              finalGrade: previousAttempt.finalGrade,
              completedAt: previousAttempt.completedAt,
              saved: true,
            }
          : null,
      );
      setExamSessionId(null);
      setDeadlineAt(null);
      setStartedAt(null);
      setHydrated(true);
      return () => {
        active = false;
      };
    }

    if (mode === "rewind") {
      setAnswers({});
      setSubmitted(false);
      setReview(null);
      setExamSessionId(null);
      setDeadlineAt(null);
      setStartedAt(null);
      setHydrated(true);
      return () => {
        active = false;
      };
    }

    const draft = readTimedDraft(assignment.id);
    setAnswers(draft?.answers ?? {});
    setSubmitted(false);
    setReview(null);
    setError(null);
    setHydrated(false);

    void (async () => {
      try {
        const response = await fetch("/api/attempts/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assignmentId: assignment.id }),
        });
        const payload = (await response.json()) as {
          error?: string;
          session?: ServerExamSession;
        };
        if (!response.ok || !payload.session) {
          throw new Error(payload.error ?? "Could not start the timed exam.");
        }
        if (!active) return;
        const session = payload.session;
        setExamSessionId(session.id);
        setStartedAt(Date.parse(session.startedAt));
        setDeadlineAt(Date.parse(session.deadlineAt));
        setNow(Date.now());
      } catch (cause) {
        if (active) {
          setExamSessionId(null);
          setDeadlineAt(null);
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not start the timed exam.",
          );
        }
      } finally {
        if (active) setHydrated(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [assignment.id, mode, previousAttempt, resetNonce]);

  useEffect(() => {
    if (
      mode !== "timed" ||
      submitted ||
      !hydrated ||
      startedAt === null ||
      examSessionId === null
    ) {
      return;
    }
    writeTimedDraft(assignment.id, { startedAt, answers });
  }, [answers, assignment.id, examSessionId, hydrated, mode, startedAt, submitted]);

  useEffect(() => {
    if (mode !== "timed" || submitted) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [mode, submitted]);

  const secondsLeft =
    mode === "timed" && deadlineAt !== null
      ? Math.max(0, Math.ceil((deadlineAt - now) / 1000))
      : assignment.durationMinutes * 60;
  const tone = timerTone(secondsLeft);
  const timeUp = mode === "timed" && deadlineAt !== null && secondsLeft <= 0;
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

    try {
      if (mode === "timed" && (!examSessionId || timeUp)) {
        throw new Error(
          timeUp
            ? "The exam deadline has passed. The server will not accept a late submission."
            : "The server-issued exam session is not ready.",
        );
      }

      const response = await fetch("/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignmentId: assignment.id,
          answers,
          mode: mode === "timed" ? "timed" : "practice",
          ...(mode === "timed" ? { sessionId: examSessionId } : {}),
        }),
      });
      const payload = (await response.json()) as {
        error?: string;
        autoScore?: number;
        maxScore?: number;
        finalGrade?: number;
        attempt?: AssignmentAttemptRecord;
      };

      if (!response.ok) {
        throw new Error(payload.error ?? "Could not submit the exam.");
      }

      if (
        typeof payload.autoScore !== "number" ||
        typeof payload.maxScore !== "number"
      ) {
        throw new Error("The server did not return a valid score.");
      }

      if (mode === "timed") {
        if (!payload.attempt) {
          throw new Error("The server did not return the saved attempt.");
        }
        clearTimedDraft(assignment.id);
      }

      setReview({
        autoScore: payload.autoScore,
        maxScore: payload.maxScore,
        finalGrade:
          payload.attempt?.finalGrade ??
          payload.finalGrade ??
          payload.autoScore,
        completedAt: payload.attempt?.completedAt ?? new Date().toISOString(),
        saved: mode === "timed",
      });
      setSubmitted(true);
      setConfirmOpen(false);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not submit the exam.",
      );
    } finally {
      setPending(false);
    }
  }

  function restart() {
    if (mode === "timed") clearTimedDraft(assignment.id);
    setAnswers({});
    setSubmitted(false);
    setReview(null);
    setError(null);
    setConfirmOpen(false);
    setStartedAt(null);
    setDeadlineAt(null);
    setExamSessionId(null);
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
    mode === "timed"
      ? "Timed exam"
      : mode === "rewind"
        ? "Rewind mode"
        : "View result";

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
              {review.saved ? "Saved result" : "Practice score"}
            </span>
            <strong>
              {formatScore(review.saved ? review.finalGrade : review.autoScore)}/
              {formatScore(review.maxScore)}
            </strong>
            <span className="exam-score-note">
              {review.saved ? "final grade" : "auto-scored"}
            </span>
          </div>
        ) : null}
      </div>

      {assignment.instructions ? (
        <p className="exam-instructions">{assignment.instructions}</p>
      ) : null}

      {timeUp && !submitted ? (
        <p className="exam-timeup-note">
          The server deadline has passed. Late submissions are rejected.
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
                disabled={submitted || mode === "view" || timeUp}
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
            disabled={
              pending ||
              !hydrated ||
              (mode === "timed" && (!examSessionId || timeUp))
            }
            onClick={() => setConfirmOpen(true)}
          >
            {mode === "timed" ? "Submit exam" : "Check practice score"}
          </button>
        </div>
      ) : null}

      {submitted && review ? (
        <div className="exam-afterword">
          <p>
            {review.saved
              ? `Saved on ${new Date(review.completedAt).toLocaleString()}. Auto ${formatScore(review.autoScore)}; final ${formatScore(review.finalGrade)}/${formatScore(review.maxScore)}. Short answers and essays are graded by the teacher.`
              : `Practice auto-score: ${formatScore(review.autoScore)}/${formatScore(review.maxScore)}. Correct answers and grading keys are not sent to student devices.`}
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
        title={mode === "timed" ? "Submit this exam?" : "Check practice score?"}
        message={
          mode === "timed"
            ? `You answered ${answeredCount} of ${assignment.questions.length} questions. Your latest timed result will be saved.`
            : `You answered ${answeredCount} of ${assignment.questions.length} questions. The server will return an aggregate score only; answer keys are not disclosed.`
        }
        confirmLabel={mode === "timed" ? "Submit and save" : "Check score"}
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
  disabled,
  onSingleChoice,
  onMultipleChoice,
  onTextAnswer,
}: {
  question: StudentAssignmentQuestion;
  index: number;
  answer?: AnswerValue;
  disabled: boolean;
  onSingleChoice: (questionId: string, optionId: string) => void;
  onMultipleChoice: (questionId: string, optionId: string) => void;
  onTextAnswer: (
    questionId: string,
    type: "short_text" | "essay",
    text: string,
  ) => void;
}) {
  return (
    <article className="exam-question">
      <p className="exam-question-kicker">
        Question {index} · {formatScore(question.points)} pts · {TYPE_LABEL[question.type]}
      </p>
      <p className="exam-question-prompt">{question.prompt}</p>
      <QuestionInputs
        question={question}
        answer={answer}
        disabled={disabled}
        onSingleChoice={onSingleChoice}
        onMultipleChoice={onMultipleChoice}
        onTextAnswer={onTextAnswer}
      />
    </article>
  );
}

function QuestionInputs(props: {
  question: StudentAssignmentQuestion;
  answer?: AnswerValue;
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
          return (
            <label
              key={option.id}
              className={`exam-option${selected ? " selected" : ""}`}
            >
              <input
                type="radio"
                name={question.id}
                disabled={disabled}
                checked={selected}
                onChange={() => onSingleChoice(question.id, option.id)}
              />
              <span>{option.id.toUpperCase()}. {option.text}</span>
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
          return (
            <label
              key={option.id}
              className={`exam-option${selected ? " selected" : ""}`}
            >
              <input
                type="checkbox"
                disabled={disabled}
                checked={Boolean(selected)}
                onChange={() => onMultipleChoice(question.id, option.id)}
              />
              <span>{option.id.toUpperCase()}. {option.text}</span>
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
