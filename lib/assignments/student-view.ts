import type {
  AssignmentDocument,
  AssignmentQuestion,
  AssignmentSection,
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
  switch (question.type) {
    case "single_choice": {
      const { correctOptionId: _correctOptionId, ...visible } = question;
      return visible;
    }
    case "multiple_choice": {
      const { correctOptionIds: _correctOptionIds, ...visible } = question;
      return visible;
    }
    case "short_text": {
      const { acceptableAnswers: _acceptableAnswers, ...visible } = question;
      return visible;
    }
    case "essay": {
      const {
        modelAnswer: _modelAnswer,
        gradingNotes: _gradingNotes,
        ...visible
      } = question;
      return visible;
    }
  }
}

export function toStudentAssignment(
  assignment: AssignmentDocument,
): StudentAssignmentDocument {
  return {
    ...assignment,
    sections: assignment.sections.map((section: AssignmentSection) => ({ ...section })),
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
