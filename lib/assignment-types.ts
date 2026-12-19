export type QuestionType =
  | "single_choice"
  | "multiple_choice"
  | "short_text"
  | "essay";

export type AssignmentSection = {
  id: string;
  title: string;
  description?: string;
};

export type QuestionOption = {
  id: string;
  text: string;
};

export type AssignmentQuestionBase = {
  id: string;
  sectionId: string;
  type: QuestionType;
  points: number;
  prompt: string;
};

export type SingleChoiceQuestion = AssignmentQuestionBase & {
  type: "single_choice";
  options: QuestionOption[];
  correctOptionId: string;
};

export type MultipleChoiceQuestion = AssignmentQuestionBase & {
  type: "multiple_choice";
  options: QuestionOption[];
  correctOptionIds: string[];
};

export type ShortTextQuestion = AssignmentQuestionBase & {
  type: "short_text";
  acceptableAnswers: string[];
  caseSensitive?: boolean;
};

export type EssayQuestion = AssignmentQuestionBase & {
  type: "essay";
  modelAnswer: string;
  gradingNotes?: string;
};

export type AssignmentQuestion =
  | SingleChoiceQuestion
  | MultipleChoiceQuestion
  | ShortTextQuestion
  | EssayQuestion;

export type AssignmentDocument = {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  /** Minimum total points required to pass the exam. */
  passingScore: number;
  instructions?: string;
  sections: AssignmentSection[];
  questions: AssignmentQuestion[];
};

export type UserRole = "admin" | "teacher" | "student";

export type SessionUser = {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
};

export type AnswerValue =
  | { type: "single_choice"; optionId: string }
  | { type: "multiple_choice"; optionIds: string[] }
  | { type: "short_text"; text: string }
  | { type: "essay"; text: string };

export type AssignmentAttemptRecord = {
  id: string;
  assignmentId: string;
  userId: string;
  studentDisplayName: string;
  answers: Record<string, AnswerValue>;
  examSnapshot: AssignmentDocument | null;
  autoScore: number;
  maxAutoScore: number;
  teacherScore: number | null;
  maxTeacherScore: number;
  gradeAdjustment: number;
  feedback: string | null;
  /** ISO timestamp of the attempt (`attempts.attempted_at`). */
  completedAt: string;
};

export type QuestionGrade = {
  questionId: string;
  questionType?: "short_text" | "essay";
  teacherScore: number | null;
  teacherFeedback: string | null;
  maxPoints: number;
};