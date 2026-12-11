"use client";

import { useState } from "react";

export default function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next !== repeat) return setMsg({ ok: false, text: "Ulangi password baru dengan sama persis." });
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/me/password", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ current, next }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (!res.ok) return setMsg({ ok: false, text: data.error || "Gagal mengganti password." });
    setCurrent("");
    setNext("");
    setRepeat("");
    setMsg({ ok: true, text: "Password diganti." });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 text-sm">
      <input type="password" required placeholder="Password lama" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className="input" />
      <input type="password" required minLength={8} placeholder="Password baru (min. 8 karakter)" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className="input" />
      <input type="password" required placeholder="Ulangi password baru" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} className="input" />
      {msg && <div className={`rounded-md px-3 py-2 text-xs ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg.text}</div>}
      <button className="btn-primary w-fit" disabled={busy}>
        {busy ? "Menyimpan…" : "Simpan"}
      </button>
    </form>
  );
}
