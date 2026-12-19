-- Student Homework schema
-- Run in the Supabase SQL Editor. Re-runnable: replaces the previous prototype tables.
--
-- Access model: this app uses Next.js cookie sessions (not Supabase Auth).
-- RLS is on with no anon policies, so the browser key cannot read passwords
-- or student answers. Server APIs must use SUPABASE_SERVICE_ROLE_KEY.

create extension if not exists "pgcrypto";

drop table if exists public.attempt_question_grades cascade;
drop table if exists public.attempt_grades cascade;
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
  json_file text not null,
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
  exam_snapshot jsonb not null,
  unique (exam_id, user_id)
);

create table public.attempt_grades (
  attempt_id uuid primary key references public.attempts (id) on delete cascade,
  auto_score numeric(8, 2) not null default 0 check (auto_score >= 0),
  auto_max numeric(8, 2) not null default 0 check (auto_max >= 0),
  teacher_score numeric(8, 2) check (teacher_score is null or teacher_score >= 0),
  teacher_max numeric(8, 2) not null default 0 check (teacher_max >= 0),
  adjustment numeric(8, 2) not null default 0,
  feedback text,
  graded_by text references public.app_users (id) on delete set null,
  graded_at timestamptz,
  check (auto_score <= auto_max + 0.001),
  check (teacher_score is null or teacher_score <= teacher_max + 0.001)
);

create table public.attempt_question_grades (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts (id) on delete cascade,
  question_id text not null,
  question_type text not null check (question_type in ('short_text', 'essay')),
  teacher_score numeric(8, 2),
  teacher_feedback text,
  max_points numeric(8, 2) not null check (max_points >= 0),
  unique (attempt_id, question_id),
  check (
    teacher_score is null
    or (teacher_score >= 0 and teacher_score <= max_points + 0.001)
  )
);

create index if not exists attempts_user_id_idx on public.attempts (user_id);
create index if not exists attempts_exam_id_idx on public.attempts (exam_id);
create index if not exists attempts_attempted_at_idx on public.attempts (attempted_at desc);
create index if not exists attempt_question_grades_attempt_id_idx
  on public.attempt_question_grades (attempt_id);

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

alter table public.app_users enable row level security;
alter table public.exams enable row level security;
alter table public.attempts enable row level security;
alter table public.attempt_grades enable row level security;
alter table public.attempt_question_grades enable row level security;

revoke all on public.app_users from anon, authenticated;
revoke all on public.exams from anon, authenticated;
revoke all on public.attempts from anon, authenticated;
revoke all on public.attempt_grades from anon, authenticated;
revoke all on public.attempt_question_grades from anon, authenticated;

grant all on table
  public.app_users,
  public.exams,
  public.attempts,
  public.attempt_grades,
  public.attempt_question_grades
to postgres, service_role;

grant usage on schema public to postgres, service_role;

insert into public.app_users (id, username, display_name, password_hash, role) values
  ('user-admin', 'admin', 'Admin', '$2b$10$9I/1ifyHfKkVHjpxguGd.OhSkTmCiTg4K5nan/RqC.QlHSEQ9w8p2', 'admin'),
  ('user-teacher', 'Kiet Nguyen', 'Kiet Nguyen', '$2b$10$9I/1ifyHfKkVHjpxguGd.OhSkTmCiTg4K5nan/RqC.QlHSEQ9w8p2', 'teacher'),
  ('user-student', 'Ngọc Trúc', 'Ngoc Truc', '$2b$10$t9vOp189mYK58U7agrXEdOTS/jAic1gM0AgSJS4kU.RcynmmGCT5a', 'student')
on conflict (id) do nothing;

-- Seed exam rows from the app on first load (assignments/*.json → exams.exam_json).
