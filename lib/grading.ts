import type {
  AnswerValue,
  AssignmentDocument,
  AssignmentQuestion,
} from "@/lib/assignment-types";

function normalizeText(value: string, caseSensitive?: boolean) {
  const trimmed = value.trim();
  return caseSensitive ? trimmed : trimmed.toLowerCase();
}

export function isAnswerCorrect(
  question: AssignmentQuestion,
  answer: AnswerValue | undefined,
): boolean {
  if (!answer || answer.type !== question.type) return false;

  switch (question.type) {
    case "single_choice":
      return (
        answer.type === "single_choice" &&
        answer.optionId === question.correctOptionId
      );
    case "multiple_choice": {
      if (answer.type !== "multiple_choice") return false;
      const selected = [...answer.optionIds].sort().join(",");
      const expected = [...question.correctOptionIds].sort().join(",");
      return selected === expected;
    }
    case "short_text": {
      if (answer.type !== "short_text") return false;
      const given = normalizeText(answer.text, question.caseSensitive);
      return question.acceptableAnswers.some(
        (item) => normalizeText(item, question.caseSensitive) === given,
      );
    }
    case "essay":
      return false;
    default:
      return false;
  }
}

export function isAutoGradedQuestion(question: AssignmentQuestion) {
  return question.type === "single_choice" || question.type === "multiple_choice";
}

export function isTeacherGradedQuestion(
  question: AssignmentQuestion,
): question is Extract<AssignmentQuestion, { type: "short_text" | "essay" }> {
  return question.type === "short_text" || question.type === "essay";
}

export function computeAutoScore(
  assignment: AssignmentDocument,
  answers: Record<string, AnswerValue>,
) {
  let autoScore = 0;
  let maxAutoScore = 0;

  for (const question of assignment.questions) {
    if (!isAutoGradedQuestion(question)) continue;
    maxAutoScore += question.points;
    if (isAnswerCorrect(question, answers[question.id])) {
      autoScore += question.points;
    }
  }

  return { autoScore, maxAutoScore };
}

export function computeTeacherMaxScore(assignment: AssignmentDocument) {
  return assignment.questions
    .filter(isTeacherGradedQuestion)
    .reduce((sum, question) => sum + question.points, 0);
}

export function computeTotalScore(input: {
  autoScore: number;
  teacherScore: number | null;
  gradeAdjustment: number;
}) {
  return input.autoScore + (input.teacherScore ?? 0) + input.gradeAdjustment;
}

export function getCorrectAnswerLabel(question: AssignmentQuestion): string {
  switch (question.type) {
    case "single_choice": {
      const opt = question.options.find(
        (o) => o.id === question.correctOptionId,
      );
      return opt ? `${opt.id.toUpperCase()}. ${opt.text}` : question.correctOptionId;
    }
    case "multiple_choice":
      return question.correctOptionIds
        .map((id) => {
          const opt = question.options.find((o) => o.id === id);
          return opt ? `${opt.id.toUpperCase()}. ${opt.text}` : id;
        })
        .join("; ");
    case "short_text":
      return question.acceptableAnswers.join(" / ");
    case "essay":
      return question.modelAnswer;
    default:
      return "";
  }
}