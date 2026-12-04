"use client";

import { useCallback, useEffect, useState } from "react";
import FetchHelper from "@/components/FetchHelper";
import { LIST_TYPES, categoryLabel, parsePayload, type Product } from "@/lib/shopee";

type Snapshot = {
  id: number;
  label: string;
  listType: string;
  categoryId: string;
  totalCount: number | null;
  productCount: number;
  fetchedAt: string;
  createdAt: string;
};

type Meta = { label: string; listType: string; categoryId: string; totalCount?: number; fetchedAt?: string };

const CHUNK = 500;

/** Ambil keterangan dari file hasil script (params, label, fetched_at, total_count). */
function readMeta(text: string, fallbackLabel: string, totalCount?: number): Meta {
  try {
    const o = JSON.parse(text) as { params?: { list_type?: unknown; match_id?: unknown }; label?: unknown; fetched_at?: unknown; total_count?: unknown };
    return {
      label: typeof o.label === "string" && o.label ? o.label : fallbackLabel,
      listType: o.params?.list_type != null ? String(o.params.list_type) : "",
      categoryId: o.params?.match_id != null ? String(o.params.match_id) : "",
      totalCount: typeof o.total_count === "number" ? o.total_count : totalCount,
      fetchedAt: typeof o.fetched_at === "string" ? o.fetched_at : undefined,
    };
  } catch {
    return { label: fallbackLabel, listType: "", categoryId: "", totalCount };
  }
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function AdminData() {
  const [snaps, setSnaps] = useState<Snapshot[] | null>(null);
  const [log, setLog] = useState<{ ok: boolean; text: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [text, setText] = useState("");

  const refresh = useCallback(async () => {
    try {
      const d = await api<{ snapshots: Snapshot[] }>("/api/admin/snapshots");
      setSnaps(d.snapshots);
    } catch (e) {
      setLog((l) => [...l, { ok: false, text: `Gagal memuat daftar snapshot: ${(e as Error).message}` }]);
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const say = (ok: boolean, t: string) => setLog((l) => [...l, { ok, text: t }]);

  /** Parsing di browser (file mentah bisa melebihi batas body server), lalu kirim per 500 produk. */
  async function upload(raw: string, name: string) {
    const res = parsePayload(raw);
    if (!res.products.length) {
      say(false, `${name}: ${res.errors[0] ?? "tidak ada produk yang terbaca."}`);
      return;
    }
    const meta = readMeta(raw, name, res.totalCount);
    // Link affiliate milik akun admin: tidak dikirim ke server.
    const list: Partial<Product>[] = res.products.map((p) => {
      const rest: Partial<Product> = { ...p };
      delete rest.affiliateLink;
      return rest;
    });
    const { snapshot } = await api<{ snapshot: Snapshot }>("/api/admin/snapshots", { method: "POST", body: JSON.stringify(meta) });
    let saved = 0;
    for (let i = 0; i < list.length; i += CHUNK) {
      const d = await api<{ saved: number }>(`/api/admin/snapshots/${snapshot.id}`, {
        method: "POST",
        body: JSON.stringify({ products: list.slice(i, i + CHUNK) }),
      });
      saved += d.saved;
      setLog((l) => [...l.slice(0, -1), { ok: true, text: `${name}: menyimpan ${saved}/${list.length}…` }]);
    }
    setLog((l) => [
      ...l.slice(0, -1),
      { ok: true, text: `${name}: ${saved} produk tersimpan${res.errors.length ? ` · ${res.errors.length} peringatan` : ""}.` },
    ]);
  }

  async function run(items: { name: string; read: () => Promise<string> }[]) {
    if (!items.length || busy) return;
    setBusy(true);
    for (const it of items) {
      say(true, `${it.name}: membaca…`);
      try {
        await upload(await it.read(), it.name);
      } catch (e) {
        say(false, `${it.name}: gagal — ${(e as Error).message}`);
      }
    }
    setBusy(false);
    refresh();
  }

  function onFiles(files: FileList | null) {
    const list = [...(files ?? [])].filter((f) => /\.(json|txt|md)$/i.test(f.name) || f.type.includes("json") || f.type.startsWith("text/"));
    if (files?.length && !list.length) return say(false, "File tidak didukung. Pakai file .json hasil script.");
    run(list.map((f) => ({ name: f.name, read: () => f.text() })));
  }

  async function remove(s: Snapshot) {
    if (!confirm(`Hapus snapshot "${s.label || s.id}"?\n\nRiwayatnya dihapus, dan produk yang terakhir diperbarui oleh unggahan ini ikut hilang dari dashboard pelanggan.`)) return;
    try {
      const d = await api<{ productsRemoved: number }>(`/api/admin/snapshots/${s.id}`, { method: "DELETE" });
      say(true, `Snapshot dihapus · ${d.productsRemoved} produk ikut dihapus.`);
    } catch (e) {
      say(false, `Gagal menghapus: ${(e as Error).message}`);
    }
    refresh();
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Data produk</h1>
        <p className="mt-1 text-sm text-slate-500">
          Ambil data dengan script di portal affiliate, lalu unggah filenya di sini. Produk yang sama diperbarui; link affiliate tidak disimpan.
        </p>
      </div>

      <FetchHelper />

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="card-head">
            <h2>Unggah</h2>
          </div>
          <div className="p-4">
            <label
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); onFiles(e.dataTransfer.files); }}
              className={`mb-3 flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed px-4 py-6 text-center transition-colors ${
                dragging ? "border-orange-400 bg-orange-50" : "border-slate-200 bg-slate-50 hover:border-orange-300 hover:bg-orange-50/50"
              } ${busy ? "pointer-events-none opacity-60" : ""}`}
            >
              <span className="text-sm font-medium text-slate-700">{busy ? "Sedang mengunggah…" : dragging ? "Lepaskan file di sini" : "Upload file JSON"}</span>
              <span className="text-xs text-slate-500">Klik atau seret file hasil script. Satu file = satu snapshot. Bisa beberapa file sekaligus.</span>
              <input type="file" accept=".json,.txt,.md,application/json,text/plain" multiple className="hidden" onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
            </label>
            <div className="mb-2 text-center text-xs text-slate-400">atau tempel JSON dari tab Network</div>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              spellCheck={false}
              placeholder='{ "list": [ ... ], "total_count": 500 }'
              className="h-28 w-full resize-y rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-xs outline-none focus:border-orange-400 focus:bg-white"
            />
            <button
              className="btn-primary mt-2"
              disabled={busy || !text.trim()}
              onClick={() => { const t = text; setText(""); run([{ name: "Tempelan", read: async () => t }]); }}
            >
              Simpan tempelan
            </button>
          </div>
        </div>
        <div className="card">
          <div className="card-head">
            <h2>Log</h2>
            {log.length > 0 && <button className="btn-ghost" onClick={() => setLog([])}>Bersihkan</button>}
          </div>
          <div className="flex max-h-72 flex-col gap-1.5 overflow-auto p-4 text-xs">
            {log.length === 0 && <span className="text-slate-400">Belum ada aktivitas.</span>}
            {log.map((l, i) => (
              <div key={i} className={`rounded px-2 py-1 ${l.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{l.text}</div>
            ))}
          </div>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="card-head">
          <h2>Snapshot</h2>
          <span className="text-xs text-slate-400">{snaps ? `${snaps.length} unggahan` : "Memuat…"}</span>
        </div>
        <div className="overflow-auto">
          <table className="w-full min-w-[700px] text-sm">
            <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Diambil</th>
                <th className="px-3 py-2.5 font-medium">Label</th>
                <th className="px-3 py-2.5 font-medium">Daftar</th>
                <th className="px-3 py-2.5 font-medium">Produk</th>
                <th className="px-3 py-2.5 font-medium">Diunggah</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {snaps?.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-2.5 whitespace-nowrap">{fmtDate(s.fetchedAt)}</td>
                  <td className="px-3 py-2.5">{s.label || "-"}</td>
                  <td className="px-3 py-2.5 text-slate-600">
                    {s.listType === "3" && s.categoryId ? categoryLabel(s.categoryId) : LIST_TYPES[s.listType] ?? "-"}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">
                    {s.productCount.toLocaleString("id-ID")}
                    {s.totalCount != null && <span className="text-slate-400"> / {s.totalCount.toLocaleString("id-ID")}</span>}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-slate-500">{fmtDate(s.createdAt)}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button className="btn-ghost text-red-600" onClick={() => remove(s)} disabled={busy}>Hapus</button>
                  </td>
                </tr>
              ))}
              {snaps?.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">Belum ada data yang diunggah.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
