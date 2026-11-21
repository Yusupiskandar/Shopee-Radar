"use client";

import { useMemo, useState } from "react";
import { DEFAULT_PARAMS, buildSnippet, paramsFor, paramsFromUrl, type FetchParams } from "@/lib/fetcher";
import { CATEGORY_NAMES, LIST_TYPES } from "@/lib/shopee";

export default function FetchHelper() {
  const [open, setOpen] = useState(true);
  const [params, setParams] = useState<FetchParams>(DEFAULT_PARAMS);
  const [url, setUrl] = useState("");
  const [urlErr, setUrlErr] = useState(false);
  const [target, setTarget] = useState(500);
  const [pageLimit, setPageLimit] = useState(500);
  const [copied, setCopied] = useState(false);

  const listType = params.list_type ?? "0";
  const snippet = useMemo(() => buildSnippet(params, target, pageLimit), [params, target, pageLimit]);

  function applyUrl(v: string) {
    setUrl(v);
    if (!v.trim()) return setUrlErr(false);
    const p = paramsFromUrl(v);
    setUrlErr(!p);
    if (p) setParams(p);
  }

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>Ambil data dari portal affiliate</h2>
        <button className="btn-ghost" onClick={() => setOpen((o) => !o)}>
          {open ? "Sembunyikan" : "Tampilkan"}
        </button>
      </div>
      {open && (
        <div className="grid gap-4 p-4 lg:grid-cols-5">
          <div className="flex flex-col gap-3 text-sm lg:col-span-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-slate-600">Request URL dari tab Network (opsional)</span>
              <input
                value={url}
                onChange={(e) => applyUrl(e.target.value)}
                placeholder="https://affiliate.shopee.co.id/api/v3/offer/product/list?..."
                className={`input font-mono text-xs ${urlErr ? "border-red-300" : ""}`}
              />
              {urlErr && <span className="text-[11px] text-red-600">Bukan URL /offer/product/list yang valid.</span>}
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-slate-600">Daftar</span>
                <select
                  value={listType}
                  onChange={(e) => setParams(paramsFor(e.target.value, params.match_id || "100633", params.sort_type || "1"))}
                  className="input"
                >
                  {Object.entries(LIST_TYPES).map(([v, label]) => (
                    <option key={v} value={v}>{label}</option>
                  ))}
                  {!(listType in LIST_TYPES) && <option value={listType}>list_type {listType}</option>}
                </select>
              </label>
              {listType === "3" && (
                <label className="col-span-2 flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-slate-600">Kategori (match_id)</span>
                  <div className="flex gap-2">
                    <select
                      value={params.match_id && params.match_id in CATEGORY_NAMES ? params.match_id : ""}
                      onChange={(e) => e.target.value && setParams({ ...params, match_id: e.target.value })}
                      className="input flex-1"
                    >
                      {Object.entries(CATEGORY_NAMES).map(([id, name]) => (
                        <option key={id} value={id}>{name} ({id})</option>
                      ))}
                      <option value="">ID lain…</option>
                    </select>
                    <input
                      value={params.match_id ?? ""}
                      onChange={(e) => setParams({ ...params, match_id: e.target.value.trim() })}
                      placeholder="ID"
                      className="input w-28 font-mono"
                    />
                  </div>
                </label>
              )}
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-slate-600">Urutan (sort_type)</span>
                <input value={params.sort_type ?? ""} onChange={(e) => setParams({ ...params, sort_type: e.target.value })} className="input" />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-slate-600">Jumlah produk</span>
                <input type="number" min={20} max={5000} step={20} value={target} onChange={(e) => setTarget(Math.max(1, +e.target.value))} className="input" />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-slate-600">page_limit per request</span>
                <input type="number" min={20} max={500} step={10} value={pageLimit || ""} onChange={(e) => setPageLimit(+e.target.value || 0)} onBlur={() => setPageLimit((v) => Math.min(500, Math.max(20, v || 500)))} className="input" />
              </label>
            </div>
            <ol className="mt-1 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-slate-600">
              <li>Buka <b>affiliate.shopee.co.id</b> dan pastikan sudah login.</li>
              <li>Tekan <b>F12</b>, lalu buka tab <b>Console</b>.</li>
              <li>Salin script di samping, tempel di Console, lalu tekan Enter. Kalau Chrome menolak paste, ketik dulu <code className="rounded bg-slate-100 px-1">allow pasting</code>.</li>
              <li>File <code className="rounded bg-slate-100 px-1">shopee-offer-….json</code> akan terunduh. Upload file itu di panel <b>Payload</b> di bawah. Ulangi untuk daftar/kategori lain; semua file bisa digabung lalu disaring di <b>Kriteria</b>.</li>
            </ol>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Script mencoba page_limit terbesar yang diterima server (turun bertahap sampai 20), lalu lanjut halaman demi halaman dengan jeda 0,7–1,5 detik. Kalau koneksi putus, script mencoba ulang 5 kali. Kalau tetap gagal, data yang sudah terkumpul diunduh sebagai file <code className="rounded bg-slate-100 px-1">…-sebagian.json</code>. Selama tab belum ditutup, ketik <code className="rounded bg-slate-100 px-1">shopeeRadarDownload()</code> di Console untuk mengunduh data yang sudah terkumpul kapan saja.
            </p>
          </div>
          <div className="relative lg:col-span-3">
            <pre className="h-full max-h-80 overflow-auto rounded-lg bg-slate-900 p-4 text-[11px] leading-relaxed text-slate-200">{snippet}</pre>
            <button className="btn-primary absolute right-3 top-3" onClick={copySnippet}>
              {copied ? "Tersalin ✓" : "Salin script"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
