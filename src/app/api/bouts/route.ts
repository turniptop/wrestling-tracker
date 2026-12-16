import { getViewer, canEdit, canView, isAdmin } from "@/lib/session";
import { saveBout, newId, getBouts } from "@/lib/store";
import { cleanBout } from "@/lib/validate";

export async function POST(req: Request) {
  if (!canEdit(await getViewer())) return Response.json({ error: "Not allowed" }, { status: 403 });
  const body = await req.json();
  // Admin-only ?import=1 keeps the original id and ordering of a bout from the old tracker.
  const imp = isAdmin(await getViewer()) && new URL(req.url).searchParams.get("import") === "1" && /^[\w-]{1,40}$/.test(String(body?.id ?? ""));
  const b = cleanBout(body, imp ? String(body.id) : newId("b"));
  if (!b) return Response.json({ error: "Invalid bout" }, { status: 400 });
  b.t = imp && Number.isFinite(body.t) ? body.t : Date.now();
  if (imp && Number.isFinite(body.o)) b.o = body.o;
  await saveBout(b);
  return Response.json(b);
}

// Anyone who can see the tracker: the current bouts, so open pages can pick up matches added elsewhere.
// `ids` is what the importer uses to skip bouts already stored.
export async function GET() {
  if (!(await canView(await getViewer()))) return Response.json({ error: "Not allowed" }, { status: 403 });
  const bouts = await getBouts();
  return Response.json({ bouts, ids: bouts.map((b) => b.id) }, { headers: { "Cache-Control": "no-store" } });
}
