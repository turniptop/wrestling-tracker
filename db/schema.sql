-- Wrestling tracker database: a self-contained `wrestling` schema plus a `wrestling_app` login limited to it.
-- Applied to the Civilization Supabase project. To move it, run this in the new project, then load a
-- `pg_dump --schema=wrestling --data-only` of the old one. Set the password afterwards:
--   alter role wrestling_app password '<new random password>';
create schema wrestling;

create table wrestling.bouts (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create table wrestling.users (
  id text primary key,
  email text not null unique,
  data jsonb not null
);
create table wrestling.tokens (
  hash text primary key,
  data jsonb not null,
  expires_at timestamptz not null
);
create table wrestling.settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null
);
-- Photos and site images (seal/logo) live here too, so one pg_dump of this schema moves everything.
create table wrestling.media (
  path text primary key,
  content_type text not null,
  bytes bytea not null,
  etag text not null,
  uploaded_at timestamptz not null default now()
);

-- Its own login, limited to this schema. It can't see Civ's tables, and Civ's keys aren't needed.
create role wrestling_app login noinherit;
grant usage on schema wrestling to wrestling_app;
grant select, insert, update, delete on all tables in schema wrestling to wrestling_app;
alter role wrestling_app set search_path = wrestling;

-- Keep the schema closed to the public API roles.
revoke all on schema wrestling from public, anon, authenticated;
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'wrestling' loop
    execute format('alter table wrestling.%I enable row level security', t);
    execute format('create policy app_all on wrestling.%I for all to wrestling_app using (true) with check (true)', t);
  end loop;
end $$;
