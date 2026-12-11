// Landing page publik. Pengunjung yang belum login dan membuka "/" diarahkan ke sini oleh proxy.ts (rewrite, URL tetap "/").
import type { Metadata } from "next";
import Link from "next/link";
import { Montserrat } from "next/font/google";
import { config, waLink } from "@/lib/config";

const font = Montserrat({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: `${config.appName} — Riset Produk Affiliate yang Siap Laris`,
  description: "Saring ribuan produk affiliate: yang masih baru, sedang laris, dan komisinya tinggi. Lengkap dengan sinyal naik daun atau lewat tren.",
};

const ic = {
  check: "M20 6 9 17l-5-5",
  filter: "M3 5h18l-7 8v6l-4 2v-8z",
  bolt: "M13 2 4 14h7l-1 8 9-12h-7z",
  clock: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  coin: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  download: "M12 3v12M7 10l5 5 5-5M5 21h14",
  lock: "M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4",
  refresh: "M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5",
  chat: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z",
  arrow: "M5 12h14M13 6l6 6-6 6",
};

function Icon({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

function Eyebrow({ children, light }: { children: React.ReactNode; light?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold ${light ? "bg-white/15 text-white" : "bg-brand-50 text-brand-700"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${light ? "bg-white" : "bg-brand-600"}`} />
      {children}
    </span>
  );
}

function SectionHead({ eyebrow, title, sub }: { eyebrow: string; title: React.ReactNode; sub: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-4 text-3xl font-bold leading-tight text-ink sm:text-4xl">{title}</h2>
      <p className="mt-4 text-base leading-relaxed text-slate-600">{sub}</p>
      <span className="mx-auto mt-6 block h-1.5 w-14 rounded-full bg-brand-600" />
    </div>
  );
}

// Contoh tampilan (bukan data asli) untuk kartu di hero.
const SAMPLE = [
  { name: "Botol minum lipat 600 ml", sold: "1,2rb", com: "12%", sig: "Naik daun", cls: "bg-emerald-500 text-white" },
  { name: "Rak sepatu susun 5 tingkat", sold: "870", com: "10%", sig: "Naik", cls: "bg-emerald-100 text-emerald-800" },
  { name: "Lampu tidur sensor gerak", sold: "540", com: "9%", sig: "Stabil", cls: "bg-slate-100 text-slate-700" },
];

const PROBLEMS = [
  { icon: ic.clock, title: "Berjam-jam scroll katalog", text: "Ribuan produk, tapi yang benar-benar layak dipromosikan cuma segelintir. Waktu habis untuk memilih, bukan membuat konten." },
  { icon: ic.chart, title: "Telat ikut tren", text: "Saat produk sudah ramai dibahas, persaingan sudah padat. Yang menang adalah yang menemukannya lebih dulu." },
  { icon: ic.coin, title: "Laris tapi komisinya tipis", text: "Produk laku keras belum tentu menguntungkan. Komisi kecil membuat kerja keras konten terasa sia-sia." },
];

const FEATURES = [
  { icon: ic.filter, title: "Saringan 3 kriteria", text: "Atur sendiri: umur produk maksimal, minimal terjual (total atau 30 hari), dan minimal komisi. Produk yang lolos ketiganya langsung terlihat." },
  { icon: ic.bolt, title: "Sinyal momentum", text: "Tiap produk diberi label Naik daun, Naik, Stabil, Melambat, atau Lewat tren, dihitung dari penjualan 30 hari dibanding rata-rata sejak produk dibuat." },
  { icon: ic.chart, title: "Ringkasan sekali lihat", text: "Berapa produk terbaca, berapa yang lolos, yang hampir lolos, dan rata-rata komisi per penjualan, semuanya di atas dashboard." },
  { icon: ic.refresh, title: "Data diperbarui admin", text: "Tidak perlu install apa pun atau mengambil data sendiri. Admin memperbarui data produk secara berkala, Anda tinggal buka dan saring." },
  { icon: ic.download, title: "Ekspor ke CSV", text: "Simpan daftar produk yang lolos ke file CSV untuk dicatat, dibagi ke tim, atau dijadwalkan kontennya." },
  { icon: ic.lock, title: "Kriteria tersimpan per akun", text: "Setelan saringan Anda tersimpan otomatis. Login kapan saja, dashboard langsung siap dengan kriteria terakhir." },
];

const STEPS = [
  { title: "Chat admin", text: "Klik tombol WhatsApp dan sampaikan ingin berlangganan." },
  { title: "Transfer", text: "Bayar sesuai paket. Admin mengirim detail pembayaran." },
  { title: "Akun dibuat", text: "Admin membuat akun dan mengirim email serta password." },
  { title: "Mulai riset", text: "Login, atur kriteria, dan temukan produk yang siap laris." },
];

const PLAN_POINTS = [
  "Akses penuh dashboard riset produk",
  "Saringan umur, terjual, dan komisi",
  "Sinyal momentum di setiap produk",
  "Data diperbarui berkala oleh admin",
  "Ekspor daftar produk lolos ke CSV",
  "Bantuan admin lewat WhatsApp",
];

const FAQ = [
  { q: "Apakah perlu install aplikasi atau ekstensi?", a: "Tidak. Semuanya berjalan di browser, di HP maupun laptop. Cukup login dengan akun yang dibuat admin." },
  { q: "Dari mana data produknya?", a: "Admin mengambil dan memperbarui data produk affiliate secara berkala, lalu mengunggahnya ke dashboard. Pelanggan tinggal melihat dan menyaring." },
  { q: "Apa arti sinyal Naik daun, Stabil, atau Lewat tren?", a: "Sinyal membandingkan penjualan 30 hari terakhir dengan rata-rata penjualan per bulan sejak produk dibuat. Kalau bulan ini jauh lebih laris dari biasanya, produk sedang naik daun. Kalau jauh lebih sepi, produk mulai lewat tren." },
  { q: "Bisakah satu akun dipakai bersama?", a: "Satu akun hanya bisa aktif di satu perangkat. Login di perangkat baru otomatis mengeluarkan perangkat sebelumnya." },
  { q: "Bagaimana kalau masa langganan habis?", a: "Dashboard terkunci sampai diperpanjang. Akun dan setelan kriteria Anda tetap tersimpan, jadi setelah perpanjangan semuanya kembali seperti semula." },
];

export default function Landing() {
  const app = config.appName;
  const wa = waLink(`Halo, saya ingin berlangganan ${app}.`);
  const waAsk = waLink(`Halo, saya ingin bertanya tentang ${app}.`);
  const cta = wa || "/login";
  const ext = wa ? { target: "_blank", rel: "noreferrer" } : {};
  const initial = app.trim().charAt(0).toUpperCase() || "R";

  return (
    <div className={`${font.className} bg-white text-ink`}>
      {/* Navbar */}
      <header className="sticky top-0 z-50 border-b border-slate-100 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:h-20 sm:px-6">
          <a href="#" className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-brand-600 font-bold text-white shadow-lg shadow-brand-600/30">{initial}</span>
            <span className="text-lg font-bold">{app}</span>
          </a>
          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a href="#fitur" className="hover:text-brand-600">Fitur</a>
            <a href="#cara-kerja" className="hover:text-brand-600">Cara Kerja</a>
            <a href="#harga" className="hover:text-brand-600">Harga</a>
            <a href="#faq" className="hover:text-brand-600">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="rounded-full px-4 py-2 text-sm font-semibold text-slate-700 hover:text-brand-600">Masuk</Link>
            <a href={cta} {...ext} className="hidden rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/30 hover:bg-brand-700 sm:inline-flex">
              Langganan
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-50 via-white to-white">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-200/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-80 w-80 rounded-full bg-brand-200/30 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <div>
            <Eyebrow>Alat riset untuk affiliate marketer</Eyebrow>
            <h1 className="mt-6 text-4xl font-bold leading-[1.15] sm:text-5xl lg:text-[3.4rem]">
              Temukan produk yang{" "}
              <span className="whitespace-nowrap text-brand-600 underline decoration-brand-200 decoration-[5px] underline-offset-[10px]">siap laris</span>{" "}
              sebelum ramai.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              {app} menyaring ribuan produk affiliate dan menunjukkan mana yang masih baru, sedang naik, dan komisinya tinggi. Anda fokus bikin konten, bukan scroll katalog.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href={cta} {...ext} className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/30 hover:bg-brand-700">
                Langganan sekarang <Icon d={ic.arrow} className="h-4 w-4" />
              </a>
              <a href="#fitur" className="inline-flex items-center rounded-full border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 hover:border-brand-300 hover:text-brand-700">
                Lihat fitur
              </a>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
              {["Tanpa install", "Data diperbarui berkala", config.priceText ? `Mulai ${config.priceText}` : "Bayar per bulan"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-100 text-emerald-600"><Icon d={ic.check} className="h-3 w-3" /></span>
                  {t}
                </li>
              ))}
            </ul>
          </div>

          {/* Kartu contoh tampilan */}
          <div className="relative">
            <div className="rounded-[2rem] bg-gradient-to-br from-slate-800 to-slate-900 p-6 text-white shadow-2xl shadow-slate-900/25 sm:p-8">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-slate-400">Hasil saringan</p>
                  <p className="mt-1 text-2xl font-semibold">Produk lolos kriteria</p>
                </div>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">Contoh tampilan</span>
              </div>
              <div className="mt-6 flex h-24 items-end gap-2.5">
                {[30, 45, 38, 60, 52, 75, 90].map((h, i) => (
                  <span key={i} className={`flex-1 rounded-t-lg ${i === 6 ? "bg-brand-600" : "bg-white/15"}`} style={{ height: `${h}%` }} />
                ))}
              </div>
              <div className="mt-6 space-y-2.5">
                {SAMPLE.map((p) => (
                  <div key={p.name} className="flex items-center gap-3 rounded-2xl bg-white p-3 text-ink">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon d={ic.chart} className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.sold} terjual · komisi {p.com}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${p.cls}`}>{p.sig}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="absolute -bottom-6 -left-4 hidden rounded-2xl bg-white p-4 shadow-xl ring-1 ring-slate-100 sm:block">
              <p className="text-xs text-slate-500">Lolos 3 kriteria</p>
              <p className="mt-0.5 flex items-center gap-2 text-sm font-semibold">
                <span className="rounded bg-emerald-100 px-1.5 text-[11px] text-emerald-700">U</span>
                <span className="rounded bg-emerald-100 px-1.5 text-[11px] text-emerald-700">T</span>
                <span className="rounded bg-emerald-100 px-1.5 text-[11px] text-emerald-700">K</span>
                Umur · Terjual · Komisi
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Masalah */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHead eyebrow="Kenapa perlu" title="Riset produk manual itu melelahkan" sub="Tiga masalah yang paling sering dialami affiliate saat memilih produk untuk dipromosikan." />
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {PROBLEMS.map((p) => (
              <div key={p.title} className="rounded-3xl border border-slate-100 bg-white p-7 shadow-card transition hover:border-brand-200 hover:shadow-soft">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-500"><Icon d={p.icon} /></span>
                <h3 className="mt-5 text-lg font-semibold">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{p.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Fitur */}
      <section id="fitur" className="scroll-mt-20 bg-slate-50 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHead eyebrow="Fitur" title={<>Semua yang Anda butuhkan untuk <span className="text-brand-600">memilih produk</span></>} sub="Dari ribuan produk ke daftar pendek yang layak dipromosikan, dalam hitungan detik." />
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-3xl bg-white p-7 shadow-card ring-1 ring-slate-100 transition hover:shadow-soft hover:ring-brand-200">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Icon d={f.icon} /></span>
                <h3 className="mt-5 text-lg font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Cara kerja */}
      <section id="cara-kerja" className="scroll-mt-20 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHead eyebrow="Cara Kerja" title="Mulai dalam 4 langkah" sub="Tanpa formulir panjang. Semua lewat WhatsApp, akun siap dipakai di hari yang sama." />
          <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative rounded-3xl border border-slate-100 bg-white p-7 shadow-card">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white shadow-lg shadow-brand-600/30">{i + 1}</span>
                <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Harga */}
      <section id="harga" className="scroll-mt-20 bg-slate-50 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHead eyebrow="Harga" title="Satu paket, semua fitur" sub="Tanpa biaya tersembunyi. Perpanjang kapan saja, setelan Anda tetap tersimpan." />
          <div className="mx-auto mt-12 max-w-md rounded-[2rem] bg-white p-8 shadow-soft ring-2 ring-brand-600">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Langganan {app}</h3>
              <span className="rounded-full bg-accent-500 px-3 py-1 text-[11px] font-semibold text-white shadow-lg shadow-accent-500/30">Semua fitur</span>
            </div>
            {config.priceText && config.priceOldText && (
              <p className="mt-6 flex items-center gap-2">
                <span className="text-lg font-semibold text-slate-400 line-through decoration-2 decoration-rose-500">{config.priceOldText}</span>
                <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600">Harga promo</span>
              </p>
            )}
            <p className={`${config.priceText && config.priceOldText ? "mt-1" : "mt-6"} text-4xl font-bold text-ink`}>{config.priceText || "Hubungi admin"}</p>
            <p className="mt-1 text-sm text-slate-500">{config.priceText ? "Bayar per periode, tanpa kontrak." : "Tanyakan harga terbaru lewat WhatsApp."}</p>
            <ul className="mt-8 space-y-3">
              {PLAN_POINTS.map((t) => (
                <li key={t} className="flex items-start gap-3 text-sm text-slate-700">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600"><Icon d={ic.check} className="h-3 w-3" /></span>
                  {t}
                </li>
              ))}
            </ul>
            <a href={cta} {...ext} className="mt-8 flex w-full items-center justify-center gap-2 rounded-full bg-brand-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/30 hover:bg-brand-700">
              Langganan lewat WhatsApp <Icon d={ic.arrow} className="h-4 w-4" />
            </a>
            <p className="mt-4 text-center text-xs text-slate-500">
              Sudah punya akun? <Link href="/login" className="font-semibold text-brand-600 hover:underline">Masuk di sini</Link>
            </p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <SectionHead eyebrow="FAQ" title="Pertanyaan yang sering diajukan" sub="Belum menemukan jawabannya? Tanyakan langsung ke admin lewat WhatsApp." />
          <div className="mt-12 space-y-3">
            {FAQ.map((f) => (
              <details key={f.q} className="group rounded-2xl border border-slate-200 bg-white px-6 py-5 open:border-brand-200 open:shadow-card">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600 transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA akhir */}
      <section className="px-4 pb-20 sm:px-6">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-600 to-brand-800 px-6 py-14 text-center text-white sm:px-12">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <Eyebrow light>Mulai hari ini</Eyebrow>
          <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-bold leading-tight sm:text-4xl">Berhenti menebak. Promosikan produk yang datanya sudah bicara.</h2>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={cta} {...ext} className="inline-flex items-center gap-2 rounded-full bg-accent-500 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-accent-500/30 hover:bg-accent-400">
              Langganan sekarang <Icon d={ic.arrow} className="h-4 w-4" />
            </a>
            <Link href="/login" className="inline-flex items-center rounded-full bg-white/15 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/25">
              Masuk
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-100 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-600 text-sm font-bold text-white">{initial}</span>
            <span>
              © {new Date().getFullYear()} {app}. Alat riset produk affiliate.
            </span>
          </div>
          <p className="text-xs text-slate-400">{app} adalah alat independen dan tidak berafiliasi dengan marketplace mana pun.</p>
        </div>
      </footer>

      {/* Tombol WhatsApp melayang */}
      {waAsk && (
        <a
          href={waAsk}
          target="_blank"
          rel="noreferrer"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-3 text-sm font-semibold text-white shadow-xl shadow-emerald-500/30 hover:bg-emerald-600"
        >
          <Icon d={ic.chat} /> Chat admin
        </a>
      )}
    </div>
  );
}
