import type {
  AssignmentDocument,
  AssignmentQuestion,
   MultipleChoiceQuestion,
  SingleChoiceQuestion,
  ShortTextQuestion,
  EssayQuestion,
  AssignmentAttemptRecord,
} from "@/lib/assignment-types";

export type StudentAssignmentQuestion =
  | Omit<SingleChoiceQuestion, "correctOptionId">
  | Omit<MultipleChoiceQuestion, "correctOptionIds">
  | Omit<ShortTextQuestion, "acceptableAnswers">
  | Omit<EssayQuestion, "modelAnswer" | "gradingNotes">;

export type StudentAssignmentDocument = Omit<
  AssignmentDocument,
  "questions"
> & {
  questions: StudentAssignmentQuestion[];
};

export function toStudentQuestion(
  question: AssignmentQuestion,
): StudentAssignmentQuestion {
  const visible = { ...question } as Record<string, unknown>;

  switch (question.type) {
    case "single_choice":
      delete visible.correctOptionId;
      break;
    case "multiple_choice":
      delete visible.correctOptionIds;
      break;
    case "short_text":
      delete visible.acceptableAnswers;
      break;
    case "essay":
      delete visible.modelAnswer;
      delete visible.gradingNotes;
      break;
  }

  return visible as StudentAssignmentQuestion;
}

export function toStudentAssignment(
  assignment: AssignmentDocument,
): StudentAssignmentDocument {
  return {
    ...assignment,
    sections: assignment.sections,
    questions: assignment.questions.map(toStudentQuestion),
  };
}

/**
 * Attempt snapshots contain the answer key and are retained for teacher
 * grading. Never serialize that snapshot into a student page or API response.
 */
export function toStudentAttempt(
  attempt: AssignmentAttemptRecord,
): AssignmentAttemptRecord {
  return {
    ...attempt,
    examSnapshot: null,
  };
}
