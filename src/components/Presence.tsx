"use client";

import { useEffect, useState } from "react";

const BEAT_MS = 25_000;

function tabId(): string {
  // Satu ID per tab (sessionStorage): tiap tab yang terbuka dihitung terpisah lalu hilang saat ditutup.
  try {
    let id = sessionStorage.getItem("radar_presence");
    if (!id) {
      id = typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      sessionStorage.setItem("radar_presence", id);
    }
    return id;
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

/** Dipasang di root layout: mengirim sinyal online selama tab terlihat. */
export function PresenceBeacon() {
  useEffect(() => {
    const id = tabId();
    const send = (leave = false) => {
      const body = JSON.stringify(leave ? { id, leave: true } : { id });
      if (leave && navigator.sendBeacon) navigator.sendBeacon("/api/presence", body);
      else fetch("/api/presence", { method: "POST", body, keepalive: true }).catch(() => {});
    };
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      if (timer) return;
      send();
      timer = setInterval(() => send(), BEAT_MS);
    };
    const stop = () => {
      clearInterval(timer);
      timer = undefined;
    };
    const onVis = () => (document.visibilityState === "visible" ? start() : stop());
    const onHide = () => send(true);

    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", onHide);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onHide);
    };
  }, []);
  return null;
}

/** Lencana jumlah pengunjung online, khusus admin. */
export function OnlineBadge() {
  const [s, setS] = useState<{ total: number; members: number; guests: number } | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/admin/presence", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => alive && d && setS(d))
        .catch(() => {});
    load();
    const t = setInterval(load, 15_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  if (!s) return null;
  return (
    <span
      className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"
      title={`${s.members} login · ${s.guests} tamu (dihitung per tab, admin tidak termasuk)`}
    >
      <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
      {s.total} online
    </span>
  );
}
