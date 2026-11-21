import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Shopee Radar — Riset Produk Affiliate",
  description: "Tempel payload Shopee Affiliate, saring produk baru, laris, dan komisi tinggi.",
};

const nav = [
  { label: "Riset Produk", icon: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z", active: true },
  { label: "Shortlist", icon: "M5 3h14v18l-7-4-7 4z", soon: true },
  { label: "Konten", icon: "M4 5h16v11H4zM8 20h8M12 16v4", soon: true },
  { label: "Performa", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2", soon: true },
];

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <div className="flex min-h-screen">
          {/* Sidebar */}
          <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-slate-900 text-slate-300 lg:flex">
            <div className="flex items-center gap-2.5 px-5 py-5">
              <div className="grid h-8 w-8 place-items-center rounded-lg bg-orange-500 font-bold text-white">S</div>
              <div>
                <div className="text-sm font-semibold text-white">Shopee Radar</div>
                <div className="text-[11px] text-slate-400">Riset affiliate</div>
              </div>
            </div>
            <div className="px-5 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Menu</div>
            <nav className="flex flex-col gap-0.5 px-3">
              {nav.map((n) => (
                <div
                  key={n.label}
                  className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm ${
                    n.active ? "bg-slate-800 text-white" : "text-slate-400"
                  }`}
                >
                  <Icon d={n.icon} />
                  <span className="flex-1">{n.label}</span>
                  {n.soon && <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-500">segera</span>}
                </div>
              ))}
            </nav>
            <div className="mt-auto border-t border-slate-800 px-5 py-4 text-[11px] leading-relaxed text-slate-500">
              Data diproses di browser Anda. Tidak ada yang dikirim ke server.
            </div>
          </aside>

          {/* Main */}
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
              <div className="grid h-7 w-7 place-items-center rounded-md bg-orange-500 text-sm font-bold text-white lg:hidden">S</div>
              <div className="text-sm text-slate-500">
                Dashboard <span className="mx-1.5 text-slate-300">/</span>
                <span className="font-medium text-slate-900">Riset Produk</span>
              </div>
            </header>
            <main className="flex-1 px-4 py-6 sm:px-6">{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
