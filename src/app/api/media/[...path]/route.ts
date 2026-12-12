import { getViewer, canView } from "@/lib/session";
import { getMedia } from "@/lib/store";

// Serves private blobs (bout photos and site images) only to people allowed to view the site.
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (!(await canView(await getViewer()))) return new Response("Sign in required", { status: 401 });
  const { path } = await params;
  const p = path.join("/");
  if (!/^(media|site)\/[\w.-]+$/.test(p)) return new Response("Not found", { status: 404 });
  const r = await getMedia(p, req.headers.get("if-none-match") ?? undefined);
  if (!r) return new Response("Not found", { status: 404 });
  const h = { "Cache-Control": "private, no-cache", "X-Content-Type-Options": "nosniff", ETag: r.blob.etag };
  if (r.statusCode === 304) return new Response(null, { status: 304, headers: h });
  return new Response(r.stream, { headers: { ...h, "Content-Type": r.blob.contentType } });
}
