"use client";

import dynamic from "next/dynamic";

// Studio membaca localStorage dan memakai Remotion Player, jadi dirender hanya di browser.
const VideoStudio = dynamic(() => import("./VideoStudio"), {
  ssr: false,
  loading: () => <div className="mx-auto max-w-7xl text-sm text-slate-400">Memuat…</div>,
});

export default function ClientVideoStudio() {
  return <VideoStudio />;
}
