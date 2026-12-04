"use client";

import Link from "next/link";
import { startTransition, useEffect, useMemo, useRef, useState } from "react";
import {
  type Criteria,
  type Product,
  DEFAULT_CRITERIA,
  categoryLabel,
  check,
  signal,
  SIGNAL_STYLE,
  SIGNAL_LABELS,
  SIGNAL_ORDER,
  type SignalKey,
  SOLD_CAP,
  inScope,
  compact,
  formatDate,
  imageUrl,
  rupiah,
  toCsv,
} from "@/lib/shopee";

const FORM_OPEN_KEY = "shopee-radar:form-open";

type Tab = "lolos" | "hampir" | "semua";
type SortKey = "score" | "ageMonths" | "sold30" | "soldTotal" | "price" | "commission" | "commissionPerSale" | "rating" | "momentum" | "accel";

export type DashboardProps = {
  role: "admin" | "customer";
  initialCriteria: Partial<Criteria> | null;
  /** Batas baris ekspor CSV untuk pelanggan (0 = tidak bisa ekspor). Admin tidak dibatasi. */
  exportLimit: number;
  /** Sisa hari sewa (pelanggan), untuk banner pengingat. */
  daysLeft: number | null;
  appName: string;
};

const DAY_SEC = 86400;
/** Baris tabel yang dirender per tahap; sisanya menyusul saat di-scroll (ribuan baris sekaligus bikin patah-patah). */
const PAGE = 100;

