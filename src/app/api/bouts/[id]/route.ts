import { getViewer, canEdit } from "@/lib/session";
import { saveBout, deleteBout, getBout, deleteMedia } from "@/lib/store";
import { cleanBout } from "@/lib/validate";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!canEdit(await getViewer())) return Response.json({ error: "Not allowed" }, { status: 403 });
  const { id } = await params;
  const old = await getBout(id);
  if (!old) return Response.json({ error: "Not found" }, { status: 404 });
  const b = cleanBout(await req.json(), id);
  if (!b) return Response.json({ error: "Invalid bout" }, { status: 400 });
  b.t = old.t; b.o = old.o;
  await saveBout(b);
  const keep = new Set((b.media ?? []).map((m) => ("id" in m ? m.id : "")));
  for (const m of old.media ?? []) if ("id" in m && !keep.has(m.id)) await deleteMedia(`media/${m.id}`).catch(() => {});
  return Response.json(b);
}
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!canEdit(await getViewer())) return Response.json({ error: "Not allowed" }, { status: 403 });
  const { id } = await params;
  const old = await getBout(id);
  await deleteBout(id);
  for (const m of old?.media ?? []) if ("id" in m) await deleteMedia(`media/${m.id}`).catch(() => {});
  return Response.json({ ok: true });
}
