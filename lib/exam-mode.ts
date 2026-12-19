export const EXAM_MODES = ["timed", "rewind", "view"] as const;

export type ExamMode = (typeof EXAM_MODES)[number];

export function parseExamMode(
  value: string | string[] | undefined,
): ExamMode {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === "rewind" || raw === "view" || raw === "timed") return raw;
  if (raw === "study") return "rewind";
  return "timed";
}
