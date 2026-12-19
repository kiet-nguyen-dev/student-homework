import type {
  AnswerValue,
  AssignmentDocument,
} from "@/lib/assignment-types";

export type AnswerValidation =
  | { ok: true; answers: Record<string, AnswerValue> }
  | { ok: false; error: string };

export function validateAssignmentAnswers(
  assignment: AssignmentDocument,
  input: unknown,
): AnswerValidation {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Answers must be an object." };
  }

  const source = input as Record<string, unknown>;
  const questions = new Map(assignment.questions.map((question) => [question.id, question]));
  const answers: Record<string, AnswerValue> = {};

  for (const [questionId, raw] of Object.entries(source)) {
    const question = questions.get(questionId);
    if (!question) {
      return { ok: false, error: "Submission contains an unknown question." };
    }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return { ok: false, error: `Invalid answer for question ${questionId}.` };
    }

    const answer = raw as Record<string, unknown>;
    if (answer.type !== question.type) {
      return { ok: false, error: `Answer type does not match question ${questionId}.` };
    }

    if (question.type === "single_choice") {
      if (
        typeof answer.optionId !== "string" ||
        !question.options.some((option) => option.id === answer.optionId)
      ) {
        return { ok: false, error: `Invalid option for question ${questionId}.` };
      }
      answers[questionId] = { type: "single_choice", optionId: answer.optionId };
      continue;
    }

    if (question.type === "multiple_choice") {
      if (
        !Array.isArray(answer.optionIds) ||
        answer.optionIds.length > question.options.length ||
        answer.optionIds.some(
          (id) =>
            typeof id !== "string" ||
            !question.options.some((option) => option.id === id),
        ) ||
        new Set(answer.optionIds).size !== answer.optionIds.length
      ) {
        return { ok: false, error: `Invalid options for question ${questionId}.` };
      }
      answers[questionId] = {
        type: "multiple_choice",
        optionIds: answer.optionIds as string[],
      };
      continue;
    }

    const maximumLength = question.type === "essay" ? 20000 : 2000;
    if (typeof answer.text !== "string" || answer.text.length > maximumLength) {
      return { ok: false, error: `Invalid text for question ${questionId}.` };
    }
    answers[questionId] =
      question.type === "essay"
        ? { type: "essay", text: answer.text }
        : { type: "short_text", text: answer.text };
  }

  return { ok: true, answers };
}
