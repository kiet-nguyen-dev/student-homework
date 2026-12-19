-- Server-authoritative timed exam sessions and atomic grade persistence.

create table if not exists public.exam_sessions (
  id uuid primary key default gen_random_uuid(),
  exam_id text not null references public.exams(id) on delete cascade,
  user_id text not null references public.app_users(id) on delete cascade,
  started_at timestamptz not null,
  deadline_at timestamptz not null,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  constraint exam_sessions_one_per_user_exam unique (exam_id, user_id),
  constraint exam_sessions_deadline_after_start check (deadline_at > started_at),
  constraint exam_sessions_submission_after_start
    check (submitted_at is null or submitted_at >= started_at)
);

create index if not exists exam_sessions_user_id_idx
  on public.exam_sessions(user_id);

alter table public.exam_sessions enable row level security;
revoke all on public.exam_sessions from anon, authenticated;
grant all on public.exam_sessions to postgres, service_role;

-- Reuse an in-progress session. A completed session may be restarted as a
-- new attempt; an expired, unsubmitted session remains expired and cannot be
-- renewed by refreshing the page. The unique constraint/upsert make start
-- requests idempotent.
create or replace function public.start_exam_session(
  p_exam_id text,
  p_user_id text,
  p_duration_minutes integer
)
returns setof public.exam_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := clock_timestamp();
begin
  if p_duration_minutes <= 0 or p_duration_minutes > 1440 then
    raise exception 'Invalid exam duration';
  end if;

  return query
  insert into public.exam_sessions (
    exam_id, user_id, started_at, deadline_at, submitted_at
  )
  values (
    p_exam_id,
    p_user_id,
    v_now,
    v_now + make_interval(mins => p_duration_minutes),
    null
  )
  on conflict (exam_id, user_id) do update
  set
    started_at = case
      when exam_sessions.submitted_at is not null
        
      then excluded.started_at
      else exam_sessions.started_at
    end,
    deadline_at = case
      when exam_sessions.submitted_at is not null
        
      then excluded.deadline_at
      else exam_sessions.deadline_at
    end,
    submitted_at = case
      when exam_sessions.submitted_at is not null
        
      then null
      else exam_sessions.submitted_at
    end
  returning *;
end;
$$;

revoke all on function public.start_exam_session(text, text, integer)
  from public, anon, authenticated;
grant execute on function public.start_exam_session(text, text, integer)
  to service_role;

-- Replace question-level grading and the aggregate grade in one transaction.
-- Values are supplied by the server after validation against the exam snapshot.
create or replace function public.save_attempt_grading(
  p_attempt_id uuid,
  p_auto_score numeric,
  p_auto_max numeric,
  p_teacher_score numeric,
  p_teacher_max numeric,
  p_adjustment numeric,
  p_feedback text,
  p_graded_by text,
  p_graded_at timestamptz,
  p_question_grades jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.attempts where id = p_attempt_id) then
    raise exception 'Attempt not found';
  end if;

  if jsonb_typeof(p_question_grades) <> 'array' then
    raise exception 'Question grades must be a JSON array';
  end if;

  delete from public.attempt_question_grades
  where attempt_id = p_attempt_id;

  insert into public.attempt_question_grades (
    attempt_id,
    question_id,
    question_type,
    teacher_score,
    teacher_feedback,
    max_points
  )
  select
    p_attempt_id,
    item->>'questionId',
    item->>'questionType',
    nullif(item->>'teacherScore', '')::numeric,
    item->>'teacherFeedback',
    (item->>'maxPoints')::numeric
  from jsonb_array_elements(p_question_grades) as grades(item);

  insert into public.attempt_grades (
    attempt_id,
    auto_score,
    auto_max,
    teacher_score,
    teacher_max,
    adjustment,
    feedback,
    graded_by,
    graded_at
  )
  values (
    p_attempt_id,
    p_auto_score,
    p_auto_max,
    p_teacher_score,
    p_teacher_max,
    p_adjustment,
    p_feedback,
    p_graded_by,
    p_graded_at
  )
  on conflict (attempt_id) do update set
    auto_score = excluded.auto_score,
    auto_max = excluded.auto_max,
    teacher_score = excluded.teacher_score,
    teacher_max = excluded.teacher_max,
    adjustment = excluded.adjustment,
    feedback = excluded.feedback,
    graded_by = excluded.graded_by,
    graded_at = excluded.graded_at;
end;
$$;

revoke all on function public.save_attempt_grading(
  uuid, numeric, numeric, numeric, numeric, numeric, text, text, timestamptz, jsonb
) from public, anon, authenticated;
grant execute on function public.save_attempt_grading(
  uuid, numeric, numeric, numeric, numeric, numeric, text, text, timestamptz, jsonb
) to service_role;


-- Check the database deadline and persist the attempt, score, and submitted
-- marker in one transaction. A request cannot win a race against the deadline
-- between the application check and the persistence operation.
create or replace function public.submit_exam_attempt(
  p_session_id uuid,
  p_exam_id text,
  p_user_id text,
  p_student_display_name text,
  p_answers jsonb,
  p_exam_snapshot jsonb,
  p_auto_score numeric,
  p_auto_max numeric,
  p_teacher_max numeric
)
returns public.attempts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_session public.exam_sessions%rowtype;
  v_attempt public.attempts%rowtype;
begin
  select *
    into v_session
    from public.exam_sessions
   where id = p_session_id
     and exam_id = p_exam_id
     and user_id = p_user_id
   for update;

  if not found then
    raise exception 'Exam session not found';
  end if;

  if v_session.submitted_at is not null then
    raise exception 'Exam session already submitted';
  end if;

  if v_now > v_session.deadline_at then
    raise exception 'Exam deadline has passed';
  end if;

  insert into public.attempts (
    exam_id,
    user_id,
    student_display_name,
    attempted_at,
    answers_snapshot,
    exam_snapshot
  )
  values (
    p_exam_id,
    p_user_id,
    p_student_display_name,
    v_now,
    p_answers,
    p_exam_snapshot
  )
  on conflict (exam_id, user_id) do update set
    student_display_name = excluded.student_display_name,
    attempted_at = excluded.attempted_at,
    answers_snapshot = excluded.answers_snapshot,
    exam_snapshot = excluded.exam_snapshot
  returning * into v_attempt;

  delete from public.attempt_question_grades
   where attempt_id = v_attempt.id;

  insert into public.attempt_grades (
    attempt_id,
    auto_score,
    auto_max,
    teacher_score,
    teacher_max,
    adjustment,
    feedback,
    graded_by,
    graded_at
  )
  values (
    v_attempt.id,
    p_auto_score,
    p_auto_max,
    null,
    p_teacher_max,
    0,
    null,
    null,
    null
  )
  on conflict (attempt_id) do update set
    auto_score = excluded.auto_score,
    auto_max = excluded.auto_max,
    teacher_score = null,
    teacher_max = excluded.teacher_max,
    adjustment = 0,
    feedback = null,
    graded_by = null,
    graded_at = null;

  update public.exam_sessions
     set submitted_at = v_now
   where id = v_session.id;

  return v_attempt;
end;
$$;

revoke all on function public.submit_exam_attempt(
  uuid, text, text, text, jsonb, jsonb, numeric, numeric, numeric
) from public, anon, authenticated;
grant execute on function public.submit_exam_attempt(
  uuid, text, text, text, jsonb, jsonb, numeric, numeric, numeric
) to service_role;
