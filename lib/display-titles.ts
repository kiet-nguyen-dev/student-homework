export const SITE_NAME = "Homework Portal";

export const ICT_12_DISPLAY_TITLE =
  "Information and Communication Technology 12";

export function displayAssignmentTitle(assignmentId: string, fallback: string) {
  if (assignmentId === "bai-kiem-tra-dau-vao-tin-hoc-12") {
    return ICT_12_DISPLAY_TITLE;
  }
  return fallback;
}