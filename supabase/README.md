# Supabase schema

This repository is linked to remote project `wjcxkcsxmtomypnqoyey`.
Verify that this is the intended environment in the Supabase dashboard before
running migrations.

```bash
npx supabase db push --remote --yes
```

## Environment variables

Configure these in local `.env.local` and in the matching Vercel environment:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or the legacy anon key)
- `SUPABASE_SERVICE_ROLE_KEY` — server-side only; never expose it through a
  `NEXT_PUBLIC_*` variable or import it into client-side code.
- `AUTH_SECRET` — a cryptographically random value of at least 32 characters.
  Generate one with `openssl rand -base64 32`. Use a different value for
  development and production.

Authentication uses database-backed `app_users` records. The application does
not fall back to users or password hashes embedded in application code when
Supabase is unavailable. Configure Supabase before signing in.

## Required credential rotation

The prototype admin, teacher, and student passcodes were previously documented
in this repository and must be treated as exposed. This README change does not
change passwords already stored in Supabase. Before using the app with real
students, rotate the password hash for every existing account.

Generate a bcrypt hash locally for each new unique password:

```bash
node -e "const bcrypt=require('bcryptjs'); console.log(bcrypt.hashSync(process.argv[1], 12))" "REPLACE_WITH_A_NEW_PASSWORD"
```

Then update the corresponding row in the Supabase SQL Editor, substituting the
generated hash (never the plaintext password):

```sql
update public.app_users
set password_hash = 'REPLACE_WITH_BCRYPT_HASH'
where role = 'admin';

update public.app_users
set password_hash = 'REPLACE_WITH_BCRYPT_HASH'
where role = 'teacher';

update public.app_users
set password_hash = 'REPLACE_WITH_BCRYPT_HASH'
where role = 'student';
```

Use a different password and matching hash for each account. The current login
flow selects one account per role, so these are shared role accounts; create
individual user accounts before using the app with multiple real students.

The initial migration no longer creates accounts with known prototype
passwords. On a fresh database, provision the required `app_users` rows with
new unique IDs, usernames, display names, and bcrypt hashes before signing in.


## Exam integrity migration

Apply the exam-session and atomic-grading migration before deploying the
server-enforced timed exam flow:

```bash
npx supabase db push --remote --yes
```

The migration creates `exam_sessions`, a database-backed start/deadline record
per student and exam, and a database function that saves question grades and
aggregate grades atomically. Timed exams return HTTP 503 until this migration
has been applied. In production, attempt/grade and assignment persistence no
longer falls back to local JSON files when Supabase is unavailable.
