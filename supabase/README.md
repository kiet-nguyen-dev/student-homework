# Supabase schema

This repo is linked to remote project `wjcxkcsxmtomypnqoyey`.

```bash
npx supabase db push --remote --yes
```

`.env.local` must include `NEXT_PUBLIC_SUPABASE_URL`, a public anon/publishable key, and `SUPABASE_SERVICE_ROLE_KEY` (server only). Cookie auth cannot use `auth.uid()`, so APIs use the service role; the browser key cannot read tables.

Seed passwords stay the same (admin/teacher `kiet-nguyen-dev`, student `ict-class`).