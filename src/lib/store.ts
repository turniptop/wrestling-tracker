import "server-only";
import postgres from "postgres";
import { createHash, randomBytes } from "node:crypto";
import { type Bout, type User, type Settings, type Token, DEFAULT_SETTINGS } from "./types";

// Everything lives in the `wrestling` schema of a Postgres database (Supabase), reached with a login
// that can only see that schema. Tables: bouts, users, tokens, settings, media (photos + site/{seal,logo}).
// DATABASE_URL should be the Supabase transaction pooler URL (port 6543); prepare:false is required there.
const g = globalThis as unknown as { __wrestlingSql?: postgres.Sql };
const sql = (g.__wrestlingSql ??= postgres(process.env.DATABASE_URL ?? "", {
  prepare: false, max: 3, idle_timeout: 20, connection: { search_path: "wrestling" },
}));

export const newId = (p = "") => p + randomBytes(9).toString("base64url");

// ---- bouts ----
export async function getBouts(): Promise<Bout[]> {
  const rows = await sql<{ data: Bout }[]>`select data from wrestling.bouts`;
  return rows.map((r) => r.data);
}
export async function saveBout(b: Bout) {
  await sql`insert into wrestling.bouts (id, data) values (${b.id}, ${sql.json(b)})
            on conflict (id) do update set data = excluded.data, updated_at = now()`;
}
export async function deleteBout(id: string) { await sql`delete from wrestling.bouts where id = ${id}`; }
export async function getBout(id: string) {
  const [r] = await sql<{ data: Bout }[]>`select data from wrestling.bouts where id = ${id}`;
  return r?.data ?? null;
}

// ---- settings ----
export async function getSettings(): Promise<Settings> {
  const [r] = await sql<{ data: Settings }[]>`select data from wrestling.settings where id = 1`;
  return { ...DEFAULT_SETTINGS, ...(r?.data ?? {}) };
}
export async function saveSettings(s: Settings) {
  await sql`insert into wrestling.settings (id, data) values (1, ${sql.json(s)})
            on conflict (id) do update set data = excluded.data`;
}

// ---- users ----
export async function listUsers(): Promise<User[]> {
  const rows = await sql<{ data: User }[]>`select data from wrestling.users`;
  return rows.map((r) => r.data).sort((a, b) => a.createdAt - b.createdAt);
}
export async function countUsers() {
  const [r] = await sql<{ n: number }[]>`select count(*)::int as n from wrestling.users`;
  return r.n;
}
export async function getUser(id: string) {
  const [r] = await sql<{ data: User }[]>`select data from wrestling.users where id = ${id}`;
  return r?.data ?? null;
}
export async function findUserByEmail(email: string) {
  const [r] = await sql<{ data: User }[]>`select data from wrestling.users where email = ${email.trim().toLowerCase()}`;
  return r?.data ?? null;
}
export async function saveUser(u: User) {
  await sql`insert into wrestling.users (id, email, data) values (${u.id}, ${u.email}, ${sql.json(u)})
            on conflict (id) do update set email = excluded.email, data = excluded.data`;
}
export async function deleteUser(id: string) { await sql`delete from wrestling.users where id = ${id}`; }

// ---- invite / reset tokens (only a hash is stored) ----
const th = (t: string) => createHash("sha256").update(t).digest("hex");
export async function createToken(t: Omit<Token, "expires">, days = 7) {
  const raw = randomBytes(24).toString("base64url");
  const tok: Token = { ...t, expires: Date.now() + days * 864e5 };
  await sql`delete from wrestling.tokens where expires_at < now()`;
  await sql`insert into wrestling.tokens (hash, data, expires_at) values (${th(raw)}, ${sql.json(tok)}, ${new Date(tok.expires)})`;
  return raw;
}
export async function readToken(raw: string): Promise<Token | null> {
  if (!/^[\w-]{20,}$/.test(raw)) return null;
  const [r] = await sql<{ data: Token }[]>`select data from wrestling.tokens where hash = ${th(raw)} and expires_at > now()`;
  return r?.data ?? null;
}
export async function burnToken(raw: string) { await sql`delete from wrestling.tokens where hash = ${th(raw)}`; }

// ---- media (bout photos and site images) ----
export async function putMedia(path: string, file: Blob, contentType: string) {
  const bytes = Buffer.from(await file.arrayBuffer());
  const etag = `"${createHash("sha256").update(bytes).digest("hex").slice(0, 32)}"`;
  await sql`insert into wrestling.media (path, content_type, bytes, etag) values (${path}, ${contentType}, ${bytes}, ${etag})
            on conflict (path) do update set content_type = excluded.content_type, bytes = excluded.bytes,
              etag = excluded.etag, uploaded_at = now()`;
}
export type MediaResult = { notModified: true; etag: string } | { notModified: false; etag: string; contentType: string; bytes: Buffer };
export async function getMedia(path: string, ifNoneMatch?: string): Promise<MediaResult | null> {
  if (ifNoneMatch) {
    const [m] = await sql<{ etag: string }[]>`select etag from wrestling.media where path = ${path}`;
    if (!m) return null;
    if (m.etag === ifNoneMatch) return { notModified: true, etag: m.etag };
  }
  const [r] = await sql<{ etag: string; content_type: string; bytes: Buffer }[]>`
    select etag, content_type, bytes from wrestling.media where path = ${path}`;
  return r ? { notModified: false, etag: r.etag, contentType: r.content_type, bytes: r.bytes } : null;
}
export async function deleteMedia(path: string) { await sql`delete from wrestling.media where path = ${path}`; }
export async function listMediaPaths(): Promise<string[]> {
  return (await sql<{ path: string }[]>`select path from wrestling.media`).map((r) => r.path);
}

// Delete photos that no bout refers to (ignores anything uploaded in the last hour, e.g. a photo in an open form).
export async function deleteOrphanMedia(): Promise<number> {
  const used = new Set<string>();
  for (const b of await getBouts()) for (const m of b.media ?? []) if ("id" in m) used.add(`media/${m.id}`);
  const rows = await sql<{ path: string }[]>`
    select path from wrestling.media where path like 'media/%' and uploaded_at < now() - interval '1 hour'`;
  const stale = rows.map((r) => r.path).filter((p) => !used.has(p));
  if (stale.length) await sql`delete from wrestling.media where path = any(${stale})`;
  return stale.length;
}
