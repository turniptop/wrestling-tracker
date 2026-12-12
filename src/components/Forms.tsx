"use client";
import { useActionState, useState } from "react";
import { loginAction, setupAction, recoverAction, acceptAction, inviteAction, resetLinkAction, cleanupAction, type FormState } from "@/app/actions";

const Err = ({ s }: { s: FormState }) => (s?.error ? <p className="err" role="alert">{s.error}</p> : null);

export function LoginForm({ welcome }: { welcome: boolean }) {
  const [s, act, pending] = useActionState(loginAction, undefined);
  return (
    <form action={act} className="card stack">
      {welcome && <p className="good" style={{ margin: 0 }}>Password saved. Sign in below.</p>}
      <div className="f"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required /></div>
      <div className="f"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
      <Err s={s} />
      <button className="primary" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
      <a href="/recover" style={{ fontSize: 14 }}>Forgot password?</a>
    </form>
  );
}
export function SetupForm() {
  const [s, act, pending] = useActionState(setupAction, undefined);
  return (
    <form action={act} className="card stack">
      <div className="f"><label htmlFor="key">Setup key</label><input id="key" name="key" type="password" required /></div>
      <div className="f"><label htmlFor="name">Your name</label><input id="name" name="name" required /></div>
      <div className="f"><label htmlFor="email">Email</label><input id="email" name="email" type="email" required /></div>
      <div className="f"><label htmlFor="password">Password (8+ characters)</label><input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} /></div>
      <Err s={s} />
      <button className="primary" disabled={pending}>Create admin account</button>
    </form>
  );
}
export function AcceptForm({ token }: { token: string }) {
  const [s, act, pending] = useActionState(acceptAction.bind(null, token), undefined);
  return (
    <form action={act} className="card stack">
      <div className="f"><label htmlFor="password">Choose a password (8+ characters)</label><input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} /></div>
      <div className="f"><label htmlFor="again">Type it again</label><input id="again" name="again" type="password" autoComplete="new-password" required minLength={8} /></div>
      <Err s={s} />
      <button className="primary" disabled={pending}>Save password</button>
    </form>
  );
}
function LinkBox({ s }: { s: FormState }) {
  const [copied, setCopied] = useState(false);
  if (!s?.link) return null;
  return (
    <div className="stack" style={{ marginTop: 10 }}>
      <p className="good" style={{ margin: 0 }}>{s.ok}</p>
      <div className="linkbox">{s.link}</div>
      <button type="button" className="small" onClick={() => { navigator.clipboard.writeText(s.link!); setCopied(true); }}>{copied ? "Copied" : "Copy link"}</button>
    </div>
  );
}
export function InviteForm() {
  const [s, act, pending] = useActionState(inviteAction, undefined);
  return (
    <form action={act} className="stack">
      <div className="g">
        <div className="f"><label htmlFor="iname">Name</label><input id="iname" name="name" required /></div>
        <div className="f"><label htmlFor="iemail">Email</label><input id="iemail" name="email" type="email" required /></div>
        <div className="f full"><label htmlFor="irole">Role</label><select id="irole" name="role" defaultValue="viewer"><option value="viewer">Viewer (can look)</option><option value="editor">Editor (can add and change bouts)</option><option value="admin">Admin (editor + manage people)</option></select></div>
      </div>
      <Err s={s} />
      <button className="primary" disabled={pending}>Create invite link</button>
      <LinkBox s={s} />
    </form>
  );
}
export function ResetButton({ userId }: { userId: string }) {
  const [s, act, pending] = useActionState(() => resetLinkAction(userId), undefined);
  return (<form action={act} style={{ display: "contents" }}><button className="small" disabled={pending}>Reset password link</button>{s?.link && <div style={{ flexBasis: "100%" }}><LinkBox s={s} /></div>}</form>);
}
export function RecoverForm() {
  const [s, act, pending] = useActionState(recoverAction, undefined);
  return (
    <form action={act} className="card stack">
      <div className="f"><label htmlFor="key">Setup key</label><input id="key" name="key" type="password" required /></div>
      <div className="f"><label htmlFor="email">Admin email</label><input id="email" name="email" type="email" required /></div>
      <div className="f"><label htmlFor="password">New password (8+ characters)</label><input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} /></div>
      <Err s={s} />
      <button className="primary" disabled={pending}>Set new password</button>
    </form>
  );
}
export function CleanupButton() {
  const [s, act, pending] = useActionState(cleanupAction, undefined);
  return (<form action={act} className="row"><button className="small" disabled={pending}>{pending ? "Cleaning…" : "Clean up unused photos"}</button>{s?.ok && <span className="good">{s.ok}</span>}</form>);
}
