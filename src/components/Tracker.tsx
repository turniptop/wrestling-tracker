"use client";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import type { Bout, Media, Settings } from "@/lib/types";
import { logoutAction } from "@/app/actions";
import { teamPoints } from "@/lib/points";

const ABBR: Record<string, string> = { "Fall (pin)": "Pin", "Tech fall": "TF", "Major decision": "MD", Decision: "Dec", Forfeit: "FF", "Injury default": "Inj", Disqualification: "DQ" };
const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const seasonOf = (d: string) => { if (!d) return ""; const y = +d.slice(0, 4), m = +d.slice(5, 7); const a = m >= 7 ? y : y - 1; return a + "-" + String(a + 1).slice(2); };
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const nice = (s: string) => s.replace("-", "–");
const ord = (b: Bout) => b.o || b.t || 0;
const sortBouts = (l: Bout[]) => l.slice().sort((a, b) => (b.date || "").localeCompare(a.date || "") || ord(b) - ord(a));
const mediaLabel = (m: Media[]) => { const p = m.filter((x) => x.k === "image").length, v = m.length - p; return [p ? p + (p > 1 ? " photos" : " photo") : "", v ? v + (v > 1 ? " videos" : " video") : ""].filter(Boolean).join(" · "); };
const murl = (id: string) => `/api/media/media/${encodeURIComponent(id)}`;

