# Wrestling tracker

Match results for one wrestler, shared by invite. Next.js + Auth.js, data and photos in Postgres (the `wrestling` schema of the Civilization Supabase project).

- Roles: **admin** (edit + manage people), **editor** (add/change bouts), **viewer** (look only). Admins can also switch the site to **public** (no login).
- First run: open `/setup` and create the first admin using the `SETUP_KEY` env var.
- Admins invite people at `/admin`: it makes a one-time link; the person opens it and picks a password.
- Env vars: `AUTH_SECRET`, `SETUP_KEY`, `DATABASE_URL`, optional `NEXT_PUBLIC_SITE_URL` (used in invite links), optional `VERIFY_TOKEN` (for `/api/verify`).
- `DATABASE_URL` is the Supabase **transaction pooler** URL (port 6543) for the `wrestling_app` login: `postgresql://wrestling_app.<project-ref>:<password>@aws-2-us-east-1.pooler.supabase.com:6543/postgres` (the Civilization project is on the `aws-2` pooler cluster; the wrong cluster answers "tenant/user not found"). That login can only reach the `wrestling` schema.
- Tables in schema `wrestling`: `bouts`, `users`, `tokens`, `settings`, `media` (photos and `site/{seal,logo}` stored as bytes).
- `/import` loads a backup file from the old single-page tracker (bouts + photos).

## Moving to its own Supabase project later

Everything, photos included, is in the one schema, so:

1. `pg_dump --schema=wrestling --data-only "<old direct db url>" > wrestling.sql`
2. In the new project run `db/schema.sql` (schema, tables, `wrestling_app` login, grants), set that login's password, then `psql "<new db url>" -f wrestling.sql`.
3. Point `DATABASE_URL` in Vercel at the new project and redeploy. In the old project, `drop schema wrestling cascade; drop role wrestling_app;`.
