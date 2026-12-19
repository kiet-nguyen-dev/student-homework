-- Flatten exam/attempt/grade shape:
-- exams: exam_json + max_score (no json_file)
-- attempts: FK to exam only (no exam_snapshot)
-- attempt_grades: auto_score, teacher_score, final_grade (no maxes, adjustment, or per-question rows)

drop function if exists public.save_attempt_grading(
  uuid, numeric, numeric, numeric, numeric, numeric, text, text, timestamptz, jsonb
);
drop function if exists public.submit_exam_attempt(
  uuid, text, text, text, jsonb, jsonb, numeric, numeric, numeric
);

drop table if exists public.attempt_question_grades cascade;

alter table public.exams
  add column if not exists max_score numeric(8, 2);

update public.exams
set max_score = coalesce((
  select sum(coalesce((question->>'points')::numeric, 0))
  from jsonb_array_elements(coalesce(exam_json->'questions', '[]'::jsonb)) as question
), 0)
where max_score is null;

alter table public.exams
  alter column max_score set default 0,
  alter column max_score set not null;

alter table public.exams
  drop constraint if exists exams_max_score_nonneg;
alter table public.exams
  add constraint exams_max_score_nonneg check (max_score >= 0);

alter table public.exams drop column if exists json_file;

alter table public.attempts drop column if exists exam_snapshot;

alter table public.attempt_grades
  add column if not exists final_grade numeric(8, 2);

update public.attempt_grades as grades
set final_grade = least(
  grades.auto_score
    + coalesce(grades.teacher_score, 0)
    + coalesce(grades.adjustment, 0),
  exams.max_score
)
from public.attempts
join public.exams on exams.id = attempts.exam_id
where grades.attempt_id = attempts.id
  and grades.final_grade is null;

update public.attempt_grades
set final_grade = coalesce(final_grade, auto_score, 0)
where final_grade is null;

alter table public.attempt_grades
  alter column final_grade set default 0,
  alter column final_grade set not null;

alter table public.attempt_grades
  drop column if exists auto_max,
  drop column if exists teacher_max,
  drop column if exists adjustment;

create or replace function public.enforce_final_grade_cap()
returns trigger
language plpgsql
as $$
declare
  v_max numeric;
begin
  select exams.max_score
    into v_max
    from public.attempts
    join public.exams on exams.id = attempts.exam_id
   where attempts.id = new.attempt_id;

  if v_max is null then
    raise exception 'Attempt exam not found';
  end if;

  if new.final_grade < 0 then
    raise exception 'final_grade cannot be negative';
  end if;

  if new.final_grade > v_max then
    raise exception 'final_grade (%) exceeds exam max_score (%)', new.final_grade, v_max;
  end if;

  return new;
end;
$$;

drop trigger if exists attempt_grades_final_grade_cap on public.attempt_grades;
create trigger attempt_grades_final_grade_cap
before insert or update of final_grade, attempt_id
on public.attempt_grades
for each row
execute procedure public.enforce_final_grade_cap();

create or replace function public.save_attempt_grading(
  p_attempt_id uuid,
  p_teacher_score numeric,
  p_final_grade numeric,
  p_feedback text,
  p_graded_by text,
  p_graded_at timestamptz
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

  update public.attempt_grades
     set teacher_score = p_teacher_score,
         final_grade = p_final_grade,
         feedback = p_feedback,
         graded_by = p_graded_by,
         graded_at = p_graded_at
   where attempt_id = p_attempt_id;

  if not found then
    raise exception 'Attempt grade row not found';
  end if;
end;
$$;

revoke all on function public.save_attempt_grading(
  uuid, numeric, numeric, text, text, timestamptz
) from public, anon, authenticated;
grant execute on function public.save_attempt_grading(
  uuid, numeric, numeric, text, text, timestamptz
) to service_role;

create or replace function public.submit_exam_attempt(
  p_session_id uuid,
  p_exam_id text,
  p_user_id text,
  p_student_display_name text,
  p_answers jsonb,
  p_auto_score numeric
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
  v_max numeric;
  v_final numeric;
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

  select max_score into v_max from public.exams where id = p_exam_id;
  if v_max is null then
    raise exception 'Exam not found';
  end if;

  v_final := least(greatest(coalesce(p_auto_score, 0), 0), v_max);

  insert into public.attempts (
    exam_id,
    user_id,
    student_display_name,
    attempted_at,
    answers_snapshot
  )
  values (
    p_exam_id,
    p_user_id,
    p_student_display_name,
    v_now,
    p_answers
  )
  on conflict (exam_id, user_id) do update set
    student_display_name = excluded.student_display_name,
    attempted_at = excluded.attempted_at,
    answers_snapshot = excluded.answers_snapshot
  returning * into v_attempt;

  insert into public.attempt_grades (
    attempt_id,
    auto_score,
    teacher_score,
    final_grade,
    feedback,
    graded_by,
    graded_at
  )
  values (
    v_attempt.id,
    coalesce(p_auto_score, 0),
    null,
    v_final,
    null,
    null,
    null
  )
  on conflict (attempt_id) do update set
    auto_score = excluded.auto_score,
    teacher_score = null,
    final_grade = excluded.final_grade,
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
  uuid, text, text, text, jsonb, numeric
) from public, anon, authenticated;
grant execute on function public.submit_exam_attempt(
  uuid, text, text, text, jsonb, numeric
) to service_role;
