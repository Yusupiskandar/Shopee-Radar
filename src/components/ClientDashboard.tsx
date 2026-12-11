"use client";

import dynamic from "next/dynamic";
import type { DashboardProps } from "./Dashboard";

// Dashboard membaca localStorage (status panel) saat inisialisasi, jadi dirender hanya di browser.
const Dashboard = dynamic(() => import("./Dashboard"), {
  ssr: false,
  loading: () => <div className="mx-auto max-w-7xl text-sm text-slate-400">Memuat…</div>,
});

export default function ClientDashboard(props: DashboardProps) {
  return <Dashboard {...props} />;
}
