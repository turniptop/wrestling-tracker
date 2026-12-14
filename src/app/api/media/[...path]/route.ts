import { getViewer, canView } from "@/lib/session";
import { getMedia } from "@/lib/store";

// Serves stored files (bout photos and site images) only to people allowed to view the site.
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (!(await canView(await getViewer()))) return new Response("Sign in required", { status: 401 });
  const { path } = await params;
  const p = path.join("/");
  if (!/^(media|site)\/[\w.-]+$/.test(p)) return new Response("Not found", { status: 404 });
  const r = await getMedia(p, req.headers.get("if-none-match") ?? undefined);
  if (!r) return new Response("Not found", { status: 404 });
  // Bout photos get a new random id on every upload, so a media/ URL never changes: let the browser keep it.
  // Site images (seal/logo) can be replaced, so they're revalidated each time.
  const cache = p.startsWith("media/") ? "private, max-age=31536000, immutable" : "private, no-cache";
  const h = { "Cache-Control": cache, "X-Content-Type-Options": "nosniff", ETag: r.etag };
  if (r.notModified) return new Response(null, { status: 304, headers: h });
  return new Response(new Uint8Array(r.bytes), { headers: { ...h, "Content-Type": r.contentType } });
}