export default function Dashboard({ role, initialCriteria, exportLimit, daysLeft, appName }: DashboardProps) {
  const isAdmin = role === "admin";
  const [products, setProducts] = useState<Product[]>([]);
  const [loadState, setLoadState] = useState<{ kind: "loading" | "ok" | "err"; text?: string }>({ kind: "loading" });
  const [criteria, setCriteria] = useState<Criteria>(() => ({ ...DEFAULT_CRITERIA, ...initialCriteria }));
  const [tab, setTab] = useState<Tab>("lolos");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "score", dir: -1 });
  // Panel Kriteria bisa dilipat; pilihan diingat di browser.
  const [formOpen, setFormOpen] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem(FORM_OPEN_KEY);
      if (v != null) return v === "1";
    } catch {}
    return true;
  });
  function toggleForm() {
    setFormOpen((o) => {
      try { localStorage.setItem(FORM_OPEN_KEY, o ? "0" : "1"); } catch {}
      return !o;
    });
  }

  // Data produk dari server.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/products", { cache: "no-store" });
        if (res.status === 401) { location.href = "/login"; return; }
        if (res.status === 402) { location.href = "/langganan-habis"; return; }
        const data = (await res.json()) as { products?: Product[]; error?: string };
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        // Infinity tidak bisa lewat JSON (menjadi null): kembalikan agar logika umur tetap sama.
        const list = (data.products ?? []).map((p) => ({ ...p, ageMonths: p.ageMonths ?? Infinity }));
        if (!cancelled) { setProducts(list); setLoadState({ kind: "ok" }); }
      } catch (e) {
        if (!cancelled) setLoadState({ kind: "err", text: `Gagal memuat data: ${(e as Error).message}` });
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Kriteria disimpan ke akun (bukan ke browser), dengan jeda agar tidak tiap ketikan.
  const firstSave = useRef(true);
  useEffect(() => {
    if (firstSave.current) { firstSave.current = false; return; }
    const t = setTimeout(() => {
      fetch("/api/me/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ criteria }),
      }).catch(() => {});
    }, 800);
    return () => clearTimeout(t);
  }, [criteria]);

  const latestData = useMemo(() => products.reduce((m, p) => Math.max(m, p.dataAt ?? 0), 0), [products]);


  const rows = useMemo(
    () => products.filter((p) => inScope(p, criteria)).map((p) => ({ ...p, check: check(p, criteria), signal: signal(p) })),
    [products, criteria],
  );

  const stats = useMemo(() => {
    const pass = rows.filter((r) => r.check.score === 3);
    const near = rows.filter((r) => r.check.score === 2);
    const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
    return {
      total: rows.length,
      pass: pass.length,
      near: near.length,
      age: rows.filter((r) => r.check.age).length,
      sold: rows.filter((r) => r.check.sold).length,
      commission: rows.filter((r) => r.check.commission).length,
      avgCommission: avg(rows.map((r) => r.commission)),
      avgPerSalePass: avg(pass.map((r) => r.commissionPerSale)),
    };
  }, [rows]);

  const visible = useMemo(() => {
    const needle = q.toLowerCase().trim();
    return rows
      .filter((r) => (tab === "lolos" ? r.check.score === 3 : tab === "hampir" ? r.check.score === 2 : true))
      .filter((r) => !needle || r.name.toLowerCase().includes(needle) || r.shopName.toLowerCase().includes(needle))
      .sort((a, b) => {
        const val = (r: typeof a) =>
          sort.key === "score" ? r.check.score * 1e9 + r.commissionPerSale : sort.key === "accel" ? r.signal.accel : r[sort.key];
        const va = val(a);
        const vb = val(b);
        return (va - vb) * sort.dir;
      });
  }, [rows, tab, q, sort]);

  // Jumlah baris yang dirender; kembali ke PAGE setiap daftar berubah (tab, cari, urutan, kriteria).
  const [shown, setShown] = useState({ list: visible, n: PAGE });
  const shownN = shown.list === visible ? shown.n : PAGE;
  const pageRows = useMemo(() => visible.slice(0, shownN), [visible, shownN]);
  const tableRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    const el = moreRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setShown({ list: visible, n: shownN + PAGE });
      },
      { root: tableRef.current, rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible, shownN]);

  const top = useMemo(
    () =>
      rows
        .filter((r) => r.check.score === 3)
        .sort((a, b) => b.sold30 * b.commissionPerSale - a.sold30 * a.commissionPerSale)
        .slice(0, 3),
    [rows],
  );

  // Pelanggan: ekspor hanya produk yang lolos semua kriteria, dibatasi exportLimit baris.
  const exportRows = useMemo(
    () => (isAdmin ? visible : visible.filter((r) => r.check.score === 3).slice(0, exportLimit)),
    [isAdmin, visible, exportLimit],
  );
  const canExport = isAdmin || exportLimit > 0;

  function exportCsv() {
    const blob = new Blob(["﻿" + toCsv(exportRows)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const d = new Date();
    const tanggal = `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
    const tabName = tab === "lolos" ? "Lolos" : tab === "hampir" ? "Hampir" : "Semua";
    a.download = `${appName} - ${isAdmin ? tabName : "Lolos"} - ${exportRows.length} produk - ${tanggal}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function toggleSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: (s.dir * -1) as 1 | -1 } : { key, dir: key === "ageMonths" ? 1 : -1 }));
  }

  const setC = <K extends keyof Criteria>(k: K, v: Criteria[K]) => setCriteria((c) => ({ ...c, [k]: v }));

  // Kategori utama (catid) yang ada di data, beserta jumlah produknya.
  const categories = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products) if (p.categoryId) m.set(p.categoryId, (m.get(p.categoryId) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [products]);

  // Jumlah produk per sinyal (dalam kategori terpilih).
  const signalCounts = useMemo(() => {
    const m = new Map<SignalKey, number>();
    for (const p of products) {
      if (criteria.categoryId && p.categoryId !== criteria.categoryId) continue;
      const k = signal(p).key;
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  }, [products, criteria.categoryId]);

  const selSignals = criteria.signals ?? [];
  function toggleSignal(k: SignalKey) {
    setC("signals", selSignals.includes(k) ? selSignals.filter((s) => s !== k) : [...selSignals, k]);
  }

  const scopeText =
    (criteria.categoryId ? ` · ${categoryLabel(criteria.categoryId)}` : "") +
    (selSignals.length ? ` · sinyal: ${SIGNAL_ORDER.filter((k) => selSignals.includes(k)).map((k) => SIGNAL_LABELS[k]).join(", ")}` : "");

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-tight">Riset Produk Affiliate</h1>
          <p className="mt-1 text-sm text-slate-500">
            Saring produk yang baru, laris, dan komisinya tinggi.
            {latestData > 0 && <> Data terbaru per <span className="font-medium text-slate-700">{formatDate(latestData)}</span>.</>}
          </p>
        </div>
        {isAdmin && (
          <Link href="/admin/data" className="btn">
            Kelola data
          </Link>
        )}
      </div>

      {daysLeft != null && daysLeft <= 3 && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span className="flex-1">
            {daysLeft <= 0 ? "Sewa berakhir hari ini." : `Sewa berakhir ${daysLeft} hari lagi.`} Perpanjang agar akses tidak terputus.
          </span>
          <Link href="/akun" className="btn-primary">
            Perpanjang
          </Link>
        </div>
      )}

      {/* ===== KRITERIA (bisa dilipat) ===== */}
      <div className="flex flex-col gap-3">
      <button
        onClick={toggleForm}
        aria-expanded={formOpen}
        className="card flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50"
      >
        <svg viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${formOpen ? "rotate-90" : ""}`} fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden>
          <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="text-sm font-semibold">Kriteria</span>
        <span className="min-w-0 flex-1 truncate text-xs text-slate-500">
          {`${rows.length === products.length ? products.length : `${rows.length}/${products.length}`} produk${scopeText} · umur < ${criteria.maxAgeMonths} bln · ${criteria.soldMetric === "total" ? "total" : "30 hari"} ≥ ${criteria.minSold} · komisi ${criteria.commissionInclusive ? "≥" : ">"} ${criteria.minCommission}%`}
        </span>
        <span className="shrink-0 text-xs font-medium text-orange-600">{formOpen ? "Sembunyikan" : "Tampilkan"}</span>
      </button>
      {formOpen && (
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="card-head">
            <h2>Tentang data</h2>
          </div>
          <div className="flex flex-col gap-2 p-4 text-sm text-slate-600">
            <p>
              <span className="font-medium text-slate-900">{products.length.toLocaleString("id-ID")} produk</span> dari portal affiliate
              {latestData > 0 && <>, diperbarui terakhir {formatDate(latestData)}</>}. Produk yang tidak ikut pembaruan terakhir tetap
              ditampilkan dengan tanggal datanya sendiri.
            </p>
            <p>
              Persentase komisi mengikuti data akun pengambil data; komisi di akun affiliate Anda bisa sedikit berbeda.
              Klik <span className="font-medium">Buka produk</span>, lalu buat link affiliate dari akun Anda sendiri.
            </p>
            <p className="text-xs text-slate-400">Pengaturan kriteria tersimpan otomatis ke akun Anda.</p>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Kriteria</h2>
            <button className="btn-ghost" onClick={() => setCriteria(DEFAULT_CRITERIA)}>
              Reset
            </button>
          </div>
          <div className="flex flex-col gap-4 p-4 text-sm">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-slate-600">Kategori</span>
              <select value={criteria.categoryId} onChange={(e) => setC("categoryId", e.target.value)} className="input">
                <option value="">Semua kategori ({products.length})</option>
                {categories.map(([id, n]) => (
                  <option key={id} value={id}>{categoryLabel(id)} ({n})</option>
                ))}
                {criteria.categoryId && !categories.some(([id]) => id === criteria.categoryId) && (
                  <option value={criteria.categoryId}>{categoryLabel(criteria.categoryId)} (0)</option>
                )}
              </select>
            </label>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">Sinyal</span>
                {selSignals.length > 0 && (
                  <button className="text-[11px] text-orange-600 hover:underline" onClick={() => setC("signals", [])}>
                    Semua
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SIGNAL_ORDER.filter((k) => signalCounts.has(k) || selSignals.includes(k)).map((k) => {
                  const on = selSignals.includes(k);
                  return (
                    <button
                      key={k}
                      onClick={() => toggleSignal(k)}
                      aria-pressed={on}
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium transition ${SIGNAL_STYLE[k]} ${
                        selSignals.length === 0 || on ? "" : "opacity-40"
                      } ${on ? "ring-2 ring-orange-400 ring-offset-1" : ""}`}
                    >
                      {k === "na" ? "Tak diketahui" : SIGNAL_LABELS[k]} ({signalCounts.get(k) ?? 0})
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] text-slate-400">
                {selSignals.length ? "Hanya sinyal terpilih yang ditampilkan." : "Klik untuk menyaring; tanpa pilihan = semua sinyal."}
              </span>
            </div>
            <Field label="Umur produk kurang dari" suffix="bulan">
              <input type="number" min={0} step={0.5} value={criteria.maxAgeMonths} onChange={(e) => setC("maxAgeMonths", +e.target.value)} className="input" />
            </Field>
            <Field label="Terjual minimal" suffix="pcs">
              <input type="number" min={0} step={50} value={criteria.minSold} onChange={(e) => setC("minSold", +e.target.value)} className="input" />
            </Field>
            <div className="-mt-2 flex gap-1 rounded-md bg-slate-100 p-1 text-xs">
              {(["total", "30d"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setC("soldMetric", m)}
                  className={`flex-1 rounded px-2 py-1 ${criteria.soldMetric === m ? "bg-white font-medium shadow-sm" : "text-slate-500"}`}
                >
                  {m === "total" ? "Total terjual" : "Terjual 30 hari"}
                </button>
              ))}
            </div>
            <Field label={`Komisi ${criteria.commissionInclusive ? "minimal" : "lebih dari"}`} suffix="%">
              <input type="number" min={0} step={0.5} value={criteria.minCommission} onChange={(e) => setC("minCommission", +e.target.value)} className="input" />
            </Field>
            <label className="-mt-2 flex items-center gap-2 text-xs text-slate-600">
              <input type="checkbox" checked={criteria.commissionInclusive} onChange={(e) => setC("commissionInclusive", e.target.checked)} className="accent-orange-500" />
              Termasuk yang sama persis ({criteria.minCommission}%)
            </label>
          </div>
        </div>
      </section>
      )}
      </div>

      {loadState.kind !== "ok" || products.length === 0 ? (
        <div className="card grid place-items-center px-6 py-16 text-center">
          {loadState.kind === "loading" ? (
            <div className="text-sm text-slate-500">Memuat data…</div>
          ) : loadState.kind === "err" ? (
            <div className="text-sm text-red-600">{loadState.text}</div>
          ) : (
            <>
              <div className="text-sm font-medium">Belum ada data</div>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                {isAdmin ? (
                  <>Unggah file hasil script di <Link href="/admin/data" className="text-orange-600 hover:underline">halaman Data</Link>.</>
                ) : (
                  "Data produk sedang disiapkan admin. Coba buka lagi nanti."
                )}
              </p>
            </>
          )}
        </div>
      ) : (
        <>
          {/* ===== KPI ===== */}
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Kpi label="Produk terbaca" value={stats.total.toString()} sub={`${stats.age} baru · ${stats.sold} laris · ${stats.commission} komisi tinggi`} />
            <Kpi label="Lolos semua kriteria" value={stats.pass.toString()} sub={`${stats.total ? ((stats.pass / stats.total) * 100).toFixed(0) : 0}% dari data`} accent />
            <Kpi label="Hampir lolos (2/3)" value={stats.near.toString()} sub="Perlu dicek manual" />
            <Kpi label="Rata-rata komisi per penjualan" value={rupiah(stats.avgPerSalePass)} sub={`produk lolos · rata-rata komisi semua produk ${stats.avgCommission.toFixed(1)}%`} />
          </section>

          {/* ===== FUNNEL + TOP ===== */}
          <section className="grid gap-4 lg:grid-cols-3">
            <div className="card">
              <div className="card-head">
                <h2>Saringan kriteria</h2>
              </div>
              <div className="flex flex-col gap-3 p-4">
                <Bar label={`Umur < ${criteria.maxAgeMonths} bulan`} n={stats.age} total={stats.total} />
                <Bar label={`Terjual ≥ ${criteria.minSold} (${criteria.soldMetric === "total" ? "total" : "30 hari"})`} n={stats.sold} total={stats.total} />
                <Bar label={`Komisi ${criteria.commissionInclusive ? "≥" : ">"} ${criteria.minCommission}%`} n={stats.commission} total={stats.total} />
                <Bar label="Lolos ketiganya" n={stats.pass} total={stats.total} strong />
              </div>
            </div>
            <div className="card lg:col-span-2">
              <div className="card-head">
                <h2>Kandidat teratas</h2>
                <span className="text-xs text-slate-400">diurutkan dari perkiraan komisi 30 hari</span>
              </div>
              {top.length === 0 ? (
                <div className="p-6 text-sm text-slate-500">Belum ada produk yang lolos semua kriteria. Coba longgarkan kriteria atau tambah data.</div>
              ) : (
                <div className="grid gap-3 p-4 sm:grid-cols-3">
                  {top.map((p, i) => (
                    <a key={p.id} href={p.productLink} target="_blank" rel="noreferrer" className="group flex flex-col rounded-lg border border-slate-200 p-3 hover:border-orange-300 hover:shadow-sm">
                      <div className="flex items-start gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={imageUrl(p.image)} alt="" className="h-14 w-14 shrink-0 rounded-md bg-slate-100 object-cover" loading="lazy" />
                        <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-semibold text-orange-700">#{i + 1}</span>
                      </div>
                      <div className="mt-2 line-clamp-2 text-xs font-medium group-hover:text-orange-600">{p.name}</div>
                      <div className="mt-auto grid grid-cols-2 gap-1 pt-3 text-[11px] text-slate-500">
                        <span>Komisi</span>
                        <span className="text-right font-medium text-slate-900">{p.commission}% · {rupiah(p.commissionPerSale)}</span>
                        <span>30 hari</span>
                        <span className="text-right font-medium text-slate-900">{p.sold30.toLocaleString("id-ID")} terjual</span>
                        <span>Potensi/bln*</span>
                        <span className="text-right font-semibold text-emerald-700">{rupiah(p.sold30 * p.commissionPerSale)}</span>
                      </div>
                    </a>
                  ))}
                </div>
              )}
              <p className="px-4 pb-3 text-[11px] text-slate-400">
                *Potensi = terjual 30 hari × komisi per penjualan. Ini nilai komisi seluruh pasar produk itu, bukan pendapatan Anda.
              </p>
            </div>
          </section>

          {/* ===== TABEL ===== */}
          <section className="card overflow-hidden">
            <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-3">
              <div className="flex gap-1 rounded-md bg-slate-100 p-1 text-xs">
                {(
                  [
                    ["lolos", `Lolos (${stats.pass})`],
                    ["hampir", `Hampir (${stats.near})`],
                    ["semua", `Semua (${stats.total})`],
                  ] as [Tab, string][]
                ).map(([k, l]) => (
                  <button key={k} onClick={() => { tableRef.current?.scrollTo({ top: 0 }); startTransition(() => setTab(k)); }} className={`rounded px-3 py-1 ${tab === k ? "bg-white font-medium shadow-sm" : "text-slate-500"}`}>
                    {l}
                  </button>
                ))}
              </div>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari produk / toko…" className="input max-w-xs flex-1" />
              {canExport && (
              <button
                className="btn ml-auto"
                onClick={exportCsv}
                disabled={exportRows.length === 0}
                title={isAdmin ? undefined : `Ekspor berisi produk yang lolos semua kriteria, maksimal ${exportLimit} baris.`}
              >
                {isAdmin ? "Export CSV" : `Export CSV (lolos, maks. ${exportLimit})`}
              </button>
              )}
            </div>
            {/* Tabel punya area scroll sendiri agar baris judul kolom bisa menempel (sticky) di atas. */}
            <div ref={tableRef} className="max-h-[calc(100vh-7rem)] overflow-auto">
              <table className="w-full min-w-[1100px] text-sm">
                <thead className="sticky top-0 z-10 bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500 shadow-[inset_0_-1px_0_var(--color-slate-200)]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Produk</th>
                    <Th k="score" sort={sort} onSort={toggleSort}>Kriteria</Th>
                    <Th k="ageMonths" sort={sort} onSort={toggleSort}>Umur</Th>
                    <Th k="sold30" sort={sort} onSort={toggleSort}>30 hari</Th>
                    <Th k="soldTotal" sort={sort} onSort={toggleSort}>Total</Th>
                    <Th k="momentum" sort={sort} onSort={toggleSort}>Momentum</Th>
                    <Th k="accel" sort={sort} onSort={toggleSort}>Sinyal</Th>
                    <Th k="price" sort={sort} onSort={toggleSort}>Harga</Th>
                    <Th k="commission" sort={sort} onSort={toggleSort}>Komisi</Th>
                    <Th k="commissionPerSale" sort={sort} onSort={toggleSort}>Rp/penjualan</Th>
                    <Th k="rating" sort={sort} onSort={toggleSort}>Rating</Th>
                    <th className="px-4 py-2.5 font-medium" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageRows.map((r) => (
                    <tr key={r.id} className="align-top hover:bg-slate-50/70">
                      <td className="max-w-[320px] px-4 py-3">
                        <div className="flex gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={imageUrl(r.image)} alt="" className="h-11 w-11 shrink-0 rounded-md bg-slate-100 object-cover" loading="lazy" />
                          <div className="min-w-0">
                            <a href={r.productLink} target="_blank" rel="noreferrer" className="line-clamp-2 text-[13px] font-medium leading-snug hover:text-orange-600" title={r.name}>
                              {r.name}
                            </a>
                            <div className="mt-0.5 truncate text-[11px] text-slate-500">
                              {r.shopName}
                              {r.shopLocation && ` · ${r.shopLocation}`}
                              {r.official && <span className="ml-1 rounded bg-red-50 px-1 text-red-600">Mall</span>}
                            </div>
                            {r.dataAt != null && latestData - r.dataAt > 2 * DAY_SEC && (
                              <div className="mt-0.5 text-[11px] text-amber-700">data per {formatDate(r.dataAt)}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex gap-1">
                          <Chip ok={r.check.age} title="Umur">U</Chip>
                          <Chip ok={r.check.sold} title="Terjual">T</Chip>
                          <Chip ok={r.check.commission} title="Komisi">K</Chip>
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className={r.check.age ? "font-medium text-emerald-700" : ""}>{r.ageMonths.toFixed(1)} bln</div>
                        <div className="text-[11px] text-slate-400">{formatDate(r.createdAt)}</div>
                      </td>
                      <td className="px-3 py-3 tabular-nums">{r.sold30.toLocaleString("id-ID")}</td>
                      <td className="px-3 py-3 tabular-nums">
                        <span className={r.check.sold ? "font-medium text-emerald-700" : ""}>{compact(r.soldTotal)}</span>
                        {r.soldTotalText.includes("+") && <span className="text-slate-400">+</span>}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full rounded-full bg-orange-400" style={{ width: `${r.momentum * 100}%` }} />
                          </div>
                          <span className="text-[11px] tabular-nums text-slate-500" title={r.soldTotal >= SOLD_CAP ? "Total terjual dibatasi Shopee di 10rb+, jadi momentum sebenarnya lebih kecil." : undefined}>
                            {r.soldTotal >= SOLD_CAP ? "≤" : ""}{Math.round(r.momentum * 100)}%
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap" title={r.signal.note}>
                        <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${SIGNAL_STYLE[r.signal.key]}`}>{r.signal.label}</span>
                        {r.signal.accelText && <div className="mt-0.5 text-[11px] tabular-nums text-slate-400">{r.signal.accelText}</div>}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap tabular-nums">
                        <div>{rupiah(r.price)}</div>
                        {r.priceBefore > r.price && <div className="text-[11px] text-slate-400 line-through">{rupiah(r.priceBefore)}</div>}
                      </td>
                      <td className={`px-3 py-3 tabular-nums ${r.check.commission ? "font-medium text-emerald-700" : ""}`}>{r.commission}%</td>
                      <td className="px-3 py-3 whitespace-nowrap tabular-nums font-medium">{rupiah(r.commissionPerSale)}</td>
                      <td className="px-3 py-3 whitespace-nowrap tabular-nums">
                        ★ {r.rating.toFixed(2)}
                        <div className="text-[11px] text-slate-400">{compact(r.ratingCount)} ulasan</div>
                      </td>
                      <td className="px-4 py-3">
                        {r.productLink && (
                          <a href={r.productLink} target="_blank" rel="noreferrer" className="btn-ghost whitespace-nowrap">
                            Buka produk
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                  {shownN < visible.length && (
                    <tr ref={moreRef}>
                      <td colSpan={12} className="px-4 py-4 text-center text-xs text-slate-400">
                        Menampilkan {shownN} dari {visible.length} produk… scroll untuk memuat lagi
                      </td>
                    </tr>
                  )}
                  {visible.length === 0 && (
                    <tr>
                      <td colSpan={12} className="px-4 py-10 text-center text-sm text-slate-500">
                        Tidak ada produk di tab ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="border-t border-slate-200 px-4 py-2.5 text-[11px] text-slate-400">
              Momentum = terjual 30 hari ÷ total terjual. Makin tinggi, makin besar porsi penjualan yang terjadi bulan ini. Sinyal = terjual 30 hari dibanding rata-rata per bulan sejak produk dibuat (×2 = dua kali lebih laris dari biasanya). Angka Shopee dibulatkan (mis. 6RB+) dan total dibatasi di 10RB+, jadi sinyal dihitung sebagai rentang; produk dengan total 10RB+ ditandai “Laris lama”. Arahkan kursor ke sinyal untuk detailnya. U/T/K = Umur / Terjual / Komisi.
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function Field({ label, suffix, children }: { label: string; suffix: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-slate-600">{label}</span>
      <div className="flex items-center gap-2">
        {children}
        <span className="w-10 text-xs text-slate-400">{suffix}</span>
      </div>
    </label>
  );
}

function Kpi({ label, value, sub, accent }: { label: string; value: string; sub: string; accent?: boolean }) {
  return (
    <div className={`card p-4 ${accent ? "border-orange-200 bg-orange-50/60" : ""}`}>
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${accent ? "text-orange-600" : ""}`}>{value}</div>
      <div className="mt-1 text-[11px] text-slate-400">{sub}</div>
    </div>
  );
}

function Bar({ label, n, total, strong }: { label: string; n: number; total: number; strong?: boolean }) {
  const pct = total ? (n / total) * 100 : 0;
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span className={strong ? "font-medium" : "text-slate-600"}>{label}</span>
        <span className="tabular-nums text-slate-500">
          {n}/{total}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${strong ? "bg-orange-500" : "bg-slate-400"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Chip({ ok, title, children }: { ok: boolean; title: string; children: React.ReactNode }) {
  return (
    <span
      title={`${title}: ${ok ? "lolos" : "tidak lolos"}`}
      className={`grid h-6 w-6 place-items-center rounded text-[11px] font-semibold ${
        ok ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-400"
      }`}
    >
      {children}
    </span>
  );
}

function Th({ k, sort, onSort, children }: { k: SortKey; sort: { key: SortKey; dir: number }; onSort: (k: SortKey) => void; children: React.ReactNode }) {
  const active = sort.key === k;
  return (
    <th className="px-3 py-2.5 font-medium">
      <button onClick={() => onSort(k)} className={`inline-flex items-center gap-1 uppercase ${active ? "text-slate-900" : ""}`}>
        {children}
        <span className="text-[9px]">{active ? (sort.dir === 1 ? "▲" : "▼") : "↕"}</span>
      </button>
    </th>
  );
}
