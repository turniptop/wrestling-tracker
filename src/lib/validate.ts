import type { Bout, Media } from "./types";
const str = (v: unknown, n = 200) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const num = (v: unknown) => (v === "" || v == null || isNaN(Number(v)) ? "" : Number(v));
export function cleanBout(x: unknown, id: string): Bout | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const r = o.r === "L" ? "L" : o.r === "N" ? "N" : "W";
  const media: Media[] = [];
  for (const m of Array.isArray(o.media) ? o.media : []) {
    if (m?.k === "link" && /^https:\/\/\S+$/i.test(str(m.url, 500))) media.push({ k: "link", url: str(m.url, 500), name: str(m.name, 80) });
    else if ((m?.k === "image" || m?.k === "video") && /^[\w-]{6,64}$/.test(str(m.id))) media.push({ k: m.k, id: str(m.id) });
  }
  const date = /^\d{4}-\d{2}-\d{2}$/.test(str(o.date)) ? str(o.date) : "";
  const s = str(o.s, 12);
  if (!date && !s) return null;
  return { id, s, date, wt: num(o.wt), pts: num(o.pts), r, how: str(o.how, 40), ev: str(o.ev), opp: str(o.opp), sch: str(o.sch), sc: str(o.sc, 40), media, ...(o.ind === true ? { ind: true } : {}) };
}
