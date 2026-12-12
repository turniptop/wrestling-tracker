import { redirect } from "next/navigation";
import { LoginForm } from "@/components/Forms";
import { getViewer, hasNoUsers } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Login({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  if (await getViewer()) redirect("/");
  if (await hasNoUsers()) redirect("/setup");
  const sp = await searchParams;
  return (<div className="panel"><h1>Panther Wrestling</h1><p>Sign in to see the match results.</p><LoginForm welcome={!!sp.welcome} /></div>);
}
