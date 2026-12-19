-- Restore Data API access for the server key after revoking anon/authenticated.
-- Cookie-auth APIs use SUPABASE_SERVICE_ROLE_KEY; the browser key stays blocked.

grant all on table
  public.app_users,
  public.exams,
  public.attempts,
  public.attempt_grades,
  public.attempt_question_grades
to postgres, service_role;

grant usage on schema public to postgres, service_role;
