import "server-only";
import { put, get, list, del } from "@vercel/blob";
import { createHash, randomBytes } from "node:crypto";
import { type Bout, type User, type Settings, type Token, DEFAULT_SETTINGS } from "./types";

// Everything lives in one PRIVATE Vercel Blob store:
//   bouts/<id>.json  users/<id>.json  tokens/<sha256>.json  settings.json  media/<id>  site/<name>
const A = { access: "private" as const };

async function readJson<T>(path: string): Promise<T | null> {
  // useCache:false reads straight from storage, so a just-written file is never missed or stale.
  const r = await get(path, { ...A, useCache: false });
  if (!r) return null; // genuinely not found
  if (r.statusCode !== 200) throw new Error(`Unexpected ${r.statusCode} reading ${path}`);
  return JSON.parse(await new Response(r.stream).text()) as T;
}
async function writeJson(path: string, data: unknown) {
  await put(path, JSON.stringify(data), { ...A, allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
}
async function listAll(prefix: string) {
  const out: { pathname: string }[] = [];
  let cursor: string | undefined;
  do {
    const r = await list({ prefix, cursor, limit: 1000 });
    out.push(...r.blobs); cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out;
}
export const newId = (p = "") => p + randomBytes(9).toString("base64url");

// ---- bouts ----
export async function getBouts(): Promise<Bout[]> {
  const items = await listAll("bouts/");
  const all = await Promise.all(items.map((b) => readJson<Bout>(b.pathname)));
  return all.filter((x): x is Bout => !!x);
}
export async function saveBout(b: Bout) { await writeJson(`bouts/${b.id}.json`, b); }
export async function deleteBout(id: string) { await del(`bouts/${id}.json`); }
export async function getBout(id: string) { return readJson<Bout>(`bouts/${id}.json`); }

// ---- settings ----
export async function getSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...((await readJson<Settings>("settings.json")) ?? {}) };
}
export async function saveSettings(s: Settings) { await writeJson("settings.json", s); }

// ---- users ----
export async function listUsers(): Promise<User[]> {
  const items = await listAll("users/");
  const all = await Promise.all(items.map((b) => readJson<User>(b.pathname)));
  return all.filter((x): x is User => !!x).sort((a, b) => a.createdAt - b.createdAt);
}
export async function getUser(id: string) { return readJson<User>(`users/${id}.json`); }
export async function findUserByEmail(email: string) {
  const e = email.trim().toLowerCase();
  return (await listUsers()).find((u) => u.email === e) ?? null;
}
export async function saveUser(u: User) { await writeJson(`users/${u.id}.json`, u); }
export async function deleteUser(id: string) { await del(`users/${id}.json`); }

// ---- invite / reset tokens (only a hash is stored) ----
const th = (t: string) => createHash("sha256").update(t).digest("hex");
export async function createToken(t: Omit<Token, "expires">, days = 7) {
  const raw = randomBytes(24).toString("base64url");
  await writeJson(`tokens/${th(raw)}.json`, { ...t, expires: Date.now() + days * 864e5 });
  return raw;
}
export async function readToken(raw: string): Promise<Token | null> {
  if (!/^[\w-]{20,}$/.test(raw)) return null;
  const t = await readJson<Token>(`tokens/${th(raw)}.json`);
  return t && t.expires > Date.now() ? t : null;
}
export async function burnToken(raw: string) { await del(`tokens/${th(raw)}.json`); }

// ---- media ----
export async function putMedia(path: string, file: Blob, contentType: string) {
  await put(path, file, { ...A, allowOverwrite: true, addRandomSuffix: false, contentType });
}
export async function getMedia(path: string, ifNoneMatch?: string) {
  return get(path, { ...A, ifNoneMatch });
}
export async function deleteMedia(path: string) { await del(path); }

// Delete photos that no bout refers to (ignores anything uploaded in the last hour, e.g. a photo in an open form).
export async function deleteOrphanMedia(): Promise<number> {
  const used = new Set<string>();
  for (const b of await getBouts()) for (const m of b.media ?? []) if ("id" in m) used.add(`media/${m.id}`);
  const stale: string[] = [];
  let cursor: string | undefined;
  do {
    const r = await list({ prefix: "media/", cursor, limit: 1000 });
    for (const x of r.blobs) if (!used.has(x.pathname) && Date.now() - new Date(x.uploadedAt).getTime() > 36e5) stale.push(x.pathname);
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  if (stale.length) await del(stale);
  return stale.length;
}
