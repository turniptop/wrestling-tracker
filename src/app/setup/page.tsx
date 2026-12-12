import { redirect } from "next/navigation";
import { SetupForm } from "@/components/Forms";
import { hasNoUsers } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Setup() {
  if (!(await hasNoUsers())) redirect("/login");
  return (<div className="panel"><h1>First-time setup</h1><p>Create the first admin account. You&rsquo;ll need the SETUP_KEY value from the project&rsquo;s environment variables.</p><SetupForm /></div>);
}
