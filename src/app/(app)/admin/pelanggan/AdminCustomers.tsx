"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { rupiah } from "@/lib/shopee";

type Customer = {
  id: number;
  email: string;
  name: string;
  phone: string;
  activeUntil: string | null;
  disabled: boolean;
  active: boolean;
  createdAt: string;
};
type Payment = { id: number; userId: number; amount: number; daysAdded: number; method: string; note: string; createdAt: string };

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
const daysLeft = (iso: string | null) => (iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000) : null);

/** Password sementara acak, mudah dibacakan (tanpa huruf yang mirip seperti l/1, O/0). */
function tempPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const buf = new Uint32Array(10);
  crypto.getRandomValues(buf);
  return [...buf].map((n) => chars[n % chars.length]).join("");
}

type PayForm = { days: string; amount: string; method: string; note: string };
const emptyPay: PayForm = { days: "30", amount: "", method: "Transfer", note: "" };

export default function AdminCustomers() {
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<number | null>(null); // pelanggan yang panelnya terbuka
  const [showCreate, setShowCreate] = useState(false);
  const [loadedAt, setLoadedAt] = useState(0); // waktu data dimuat, untuk hitungan 30 hari

  const refresh = useCallback(
    () =>
      api<{ customers: Customer[]; payments: Payment[] }>("/api/admin/customers").then(
        (d) => {
          setCustomers(d.customers);
          setPayments(d.payments);
          setLoadedAt(Date.now());
        },
        (e) => setMsg({ ok: false, text: (e as Error).message }),
      ),
    [],
  );
  useEffect(() => { refresh(); }, [refresh]);

  const visible = useMemo(() => {
    const n = q.toLowerCase().trim();
    return (customers ?? []).filter((c) => !n || c.email.includes(n) || c.name.toLowerCase().includes(n) || c.phone.includes(n));
  }, [customers, q]);

  const stats = useMemo(() => {
    const list = customers ?? [];
    const month = payments.filter((p) => loadedAt - new Date(p.createdAt).getTime() < 30 * 86_400_000);
    return {
      active: list.filter((c) => c.active).length,
      soon: list.filter((c) => c.active && (daysLeft(c.activeUntil) ?? 99) <= 3).length,
      expired: list.filter((c) => !c.active).length,
      revenue30: month.reduce((s, p) => s + p.amount, 0),
    };
  }, [customers, payments, loadedAt]);

  async function act(fn: () => Promise<string>) {
    setMsg(null);
    try {
      setMsg({ ok: true, text: await fn() });
      await refresh();
      return true;
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
      return false;
    }
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1">
          <h1 className="text-xl font-semibold tracking-tight">Pelanggan</h1>
          <p className="mt-1 text-sm text-slate-500">Buat akun setelah pelanggan membayar, perpanjang sewa, dan lihat riwayat pembayaran.</p>
        </div>
        <button className="btn-primary" onClick={() => setShowCreate((s) => !s)}>
          {showCreate ? "Tutup" : "Buat akun"}
        </button>
      </div>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Aktif" value={String(stats.active)} />
        <Kpi label="Berakhir ≤ 3 hari" value={String(stats.soon)} warn={stats.soon > 0} />
        <Kpi label="Habis / nonaktif" value={String(stats.expired)} />
        <Kpi label="Pemasukan 30 hari" value={rupiah(stats.revenue30)} />
      </section>

      {msg && <div className={`rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg.text}</div>}

      {showCreate && (
        <CreateForm
          onCreate={async (body) => {
            const ok = await act(async () => {
              await api("/api/admin/customers", { method: "POST", body: JSON.stringify(body) });
              return `Akun ${body.email} dibuat. Kirim email dan password sementara ini ke pelanggan: ${body.password}`;
            });
            if (ok) setShowCreate(false);
          }}
        />
      )}

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold">Daftar pelanggan</h2>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari email / nama / HP…" className="input ml-auto max-w-xs" />
        </div>
        <div className="overflow-auto">
          <table className="w-full min-w-[800px] text-sm">
            <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Pelanggan</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Berlaku sampai</th>
                <th className="px-3 py-2.5 font-medium">Dibuat</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map((c) => {
                const left = daysLeft(c.activeUntil);
                return (
                  <Fragment key={c.id}>
                    <tr className="align-top">
                      <td className="px-4 py-3">
                        <div className="font-medium">{c.email}</div>
                        <div className="text-[11px] text-slate-500">{[c.name, c.phone].filter(Boolean).join(" · ") || "-"}</div>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            c.disabled ? "bg-slate-200 text-slate-600" : c.active ? (left! <= 3 ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800") : "bg-red-100 text-red-700"
                          }`}
                        >
                          {c.disabled ? "Nonaktif" : c.active ? `Aktif · ${left} hari` : "Habis"}
                        </span>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">{c.activeUntil ? fmtDate(c.activeUntil) : "-"}</td>
                      <td className="px-3 py-3 whitespace-nowrap text-slate-500">{fmtDate(c.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <button className="btn" onClick={() => setOpen(open === c.id ? null : c.id)}>
                          {open === c.id ? "Tutup" : "Kelola"}
                        </button>
                      </td>
                    </tr>
                    {open === c.id && (
                      <tr className="bg-slate-50/60">
                        <td colSpan={5} className="px-4 py-4">
                          <Manage
                            c={c}
                            payments={payments.filter((p) => p.userId === c.id)}
                            onExtend={(p) =>
                              act(async () => {
                                const d = await api<{ activeUntil: string }>(`/api/admin/customers/${c.id}`, {
                                  method: "POST",
                                  body: JSON.stringify({ days: +p.days, amount: +p.amount || 0, method: p.method, note: p.note }),
                                });
                                return `${c.email} diperpanjang ${p.days} hari, sampai ${fmtDate(d.activeUntil)}.`;
                              })
                            }
                            onPatch={(body, done) =>
                              act(async () => {
                                await api(`/api/admin/customers/${c.id}`, { method: "PATCH", body: JSON.stringify(body) });
                                return done;
                              })
                            }
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
              {customers && visible.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    {customers.length ? "Tidak ada yang cocok." : "Belum ada pelanggan."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function CreateForm({ onCreate }: { onCreate: (b: Record<string, string | number> & { email: string; password: string }) => Promise<void> }) {
  const [f, setF] = useState({ email: "", name: "", phone: "", password: tempPassword(), ...emptyPay });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <form
      className="card"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await onCreate({ ...f, days: +f.days || 0, amount: +f.amount || 0 });
        setBusy(false);
      }}
    >
      <div className="card-head">
        <h2>Buat akun pelanggan</h2>
      </div>
      <div className="grid gap-3 p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <In label="Email" required type="email" value={f.email} onChange={set("email")} />
        <In label="Nama" value={f.name} onChange={set("name")} />
        <In label="No. WhatsApp" value={f.phone} onChange={set("phone")} />
        <In label="Password sementara" required minLength={8} value={f.password} onChange={set("password")} />
        <In label="Masa sewa awal (hari, 0 = belum bayar)" type="number" min={0} value={f.days} onChange={set("days")} />
        <In label="Nominal dibayar (Rp)" type="number" min={0} value={f.amount} onChange={set("amount")} />
        <In label="Metode" value={f.method} onChange={set("method")} />
        <In label="Catatan" value={f.note} onChange={set("note")} />
      </div>
      <div className="px-4 pb-4">
        <button className="btn-primary" disabled={busy}>{busy ? "Membuat…" : "Buat akun"}</button>
      </div>
    </form>
  );
}

function Manage({
  c,
  payments,
  onExtend,
  onPatch,
}: {
  c: Customer;
  payments: Payment[];
  onExtend: (p: PayForm) => Promise<boolean>;
  onPatch: (body: object, done: string) => Promise<boolean>;
}) {
  const [p, setP] = useState<PayForm>(emptyPay);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    await fn();
    setBusy(false);
  };
  const set = (k: keyof PayForm) => (e: React.ChangeEvent<HTMLInputElement>) => setP({ ...p, [k]: e.target.value });

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="flex flex-col gap-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Perpanjang sewa</div>
        <div className="grid gap-2 text-sm sm:grid-cols-2">
          <In label="Tambah hari" type="number" min={1} value={p.days} onChange={set("days")} />
          <In label="Nominal (Rp)" type="number" min={0} value={p.amount} onChange={set("amount")} />
          <In label="Metode" value={p.method} onChange={set("method")} />
          <In label="Catatan" value={p.note} onChange={set("note")} />
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" disabled={busy || !(+p.days > 0)} onClick={() => run(async () => { if (await onExtend(p)) setP(emptyPay); })}>
            Perpanjang +{p.days || 0} hari
          </button>
          <button
            className="btn"
            disabled={busy}
            onClick={() => {
              const pw = tempPassword();
              if (confirm(`Reset password ${c.email} menjadi "${pw}"? Pelanggan akan keluar dari perangkatnya.`)) {
                run(() => onPatch({ password: pw }, `Password ${c.email} direset menjadi: ${pw}`));
              }
            }}
          >
            Reset password
          </button>
          <button
            className={`btn ${c.disabled ? "" : "text-red-600"}`}
            disabled={busy}
            onClick={() => {
              if (c.disabled || confirm(`Nonaktifkan ${c.email}? Pelanggan langsung keluar dan tidak bisa membuka data.`)) {
                run(() => onPatch({ disabled: !c.disabled }, `${c.email} ${c.disabled ? "diaktifkan kembali" : "dinonaktifkan"}.`));
              }
            }}
          >
            {c.disabled ? "Aktifkan kembali" : "Nonaktifkan"}
          </button>
        </div>
        <p className="text-[11px] text-slate-400">Perpanjangan dihitung dari tanggal berakhir, atau dari hari ini bila sewa sudah habis.</p>
      </div>
      <div className="flex flex-col gap-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Riwayat pembayaran</div>
        {payments.length === 0 ? (
          <div className="text-sm text-slate-400">Belum ada pembayaran.</div>
        ) : (
          <table className="w-full text-xs">
            <tbody className="divide-y divide-slate-200">
              {payments.map((x) => (
                <tr key={x.id}>
                  <td className="py-1.5 pr-2 whitespace-nowrap text-slate-500">{fmtDate(x.createdAt)}</td>
                  <td className="py-1.5 pr-2 whitespace-nowrap">+{x.daysAdded} hari</td>
                  <td className="py-1.5 pr-2 whitespace-nowrap tabular-nums">{rupiah(x.amount)}</td>
                  <td className="py-1.5 text-slate-500">{[x.method, x.note].filter(Boolean).join(" · ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function In({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] font-medium text-slate-600">{label}</span>
      <input {...props} className="input" />
    </label>
  );
}

function Kpi({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className={`card p-4 ${warn ? "border-amber-200 bg-amber-50/60" : ""}`}>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}
