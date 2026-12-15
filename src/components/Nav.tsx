"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { OnlineBadge } from "./Presence";

export type NavUser = { email: string; role: "admin" | "customer"; video: boolean; active: boolean };

type Item = { label: string; icon: string; href?: string; soon?: boolean; show?: (u: NavUser) => boolean };

const NAV: Item[] = [
  { label: "Riset Produk", icon: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z", href: "/" },
  { label: "Buat Video", icon: "M4 6h11v12H4zM15 10l5-3v10l-5-3", href: "/video", show: (u) => u.role === "admin" && u.video },
  { label: "Data", icon: "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3", href: "/admin/data", show: (u) => u.role === "admin" },
  { label: "Pelanggan", icon: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8", href: "/admin/pelanggan", show: (u) => u.role === "admin" },
  { label: "Akun", icon: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", href: "/akun" },
  { label: "Shortlist", icon: "M5 3h14v18l-7-4-7 4z", soon: true },
  { label: "Performa", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2", soon: true },
];

const items = (u: NavUser) => NAV.filter((n) => !n.show || n.show(u));
const isCurrent = (href: string | undefined, path: string) => !!href && (href === "/" ? path === "/" : path.startsWith(href));

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export function SideNav({ user }: { user: NavUser }) {
  const path = usePathname();
  return (
    <nav className="flex flex-col gap-0.5 px-3">
      {items(user).map((n) => {
        const active = isCurrent(n.href, path);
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
export function TopNav({ user }: { user: NavUser }) {
  const path = usePathname();
  const list = items(user).filter((n) => n.href);
  const current = list.find((n) => isCurrent(n.href, path))?.label ?? (path === "/langganan-habis" ? "Langganan" : "Riset Produk");
  return (
    <>
      <div className="text-sm text-slate-500">
        Dashboard <span className="mx-1.5 text-slate-300">/</span>
        <span className="font-medium text-slate-900">{current}</span>
      </div>
      <div className="ml-auto flex items-center gap-1">
        {user.role === "admin" && <OnlineBadge />}
        <div className="flex items-center gap-1 lg:hidden">
          {list.map((n) => (
            <Link key={n.label} href={n.href!} className={`rounded-md px-2.5 py-1 text-xs ${isCurrent(n.href, path) ? "bg-slate-900 text-white" : "text-slate-600"}`}>
              {n.label}
            </Link>
          ))}
        </div>
        <LogoutButton className="ml-1 flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50" />
      </div>
    </>
  );
}

const LOGOUT_ICON = "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9";

export function LogoutButton({ className }: { className?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={async () => {
        if (!confirm("Keluar dari akun ini?")) return;
        setBusy(true);
        try {
          await fetch("/api/auth/logout", { method: "POST" });
        } finally {
          location.href = "/login";
        }
      }}
    >
      <Icon d={LOGOUT_ICON} />
      <span>{busy ? "Keluar…" : "Keluar"}</span>
    </button>
  );
}
