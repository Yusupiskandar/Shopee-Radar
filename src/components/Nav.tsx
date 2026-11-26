"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { label: string; icon: string; href?: string; soon?: boolean };

const NAV: Item[] = [
  { label: "Riset Produk", icon: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z", href: "/" },
  { label: "Buat Video", icon: "M4 6h11v12H4zM15 10l5-3v10l-5-3", href: "/video" },
  { label: "Shortlist", icon: "M5 3h14v18l-7-4-7 4z", soon: true },
  { label: "Performa", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2", soon: true },
];

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export function SideNav() {
  const path = usePathname();
  return (
    <nav className="flex flex-col gap-0.5 px-3">
      {NAV.map((n) => {
        const active = n.href === path;
        const cls = `flex items-center gap-3 rounded-md px-3 py-2 text-sm ${
          active ? "bg-slate-800 text-white" : n.href ? "text-slate-300 hover:bg-slate-800/60 hover:text-white" : "text-slate-400"
        }`;
        const inner = (
          <>
            <Icon d={n.icon} />
            <span className="flex-1">{n.label}</span>
            {n.soon && <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-500">segera</span>}
          </>
        );
        return n.href ? (
          <Link key={n.label} href={n.href} className={cls}>
            {inner}
          </Link>
        ) : (
          <div key={n.label} className={cls}>
            {inner}
          </div>
        );
      })}
    </nav>
  );
}

/** Breadcrumb di header + tautan menu untuk layar kecil (sidebar tersembunyi). */
export function TopNav() {
  const path = usePathname();
  const current = NAV.find((n) => n.href === path)?.label ?? "Riset Produk";
  return (
    <>
      <div className="text-sm text-slate-500">
        Dashboard <span className="mx-1.5 text-slate-300">/</span>
        <span className="font-medium text-slate-900">{current}</span>
      </div>
      <div className="ml-auto flex gap-1 lg:hidden">
        {NAV.filter((n) => n.href).map((n) => (
          <Link key={n.label} href={n.href!} className={`rounded-md px-2.5 py-1 text-xs ${n.href === path ? "bg-slate-900 text-white" : "text-slate-600"}`}>
            {n.label}
          </Link>
        ))}
      </div>
    </>
  );
}
