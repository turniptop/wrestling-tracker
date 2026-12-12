import { redirect } from "next/navigation";
import { getViewer, isAdmin } from "@/lib/session";
import ImportTool from "@/components/ImportTool";

export const dynamic = "force-dynamic";

export default async function ImportPage() {
  if (!isAdmin(await getViewer())) redirect("/");
  return (<div className="admin"><div><a className="backlink" href="/admin">← Back</a><h1>Import</h1></div><section className="card"><ImportTool /></section></div>);
}
