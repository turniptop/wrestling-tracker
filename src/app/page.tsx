import { redirect } from "next/navigation";
import Tracker from "@/components/Tracker";
import { getViewer, canView, canEdit, isAdmin, hasNoUsers } from "@/lib/session";
import { getBouts, getSettings } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Home() {
  const v = await getViewer();
  const [settings, noUsers] = await Promise.all([getSettings(), v ? false : hasNoUsers()]);
  if (noUsers) redirect("/setup");
  if (!v && !settings.publicAccess) redirect("/login");
  const bouts = await getBouts();
  return <Tracker bouts={bouts} settings={settings} editor={canEdit(v)} admin={isAdmin(v)} userName={v?.name ?? null} />;
}
