import { getViewer, canEdit, isAdmin } from "@/lib/session";
import { putMedia, newId } from "@/lib/store";

const OK = /^image\/(jpeg|png|webp|gif|heic|heif)$/;
// Upload one photo (editors). Admins may also set site images with ?site=seal|logo (used by import).
export async function POST(req: Request) {
  const v = await getViewer();
  if (!canEdit(v)) return Response.json({ error: "Not allowed" }, { status: 403 });
  const form = await req.formData();
  const f = form.get("file");
  if (!(f instanceof File) || !OK.test(f.type)) return Response.json({ error: "Photos only (JPEG, PNG, WebP)" }, { status: 400 });
  if (f.size > 4_000_000) return Response.json({ error: "File too large" }, { status: 413 });
  const site = new URL(req.url).searchParams.get("site");
  if (site) {
    if (!isAdmin(v) || !/^(seal|logo)$/.test(site)) return Response.json({ error: "Not allowed" }, { status: 403 });
    await putMedia(`site/${site}`, f, f.type);
    return Response.json({ ok: true });
  }
  const id = newId();
  await putMedia(`media/${id}`, f, f.type);
  return Response.json({ id, k: "image" });
}
