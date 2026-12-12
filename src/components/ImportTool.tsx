"use client";
import { useState } from "react";

type Backup = {
  bouts: Record<string, unknown>[];
  files: Record<string, { type: string; data: string }>;
  site?: Record<string, { type: string; data: string }>;
};
const toBlob = (f: { type: string; data: string }) => { const bin = atob(f.data); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: f.type }); };

export default function ImportTool() {
  const [log, setLog] = useState<string[]>([]); const [busy, setBusy] = useState(false);
  const add = (m: string) => setLog((l) => [...l, m]);
  async function run(file: File | undefined) {
    if (!file) return; setBusy(true); setLog([]);
    try {
      const bk: Backup = JSON.parse(await file.text());
      const map: Record<string, string> = {};
      const ids = Object.keys(bk.files ?? {});
      for (let i = 0; i < ids.length; i++) {
        const fd = new FormData(); fd.append("file", new File([toBlob(bk.files[ids[i]])], ids[i] + ".img", { type: bk.files[ids[i]].type }));
        const r = await fetch("/api/media", { method: "POST", body: fd }); const j = await r.json();
        if (!r.ok) throw new Error(`photo ${i + 1}: ${j.error}`);
        map[ids[i]] = j.id; add(`Photo ${i + 1} of ${ids.length} uploaded`);
      }
      for (const [name, f] of Object.entries(bk.site ?? {})) {
        const fd = new FormData(); fd.append("file", new File([toBlob(f)], name, { type: f.type }));
        const r = await fetch(`/api/media?site=${name}`, { method: "POST", body: fd });
        if (!r.ok) throw new Error(`site image ${name}`); add(`Site image “${name}” uploaded`);
      }
      let n = 0;
      for (const b of bk.bouts) {
        const media = ((b.media as { id?: string; k: string }[]) ?? []).flatMap((m) => (m.id ? (map[m.id] ? [{ ...m, id: map[m.id] }] : []) : [m]));
        const r = await fetch("/api/bouts?import=1", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...b, media }) });
        if (!r.ok) throw new Error(`bout ${b.id}`); n++;
      }
      add(`Done. ${n} bouts and ${ids.length} photos imported. Only run this once: running it again would duplicate the photos.`);
    } catch (e) { add("Stopped: " + (e as Error).message); }
    setBusy(false);
  }
  return (
    <div className="stack">
      <p style={{ margin: 0 }}>Choose the backup file exported from the old tracker (wrestling-backup.json).</p>
      <input type="file" accept="application/json,.json" disabled={busy} onChange={(e) => run(e.target.files?.[0])} />
      <div>{log.map((l, i) => <div key={i}>{l}</div>)}</div>
    </div>
  );
}
