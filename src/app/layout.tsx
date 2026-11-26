import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SideNav, TopNav } from "@/components/Nav";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Shopee Radar — Riset Produk Affiliate",
  description: "Tempel payload Shopee Affiliate, saring produk baru, laris, dan komisi tinggi.",
};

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
            <SideNav />
            <div className="mt-auto border-t border-slate-800 px-5 py-4 text-[11px] leading-relaxed text-slate-500">
              Data riset diproses di browser Anda. Buat Video memakai server lokal untuk suara dan render.
            </div>
          </aside>

          {/* Main */}
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
              <div className="grid h-7 w-7 place-items-center rounded-md bg-orange-500 text-sm font-bold text-white lg:hidden">S</div>
              <TopNav />
            </header>
            <main className="flex-1 px-4 py-6 sm:px-6">{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
