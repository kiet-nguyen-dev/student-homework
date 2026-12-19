-- Student Homework schema (canonical).
-- Access: Next.js cookie sessions + SUPABASE_SERVICE_ROLE_KEY. Anon cannot read tables.

create extension if not exists "pgcrypto";

drop table if exists public.attempt_question_grades cascade;
drop table if exists public.attempt_grades cascade;
drop table if exists public.exam_sessions cascade;
drop table if exists public.attempts cascade;
drop table if exists public.assignment_attempts cascade;
drop table if exists public.exams cascade;
drop table if exists public.assignments cascade;

create table if not exists public.app_users (
  id text primary key,
  username text not null unique,
  display_name text not null,
  password_hash text not null,
  role text not null check (role in ('admin', 'teacher', 'student')),
  created_at timestamptz not null default now()
);

create table public.exams (
  id text primary key,
  title text not null,
  description text not null default '',
  duration_minutes int not null check (duration_minutes > 0),
  passing_score numeric(8, 2) not null default 0 check (passing_score >= 0),
  max_score numeric(8, 2) not null default 0 check (max_score >= 0),
  exam_json jsonb not null,
  created_by text references public.app_users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id text not null references public.exams (id) on delete cascade,
  user_id text not null references public.app_users (id) on delete cascade,
  student_display_name text not null,
  attempted_at timestamptz not null default now(),
  answers_snapshot jsonb not null default '{}'::jsonb,
  unique (exam_id, user_id)
);

create table public.attempt_grades (
  attempt_id uuid primary key references public.attempts (id) on delete cascade,
  auto_score numeric(8, 2) not null default 0 check (auto_score >= 0),
  teacher_score numeric(8, 2) check (teacher_score is null or teacher_score >= 0),
  final_grade numeric(8, 2) not null default 0 check (final_grade >= 0),
  feedback text,
  graded_by text references public.app_users (id) on delete set null,
  graded_at timestamptz
);

create table public.exam_sessions (
  id uuid primary key default gen_random_uuid(),
  exam_id text not null references public.exams (id) on delete cascade,
  user_id text not null references public.app_users (id) on delete cascade,
  started_at timestamptz not null,
  deadline_at timestamptz not null,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  constraint exam_sessions_one_per_user_exam unique (exam_id, user_id),
  constraint exam_sessions_deadline_after_start check (deadline_at > started_at),
  constraint exam_sessions_submission_after_start
    check (submitted_at is null or submitted_at >= started_at)
);

create index if not exists attempts_user_id_idx on public.attempts (user_id);
create index if not exists attempts_exam_id_idx on public.attempts (exam_id);
create index if not exists attempts_attempted_at_idx on public.attempts (attempted_at desc);
create index if not exists exam_sessions_user_id_idx on public.exam_sessions (user_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists exams_set_updated_at on public.exams;
create trigger exams_set_updated_at
before update on public.exams
for each row
execute procedure public.set_updated_at();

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

alter table public.app_users enable row level security;
alter table public.exams enable row level security;
alter table public.attempts enable row level security;
alter table public.attempt_grades enable row level security;
alter table public.exam_sessions enable row level security;

revoke all on public.app_users from anon, authenticated;
revoke all on public.exams from anon, authenticated;
revoke all on public.attempts from anon, authenticated;
revoke all on public.attempt_grades from anon, authenticated;
revoke all on public.exam_sessions from anon, authenticated;

grant all on table
  public.app_users,
  public.exams,
  public.attempts,
  public.attempt_grades,
  public.exam_sessions
to postgres, service_role;

grant usage on schema public to postgres, service_role;

insert into public.app_users (id, username, display_name, password_hash, role) values
  ('user-admin', 'admin', 'Admin', '$2b$10$9I/1ifyHfKkVHjpxguGd.OhSkTmCiTg4K5nan/RqC.QlHSEQ9w8p2', 'admin'),
  ('user-teacher', 'Kiet Nguyen', 'Kiet Nguyen', '$2b$10$9I/1ifyHfKkVHjpxguGd.OhSkTmCiTg4K5nan/RqC.QlHSEQ9w8p2', 'teacher'),
  ('user-student', 'Ngọc Trúc', 'Ngoc Truc', '$2b$10$t9vOp189mYK58U7agrXEdOTS/jAic1gM0AgSJS4kU.RcynmmGCT5a', 'student')
on conflict (id) do nothing;
