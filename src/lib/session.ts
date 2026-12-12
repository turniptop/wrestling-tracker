import "server-only";
import { cache } from "react";
import { auth } from "@/auth";
import { getUser, getSettings, listUsers } from "./store";
import type { Role } from "./types";

export type Viewer = { id: string; name: string; email: string; role: Role } | null;

// Always re-read the user so role changes and removals take effect immediately.
export const getViewer = cache(async (): Promise<Viewer> => {
  const s = await auth();
  const id = (s?.user as { id?: string } | undefined)?.id;
  if (!id) return null;
  const u = await getUser(id);
  return u ? { id: u.id, name: u.name, email: u.email, role: u.role } : null;
});
export const canView = async (v: Viewer) => !!v || (await getSettings()).publicAccess;
export const canEdit = (v: Viewer) => v?.role === "admin" || v?.role === "editor";
export const isAdmin = (v: Viewer) => v?.role === "admin";
export const hasNoUsers = async () => (await listUsers()).length === 0;
