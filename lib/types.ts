export type UserRole = "student" | "teacher";

export type ExamMode = "study" | "timed";

export type Course = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  badgeLabel: string;
  totalQuestions: number;
  examCount: number;
  domainCount: number;
};

export type Exam = {
  id: string;
  courseId: string;
  label: string;
  title: string;
  questionCount: number;
  durationMinutes: number;
  passingScore: number;
  sortOrder: number;
};

export type QuestionChoice = {
  id: string;
  questionId: string;
  body: string;
  isCorrect: boolean;
};

export type Question = {
  id: string;
  examId: string;
  body: string;
  explanation: string | null;
  sortOrder: number;
  choices: QuestionChoice[];
};

export type Profile = {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
};

export type ExamAttemptSummary = {
  examId: string;
  bestScore: number | null;
  passed: boolean;
  attemptCount: number;
};

export type ExamWithProgress = Exam & {
  bestScore: number | null;
  passed: boolean;
  attempted: boolean;
};