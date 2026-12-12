import { timingSafeEqual } from "node:crypto";
import { list } from "@vercel/blob";
import { getBouts, getSettings, listUsers } from "@/lib/store";

export const dynamic = "force-dynamic";

// Read-only health report for automated post-deploy checks.
// Needs `Authorization: Bearer <VERIFY_TOKEN>`; reports counts and problems only (no emails, hashes or bout text).
export async function GET(req: Request) {
  const want = process.env.VERIFY_TOKEN;
  if (!want) return new Response("Not found", { status: 404 });
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(want), b = Buffer.from(got);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return new Response("Unauthorized", { status: 401 });

  const [bouts, settings, users] = await Promise.all([getBouts(), getSettings(), listUsers()]);
  const have = new Set<string>();
  for (const prefix of ["media/", "site/"]) {
    let cursor: string | undefined;
    do { const r = await list({ prefix, cursor, limit: 1000 }); r.blobs.forEach((x) => have.add(x.pathname)); cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
  }
  const seasons: Record<string, { bouts: number; wins: number; losses: number; noResult: number }> = {};
  const missingMedia: { bout: string; media: string }[] = [];
  const used = new Set<string>();
  for (const x of bouts) {
    const s = (seasons[x.s] ??= { bouts: 0, wins: 0, losses: 0, noResult: 0 });
    s.bouts++; if (x.r === "W") s.wins++; else if (x.r === "L") s.losses++; else s.noResult++;
    for (const m of x.media ?? []) if ("id" in m) { used.add(`media/${m.id}`); if (!have.has(`media/${m.id}`)) missingMedia.push({ bout: x.id, media: m.id }); }
  }
  const orphanMedia = [...have].filter((p) => p.startsWith("media/") && !used.has(p)).length;
  return Response.json({
    ok: missingMedia.length === 0,
    commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null,
    publicAccess: settings.publicAccess,
    totals: { bouts: bouts.length, users: users.length, admins: users.filter((u) => u.role === "admin").length, mediaFiles: [...have].filter((p) => p.startsWith("media/")).length },
    seasons, missingMedia, orphanMedia,
    siteImages: { seal: have.has("site/seal"), logo: have.has("site/logo") },
  }, { headers: { "Cache-Control": "no-store" } });
}
