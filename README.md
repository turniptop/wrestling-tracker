# Wrestling tracker

Match results for one wrestler, shared by invite. Next.js + Auth.js, data and photos in a private Vercel Blob store.

- Roles: **admin** (edit + manage people), **editor** (add/change bouts), **viewer** (look only). Admins can also switch the site to **public** (no login).
- First run: open `/setup` and create the first admin using the `SETUP_KEY` env var.
- Admins invite people at `/admin`: it makes a one-time link; the person opens it and picks a password.
- Env vars: `AUTH_SECRET`, `SETUP_KEY`, `BLOB_READ_WRITE_TOKEN` (set by the Blob store), optional `NEXT_PUBLIC_SITE_URL` (used in invite links).
- Data layout in Blob: `bouts/<id>.json`, `users/<id>.json`, `tokens/<hash>.json`, `settings.json`, `media/<id>`, `site/{seal,logo}`.
- `/import` loads a backup file from the old single-page tracker (bouts + photos).
