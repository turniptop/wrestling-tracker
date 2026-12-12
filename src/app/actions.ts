"use server";
import bcrypt from "bcryptjs";
import { timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import { getViewer, isAdmin, hasNoUsers } from "@/lib/session";
import {
  createToken, readToken, burnToken, saveUser, getUser, deleteUser, listUsers,
  findUserByEmail, newId, getSettings, saveSettings, deleteOrphanMedia,
} from "@/lib/store";
import type { Role } from "@/lib/types";

export type FormState = { error?: string; link?: string; ok?: string } | undefined;
const origin = () => process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
const strongEnough = (p: string) => p.length >= 8;
const email = (v: FormDataEntryValue | null) => String(v ?? "").trim().toLowerCase();
const ROLES: Role[] = ["admin", "editor", "viewer"];

export async function loginAction(_: FormState, f: FormData): Promise<FormState> {
  try {
    await signIn("credentials", { email: email(f.get("email")), password: String(f.get("password") ?? ""), redirectTo: "/" });
  } catch (e) {
    if (e instanceof AuthError) return { error: "Wrong email or password." };
    throw e; // redirect
  }
}
export async function logoutAction() { await signOut({ redirectTo: "/login" }); }

// First-ever admin: only works while there are no users, and needs the SETUP_KEY env var.
export async function setupAction(_: FormState, f: FormData): Promise<FormState> {
  if (!(await hasNoUsers())) return { error: "Setup is already done." };
  if (!process.env.SETUP_KEY || String(f.get("key")) !== process.env.SETUP_KEY) return { error: "Wrong setup key." };
  const pw = String(f.get("password") ?? ""), e = email(f.get("email")), name = String(f.get("name") ?? "").trim();
  if (!e.includes("@") || !name) return { error: "Enter your name and email." };
  if (!strongEnough(pw)) return { error: "Password needs at least 8 characters." };
  await saveUser({ id: newId("u"), email: e, name, role: "admin", hash: await bcrypt.hash(pw, 10), createdAt: Date.now() });
  redirect("/login");
}

// Invite or reset link: person picks a password.
export async function acceptAction(token: string, _: FormState, f: FormData): Promise<FormState> {
  const t = await readToken(token);
  if (!t) return { error: "This link has expired. Ask for a new one." };
  const pw = String(f.get("password") ?? "");
  if (!strongEnough(pw)) return { error: "Password needs at least 8 characters." };
  if (pw !== String(f.get("again") ?? "")) return { error: "Passwords don't match." };
  const hash = await bcrypt.hash(pw, 10);
  if (t.type === "reset" && t.userId) {
    const u = await getUser(t.userId);
    if (!u) return { error: "That account no longer exists." };
    await saveUser({ ...u, hash });
  } else {
    if (await findUserByEmail(t.email)) return { error: "That email already has an account." };
    await saveUser({ id: newId("u"), email: t.email, name: t.name, role: t.role, hash, createdAt: Date.now() });
  }
  await burnToken(token);
  redirect("/login?welcome=1");
}

async function adminOnly() { const v = await getViewer(); if (!isAdmin(v)) throw new Error("Not allowed"); return v!; }

export async function inviteAction(_: FormState, f: FormData): Promise<FormState> {
  await adminOnly();
  const e = email(f.get("email")), name = String(f.get("name") ?? "").trim(), role = String(f.get("role")) as Role;
  if (!e.includes("@") || !name || !ROLES.includes(role)) return { error: "Enter a name, an email and a role." };
  if (await findUserByEmail(e)) return { error: "That email already has an account." };
  const raw = await createToken({ type: "invite", email: e, name, role });
  return { link: `${origin()}/invite/${raw}`, ok: `Invite for ${name}. Copy the link and send it to them. It works once and expires in 7 days.` };
}
export async function resetLinkAction(userId: string): Promise<FormState> {
  await adminOnly();
  const u = await getUser(userId);
  if (!u) return { error: "No such user." };
  const raw = await createToken({ type: "reset", email: u.email, name: u.name, role: u.role, userId: u.id }, 3);
  return { link: `${origin()}/invite/${raw}`, ok: `Password reset link for ${u.name} (valid 3 days).` };
}
export async function setRoleAction(userId: string, role: Role) {
  const me = await adminOnly();
  if (!ROLES.includes(role)) return;
  const users = await listUsers();
  const u = users.find((x) => x.id === userId);
  if (!u) return;
  if (u.role === "admin" && role !== "admin" && users.filter((x) => x.role === "admin").length < 2) return; // keep one admin
  if (u.id === me.id && role !== "admin") return;
  await saveUser({ ...u, role });
  revalidatePath("/admin");
}
export async function removeUserAction(userId: string) {
  const me = await adminOnly();
  if (userId === me.id) return;
  await deleteUser(userId);
  revalidatePath("/admin");
}
export async function settingsAction(f: FormData) {
  await adminOnly();
  const s = await getSettings();
  await saveSettings({
    ...s,
    publicAccess: f.get("publicAccess") === "on",
    title: String(f.get("title") ?? s.title).trim().slice(0, 80) || s.title,
    subtitle: String(f.get("subtitle") ?? s.subtitle).trim().slice(0, 80),
  });
  revalidatePath("/"); revalidatePath("/admin");
}

// Admin lockout recovery: the SETUP_KEY env var holder can set a new password for an existing admin.
export async function recoverAction(_: FormState, f: FormData): Promise<FormState> {
  const key = process.env.SETUP_KEY ?? "", given = String(f.get("key") ?? "");
  const a = Buffer.from(key), b = Buffer.from(given);
  if (!key || a.length !== b.length || !timingSafeEqual(a, b)) return { error: "Wrong setup key." };
  const pw = String(f.get("password") ?? "");
  if (!strongEnough(pw)) return { error: "Password needs at least 8 characters." };
  const u = await findUserByEmail(email(f.get("email")));
  if (!u || u.role !== "admin") return { error: "No admin account with that email." };
  await saveUser({ ...u, hash: await bcrypt.hash(pw, 10) });
  redirect("/login?welcome=1");
}

export async function cleanupAction(_: FormState): Promise<FormState> {
  await adminOnly();
  const n = await deleteOrphanMedia();
  return { ok: n ? `Removed ${n} unused photo${n > 1 ? "s" : ""}.` : "Nothing to remove." };
}
