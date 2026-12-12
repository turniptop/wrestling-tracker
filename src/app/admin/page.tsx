import { redirect } from "next/navigation";
import { InviteForm, ResetButton, CleanupButton } from "@/components/Forms";
import { getViewer, isAdmin } from "@/lib/session";
import { listUsers, getSettings } from "@/lib/store";
import { setRoleAction, removeUserAction, settingsAction } from "../actions";
import type { Role } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Admin() {
  const v = await getViewer();
  if (!isAdmin(v)) redirect("/");
  const [users, settings] = await Promise.all([listUsers(), getSettings()]);
  return (
    <div className="admin">
      <div><a className="backlink" href="/">← Back to results</a><h1>Manage</h1></div>
      <section className="card">
        <h2>Who can see this</h2>
        <form action={settingsAction} className="stack">
          <label className="row"><input type="checkbox" name="publicAccess" defaultChecked={settings.publicAccess} style={{ width: 22, height: 22 }} /> <span><b>Public:</b> anyone with the link can view results and photos, no login</span></label>
          <div className="g">
            <div className="f"><label htmlFor="title">Page title</label><input id="title" name="title" defaultValue={settings.title} /></div>
            <div className="f"><label htmlFor="subtitle">Wrestler name</label><input id="subtitle" name="subtitle" defaultValue={settings.subtitle} /></div>
          </div>
          <button className="primary">Save</button>
        </form>
      </section>
      <section className="card">
        <h2>People</h2>
        {users.map((u) => (
          <div className="urow" key={u.id}>
            <div className="meta"><b>{u.name}{u.id === v!.id ? " (you)" : ""}</b><span>{u.email}</span></div>
            <div className="row">
              {u.id !== v!.id && (<>
                <form action={async (f: FormData) => { "use server"; await setRoleAction(u.id, String(f.get("role")) as Role); }} className="row">
                  <select name="role" defaultValue={u.role} className="ssel" style={{ minHeight: 36 }} aria-label={`Role for ${u.name}`}><option value="viewer">Viewer</option><option value="editor">Editor</option><option value="admin">Admin</option></select>
                  <button className="small">Set</button>
                </form>
                <ResetButton userId={u.id} />
                <form action={async () => { "use server"; await removeUserAction(u.id); }}><button className="small danger">Remove</button></form>
              </>)}
              {u.id === v!.id && <span style={{ color: "var(--mute)" }}>Admin</span>}
            </div>
          </div>
        ))}
      </section>
      <section className="card">
        <h2>Invite someone</h2>
        <InviteForm />
      </section>
      <section className="card"><h2>Storage</h2><p style={{ margin: "0 0 10px", color: "var(--mute)" }}>Deletes photos that are no longer attached to any bout (leftovers from deleted bouts or repeated imports).</p><CleanupButton /></section>
      <section className="card"><h2>Import from the old tracker</h2><p style={{ margin: "0 0 10px", color: "var(--mute)" }}>Import bouts and photos from a backup file. Safe to run again: bouts already stored are skipped.</p><a href="/import">Open import →</a></section>
    </div>
  );
}