// Shrink big phone photos in the browser before upload (keeps storage small and under the 4.5 MB upload limit).
async function shrinkImage(f: File): Promise<File> {
  if (f.size < 1_200_000 && /jpeg|webp/.test(f.type)) return f;
  const bmp = await createImageBitmap(f);
  const sc = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.85));
  return new File([blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

type Draft = { id?: string; date: string; s: string; wt: string; pts: string; ind: boolean; r: "W" | "L" | "N"; how: string; ev: string; opp: string; sch: string; sc: string; media: Media[] };

export default function Tracker({ bouts: initial, settings, editor, userName, admin }: { bouts: Bout[]; settings: Settings; editor: boolean; userName: string | null; admin: boolean }) {
  const router = useRouter();
  const [bouts, setBouts] = useState(initial);
  const seasons = useMemo(() => [...new Set(bouts.map((b) => b.s).filter(Boolean))].sort().reverse(), [bouts]);
  const [season, setSeason] = useState(seasons[0] || seasonOf(todayStr()));
  const [filter, setFilter] = useState<"all" | "W" | "L">("all");
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [err, setErr] = useState(""); const [mstat, setMstat] = useState(""); const [busy, setBusy] = useState(false);
  const [lb, setLb] = useState<string | null>(null);
  const [view, setView] = useState<Bout | null>(null);
  const [toast, setToast] = useState(""); const linkRef = useRef<HTMLInputElement>(null);
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2600); };

  // Fetch the latest bouts. Home-screen web apps on iPhone resume where they left off instead of
  // reloading, so we refresh whenever the app comes back to the front, plus on the Refresh button.
  const [refreshing, setRefreshing] = useState(false);
  const lastFetch = useRef(Date.now());
  const refresh = useCallback(async (manual = false) => {
    lastFetch.current = Date.now();
    if (manual) setRefreshing(true);
    try {
      const r = await fetch("/api/bouts", { cache: "no-store" });
      if (!r.ok) throw new Error();
      const j = await r.json();
      if (Array.isArray(j.bouts)) setBouts(j.bouts);
      if (manual) say("Up to date");
    } catch { if (manual) say("Couldn’t refresh — check your connection"); }
    finally { if (manual) setRefreshing(false); }
  }, []);
  useEffect(() => {
    const onShow = () => { if (document.visibilityState === "visible" && Date.now() - lastFetch.current > 5000) refresh(); };
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("pageshow", onShow);
    window.addEventListener("focus", onShow);
    return () => { document.removeEventListener("visibilitychange", onShow); window.removeEventListener("pageshow", onShow); window.removeEventListener("focus", onShow); };
  }, [refresh]);

  const curSeason = season === "all" || seasons.includes(season) ? season : seasons[0] || season;
  const inSeason = curSeason === "all" ? bouts : bouts.filter((b) => b.s === curSeason);
  const w = inSeason.filter((x) => x.r === "W"), l = inSeason.filter((x) => x.r === "L").length;
  const cnt = (k: string) => w.filter((x) => x.how === k).length;
  const pts = inSeason.reduce((a, x) => a + teamPoints(x), 0);
  const ql = q.trim().toLowerCase();
  const rows = sortBouts(inSeason).filter((x) => (filter === "all" || x.r === filter) && (!ql || [x.opp, x.sch, x.ev].join(" ").toLowerCase().includes(ql)));
  const groups: { k: string; ev: string; items: Bout[] }[] = [];
  for (const x of rows) { const g = groups[groups.length - 1]; const k = (x.ev || "") + "|" + (x.ev ? x.s + (x.date || "") : x.id); if (g && g.k === k) g.items.push(x); else groups.push({ k, ev: x.ev, items: [x] }); }
  const uniq = (key: "sch" | "ev" | "s") => [...new Set(bouts.map((x) => x[key]).filter(Boolean))].sort();

  const open = (x?: Bout) => {
    const last = sortBouts(bouts.filter((b) => b.wt))[0];
    setErr(""); setMstat(""); setConfirmDel(false);
    setDraft(x ? { id: x.id, date: x.date, s: x.s, wt: String(x.wt ?? ""), pts: String(x.pts ?? ""), ind: !!x.ind, r: x.r, how: x.how, ev: x.ev, opp: x.opp, sch: x.sch, sc: x.sc, media: x.media ?? [] }
      : { date: todayStr(), s: seasonOf(todayStr()), wt: String(last?.wt ?? ""), pts: "", ind: false, r: "W", how: "Decision", ev: "", opp: "", sch: "", sc: "", media: [] });
  };
  const up = (p: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...p } : d));

  async function addPhotos(files: FileList | null) {
    if (!files?.length || !draft) return;
    setBusy(true); let ok = 0, msg = "";
    for (let n = 0; n < files.length; n++) {
      setMstat(`Uploading ${n + 1} of ${files.length}…`);
      try {
        const f = await shrinkImage(files[n]);
        const fd = new FormData(); fd.append("file", f);
        const r = await fetch("/api/media", { method: "POST", body: fd });
        const j = await r.json(); if (!r.ok) throw new Error(j.error || "failed");
        setDraft((d) => (d ? { ...d, media: [...d.media, { k: "image", id: j.id }] } : d)); ok++;
      } catch (e) { msg = `Couldn’t upload ${files[n].name} (${(e as Error).message}).`; }
    }
    setBusy(false); setMstat(msg || (ok > 1 ? `${ok} added. Tap Save bout to keep them.` : "Added. Tap Save bout to keep it."));
  }
  function addLink() {
    const u = linkRef.current!.value.trim();
    if (!/^https:\/\/\S+$/i.test(u)) { setMstat("Links need to start with https://"); return; }
    let h = "Video link"; try { h = new URL(u).hostname.replace(/^www\./, ""); } catch {}
    up({ media: [...draft!.media, { k: "link", url: u, name: h }] }); linkRef.current!.value = ""; setMstat("Link added. Tap Save bout to keep it.");
  }
  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!draft) return;
    if (busy) { setErr("Wait for the upload to finish."); return; }
    if (!draft.date && !draft.s.trim()) { setErr("Add a date or a season."); return; }
    const body = { ...draft, s: draft.s.trim() || seasonOf(draft.date) };
    const r = await fetch(draft.id ? `/api/bouts/${draft.id}` : "/api/bouts", { method: draft.id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) { setErr("Couldn’t save. Try again."); return; }
    const saved: Bout = await r.json();
    setBouts((bs) => (draft.id ? bs.map((b) => (b.id === saved.id ? saved : b)) : [...bs, saved]));
    setSeason(saved.s); setDraft(null); say(draft.id ? "Bout updated" : "Bout saved"); router.refresh();
  }
  async function remove() {
    if (!draft?.id) return;
    if (!confirmDel) { setConfirmDel(true); return; }
    const r = await fetch(`/api/bouts/${draft.id}`, { method: "DELETE" });
    if (!r.ok) { setErr("Couldn’t delete."); return; }
    setBouts((bs) => bs.filter((b) => b.id !== draft.id)); setDraft(null); say("Bout deleted"); router.refresh();
  }

  const card = (x: Bout) => {
    const [y, m, dd] = x.date ? x.date.split("-") : [];
    const sub = [x.sch, x.wt ? x.wt + " lbs" : ""].filter(Boolean).join(" · ");
    return (
      <button key={x.id} className="bout" onClick={() => setView(x)}>
        {x.date ? <div className="d"><span className="num">{+dd}</span><small>{MON[+m - 1]} ’{y.slice(2)}</small></div> : <div className="d nd"><span className="num">—</span><small>No date</small></div>}
        <div className="who">{x.opp ? <b>{x.opp}</b> : <b className="unk">Opponent not recorded</b>}<span>{sub || "—"}</span></div>
        <div className="res">
          <span className={`badge ${x.r}`}>{x.r === "N" ? "No result" : x.r}{x.how ? " · " + (ABBR[x.how] || x.how) : ""}</span>
          {x.sc && <span className="sc">{x.sc}</span>}
          {x.ind ? <span className="pt">Individual</span> : !!teamPoints(x) && <span className="pt">+{teamPoints(x)} team pts</span>}
          {!!x.media?.length && <span className="mc">{mediaLabel(x.media)}</span>}
        </div>
      </button>
    );
  };

  return (
    <main>
      <header className="hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="seal" src="/api/media/site/seal" alt="" width={220} height={220} onError={(e) => (e.currentTarget.style.display = "none")} />
        <div className="wrap" style={{ position: "relative" }}>
          <h1>{settings.title}</h1>
          <p className="sub">{settings.subtitle ? settings.subtitle + " · " : ""}{curSeason === "all" ? "All seasons" : nice(curSeason) + " season"}</p>
          <div className="rec"><span className="num">{w.length}–{l}</span><span className="pct">{w.length + l ? Math.round((w.length / (w.length + l)) * 100) + "% wins" : inSeason.length ? "" : "No bouts yet"}</span></div>
          <div className="chips">{([[cnt("Fall (pin)"), "pins"], [cnt("Tech fall"), "tech falls"], [cnt("Major decision"), "majors"], [pts, "team pts"], [inSeason.length, "bouts"]] as [number, string][]).map(([n, t]) => <span className="chip" key={t}><b>{n}</b>{t}</span>)}</div>
        </div>
      </header>
      <section className="wrap">
        <div className="who-bar" style={{ color: "var(--mute)", margin: "10px 0 0", justifyContent: "flex-end" }}>
          <button type="button" onClick={() => refresh(true)} disabled={refreshing} style={{ color: "var(--acc)" }}>{refreshing ? "Refreshing…" : "Refresh"}</button>
          {userName ? <><span>{userName}</span>{admin && <a href="/admin" style={{ color: "var(--acc)" }}>Manage</a>}<form action={logoutAction} style={{ display: "inline" }}><LogoutBtn /></form></> : <a href="/login" style={{ color: "var(--acc)" }}>Sign in</a>}
        </div>
        <div className="bar">
          {editor && <button className="add" onClick={() => open()}>+ Add bout</button>}
          <select className="ssel" aria-label="Season" value={curSeason} onChange={(e) => setSeason(e.target.value)}>
            {seasons.map((s) => <option key={s} value={s}>{nice(s)} season</option>)}
            {seasons.length > 1 && <option value="all">All seasons</option>}
          </select>
          <div className="seg">{(["all", "W", "L"] as const).map((f) => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f === "all" ? "All" : f === "W" ? "Wins" : "Losses"}</button>)}</div>
          <input className="search" type="search" placeholder="Search opponent, school or event" aria-label="Search opponent, school or event" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="list">
          {rows.length ? groups.map((g) => {
            if (!g.ev) return card(g.items[0]);
            const all = inSeason.filter((x) => x.ev === g.ev && x.s === g.items[0].s && (x.date || "") === (g.items[0].date || ""));
            const gw = all.filter((x) => x.r === "W").length, gl = all.filter((x) => x.r === "L").length, gp = all.reduce((a, x) => a + teamPoints(x), 0);
            return <div className="grp" key={g.k}><div className="gh"><h2>{g.ev}</h2><span>{gw}–{gl}{gp ? ` · ${gp} team pts` : ""}</span></div>{g.items.map(card)}</div>;
          }) : <p className="empty">{inSeason.length ? "No bouts match." : editor ? "No bouts yet. Tap “+ Add bout” after his next match." : "No bouts yet."}</p>}
        </div>
      </section>
      <footer className="foot">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/api/media/site/logo" alt="" width={260} height={194} onError={(e) => (e.currentTarget.style.display = "none")} />
        <span>Perryville Panther<br />Wrestling</span>
      </footer>

      {draft && editor && (
        <div className="ov" onClick={(e) => e.target === e.currentTarget && setDraft(null)}>
          <form className="sheet" onSubmit={save} noValidate>
            <h2>{draft.id ? "Edit bout" : "Add bout"}</h2>
            <div className="g">
              <div className="f"><label htmlFor="fDate">Date</label><input id="fDate" type="date" value={draft.date} onChange={(e) => up({ date: e.target.value, s: seasonOf(e.target.value) || draft.s })} /></div>
              <div className="f"><label htmlFor="fSeason">Season</label><input id="fSeason" list="seasons" autoComplete="off" placeholder="e.g. 2026-27" value={draft.s} onChange={(e) => up({ s: e.target.value })} /><datalist id="seasons">{uniq("s").map((s) => <option key={s} value={s} />)}</datalist></div>
              <div className="f"><label htmlFor="fWt">Weight (lbs)</label><input id="fWt" type="number" inputMode="numeric" min={50} max={300} placeholder="e.g. 157" value={draft.wt} onChange={(e) => up({ wt: e.target.value })} /></div>
              <div className="f"><label>Team points</label><div className="tp">{draft.ind ? "Not counted" : `+${teamPoints(draft)}`}</div></div>
              <div className="f full"><label>Final result</label><div className="wl">
                <button type="button" aria-pressed={draft.r === "W"} onClick={() => up({ r: "W" })}>Win</button>
                <button type="button" className="lo" aria-pressed={draft.r === "L"} onClick={() => up({ r: "L" })}>Loss</button>
                <button type="button" className="nr" aria-pressed={draft.r === "N"} onClick={() => up({ r: "N" })}>Not recorded</button></div></div>
              <div className="f full"><label htmlFor="fHow">How</label><select id="fHow" value={draft.how} onChange={(e) => up({ how: e.target.value })}>
                {["Fall (pin)", "Tech fall", "Major decision", "Decision", "Forfeit", "Injury default", "Disqualification"].map((o) => <option key={o}>{o}</option>)}<option value="">Not recorded</option></select></div>
              <div className="f full"><label className="chk"><input type="checkbox" checked={draft.ind} onChange={(e) => up({ ind: e.target.checked })} /> Individual event (don’t count toward team points)</label></div>
              <div className="f full"><label htmlFor="fEv">Event or tournament (optional)</label><input id="fEv" list="events" autoComplete="off" placeholder="Leave blank for a dual" value={draft.ev} onChange={(e) => up({ ev: e.target.value })} /><datalist id="events">{uniq("ev").map((s) => <option key={s} value={s} />)}</datalist></div>
              <div className="f full"><label htmlFor="fOpp">Competitor</label><input id="fOpp" autoComplete="off" placeholder="Opponent's name" value={draft.opp} onChange={(e) => up({ opp: e.target.value })} /></div>
              <div className="f full"><label htmlFor="fSch">Competitor school</label><input id="fSch" list="schools" autoComplete="off" placeholder="School" value={draft.sch} onChange={(e) => up({ sch: e.target.value })} /><datalist id="schools">{uniq("sch").map((s) => <option key={s} value={s} />)}</datalist></div>
              <div className="f full"><label htmlFor="fSc">Score</label><input id="fSc" autoComplete="off" placeholder="e.g. 7-3, or pin time 1:42" value={draft.sc} onChange={(e) => up({ sc: e.target.value })} /></div>
              <div className="f full"><label>Photos &amp; video links</label>
                <div className="up"><label className="btn" htmlFor="fPhoto">+ Add photos</label><input id="fPhoto" className="vh" type="file" accept="image/*" multiple aria-label="Add photos" onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} /></div>
                <div className="mstat">{mstat}</div>
                <div className="up"><input ref={linkRef} type="url" inputMode="url" placeholder="Paste a video link (YouTube, Hudl, Drive)" aria-label="Video link" /><button type="button" className="lnk" onClick={addLink}>Add link</button></div>
                <div className="media">{draft.media.map((m, i) => m.k === "link"
                  ? <div className="mi ln" key={i}><a href={m.url} target="_blank" rel="noopener noreferrer">{m.name || "Video link"}</a><button type="button" className="x" aria-label="Remove" onClick={() => up({ media: draft.media.filter((_, j) => j !== i) })}>×</button></div>
                  : <div className="mi" key={i}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={murl(m.id)} alt="Bout photo" loading="lazy" /><button type="button" className="open" aria-label="Open" onClick={() => setLb(m.id)} /><button type="button" className="x" aria-label="Remove" onClick={() => up({ media: draft.media.filter((_, j) => j !== i) })}>×</button></div>)}</div>
              </div>
            </div>
            <div className="err">{err}</div>
            <div className="acts">
              {draft.id && <button type="button" className="del" onClick={remove}>{confirmDel ? "Tap again to delete" : "Delete"}</button>}
              <button type="button" className="cancel" onClick={() => setDraft(null)}>Cancel</button>
              <button type="submit" className="save">Save bout</button>
            </div>
          </form>
        </div>
      )}
      {view && (
        <div className="ov" onClick={(e) => e.target === e.currentTarget && setView(null)}>
          <div className="sheet">
            <h2>{view.opp || "Opponent not recorded"}</h2>
            <p style={{ color: "var(--mute)", margin: "0 0 10px" }}>{[view.date, view.sch, view.wt ? view.wt + " lbs" : "", view.ev, view.sc && "Score " + view.sc, view.r === "N" ? "No result" : view.r === "W" ? "Win" : "Loss", view.how, view.ind ? "Individual event" : teamPoints(view) ? `+${teamPoints(view)} team pts` : ""].filter(Boolean).join(" · ")}</p>
            <div className="media">{(view.media ?? []).map((m, i) => m.k === "link"
              ? <div className="mi ln" key={i}><a href={m.url} target="_blank" rel="noopener noreferrer">{m.name || "Video link"}</a></div>
              : <div className="mi" key={i}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={murl(m.id)} alt="Bout photo" loading="lazy" /><button type="button" className="open" aria-label="Open" onClick={() => setLb(m.id)} /></div>)}</div>
            <div className="acts"><button type="button" className="cancel" onClick={() => setView(null)}>Close</button>{editor && <button type="button" className="save" onClick={() => { const b = view; setView(null); open(b); }}>Edit bout</button>}</div>
          </div>
        </div>
      )}
      {lb && <div className="lb" onClick={() => setLb(null)}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={murl(lb)} alt="Bout photo" /><button type="button" className="lbx">Close</button></div>}
      {toast && <div className="toast">{toast}</div>}
    </main>
  );
}
function LogoutBtn() { return <button type="submit" style={{ background: "none", minHeight: 0, padding: 0, color: "var(--acc)", textDecoration: "underline", fontSize: 14 }}>Sign out</button>; }
