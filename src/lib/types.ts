export type Role = "admin" | "editor" | "viewer";
export type Media =
  | { k: "image" | "video"; id: string }
  | { k: "link"; url: string; name?: string };
export type Bout = {
  id: string; t?: number; o?: number;
  s: string; date: string; wt: number | ""; pts: number | "";
  r: "W" | "L" | "N"; how: string; ev: string; opp: string; sch: string; sc: string;
  media?: Media[];
  // true = individual event, left out of team points. Missing/false = team bout (the default).
  ind?: boolean;
};
export type User = { id: string; email: string; name: string; role: Role; hash: string; createdAt: number };
export type Settings = { publicAccess: boolean; title: string; subtitle: string };
export type Token = { type: "invite" | "reset"; email: string; name: string; role: Role; userId?: string; expires: number };
export const DEFAULT_SETTINGS: Settings = {
  publicAccess: false, title: "Perryville Panther Wrestling", subtitle: "Isaac Peddicord",
};
