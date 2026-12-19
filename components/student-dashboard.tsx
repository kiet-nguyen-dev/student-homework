import Link from "next/link";
import { Clock3, FileText, Target } from "lucide-react";
import type { AssignmentAttemptRecord } from "@/lib/assignment-types";
import type { StudentAssignmentDocument } from "@/lib/assignments/student-view";
import { displayAssignmentTitle } from "@/lib/display-titles";

type StudentDashboardProps = {
  assignments: StudentAssignmentDocument[];
  attempts: Record<string, AssignmentAttemptRecord | null>;
  activeId: string;
};

function maxPoints(assignment: StudentAssignmentDocument) {
  return assignment.questions.reduce((sum, q) => sum + q.points, 0);
}

const DROPPED_HERO_SENTENCE =
  "Focuses on developing students' practical IT skills and their ability to use technology to solve real-world problems.";

function heroDescription(text: string) {
  return text
    .replace(DROPPED_HERO_SENTENCE, "")
    .replace(/^\s*\.\s*/, "")
    .trim();
}

export function StudentDashboard({
  assignments,
  attempts,
  activeId,
}: StudentDashboardProps) {
  const active =
    assignments.find((item) => item.id === activeId) ?? assignments[0];

  if (!active) {
    return (
      <section id="view-dashboard">
        <p className="hero-desc">No tests available.</p>
      </section>
    );
  }

  const displayTitle = displayAssignmentTitle(active.id, active.title);
  const description = heroDescription(active.description);
  const attempt = attempts[active.id] ?? null;
  const total = maxPoints(active);
  const autoPercent =
    attempt && attempt.maxScore > 0
      ? Math.round((attempt.finalGrade / attempt.maxScore) * 100)
      : 0;

  return (
    <section id="view-dashboard">
      <div className="course-tabs-bar">
        {assignments.map((assignment) => {
          const isActive = assignment.id === active.id;
          const tabTitle = displayAssignmentTitle(
            assignment.id,
            assignment.title,
          );
          return (
            <Link
              key={assignment.id}
              href={`/student?course=${assignment.id}`}
              className={`course-tab${isActive ? " active" : ""}`}
            >
              <span className="course-tab-left">
                <span className="course-tag">Test</span>
                <span className="course-code">ICT-12</span>
              </span>
              <span className="course-tab-meta">
                <span className="course-name">{tabTitle}</span>
                <span className="course-count">
                  {assignment.questions.length} Questions • 1 Exam
                </span>
              </span>
            </Link>
          );
        })}
      </div>

      <div className="hero-section">
        <h1 className="hero-title">{displayTitle}</h1>
        {description ? <p className="hero-desc">{description}</p> : null}
        <div className="stats-overview stats-overview-3">
          <div className="stat-card">
            <span className="stat-num">{active.questions.length}</span>
            <span className="stat-label">Total Questions</span>
          </div>
          <div className="stat-card">
            <span className="stat-num">1</span>
            <span className="stat-label">Full Length Exams</span>
          </div>
          <div className="stat-card">
            <span className="stat-num">{attempt ? `${autoPercent}%` : "—"}</span>
            <span className="stat-label">Mastery Rate</span>
          </div>
        </div>
      </div>

      <div className="section-heading">
        <h2>Select a Practice Exam</h2>
        <span className="badge-pill">
          {active.questions.length} questions • {total} pts
        </span>
      </div>

      <div className="exams-grid">
        <article className="exam-card">
          <div>
            <div className="exam-card-top">
              <span className="exam-number-tag">Exam</span>
              {attempt ? (
                <span className="exam-score-pill passed">
                  Best: {autoPercent}%
                </span>
              ) : (
                <span className="exam-score-pill">Not attempted</span>
              )}
            </div>
            <h3 className="exam-card-title">{active.title}</h3>
            <div className="exam-card-meta">
              <span className="meta-item">
                <FileText size={13} />
                {active.questions.length} Questions
              </span>
              <span className="meta-item">
                <Clock3 size={13} />
                {active.durationMinutes} Mins
              </span>
              <span className="meta-item">
                <Target size={13} />
                Pass: {active.passingScore} pts
              </span>
            </div>
          </div>
          <div className="exam-card-actions exam-card-actions-3">
            <Link
              href={`/student/assignments/${active.id}?mode=rewind`}
              className="btn btn-sm btn-secondary"
            >
              Rewind Mode
            </Link>
            <Link
              href={`/student/assignments/${active.id}?mode=timed`}
              className="btn btn-sm btn-primary"
            >
              Timed Exam
            </Link>
            <Link
              href={`/student/assignments/${active.id}?mode=view`}
              className="btn btn-sm btn-outline"
            >
              View Result
            </Link>
          </div>
        </article>
      </div>
    </section>
  );
}