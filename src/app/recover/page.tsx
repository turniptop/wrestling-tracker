import { RecoverForm } from "@/components/Forms";

export default function Recover() {
  return (<div className="panel"><h1>Admin password recovery</h1><p>For admins only. You need the SETUP_KEY value from the project&rsquo;s environment variables. Other people should ask an admin for a reset link.</p><RecoverForm /></div>);
}
