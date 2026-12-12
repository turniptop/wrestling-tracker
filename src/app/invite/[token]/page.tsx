import { AcceptForm } from "@/components/Forms";
import { readToken } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await readToken(token);
  if (!t) return (<div className="panel"><h1>Link expired</h1><p>This link has already been used or has expired. Ask for a new one.</p></div>);
  return (<div className="panel"><h1>{t.type === "reset" ? "Reset password" : `Welcome, ${t.name}`}</h1><p>{t.email}</p><AcceptForm token={token} /></div>);
}
