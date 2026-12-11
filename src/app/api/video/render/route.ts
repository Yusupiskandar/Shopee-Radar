import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, openSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { workPath } from "@/lib/server/video";
import type { VideoProps } from "@/remotion/types";

export const runtime = "nodejs";

export type RenderStatus = {
  status: "queued" | "bundling" | "rendering" | "done" | "error";
  progress: number; // 0..1
  file?: string; // URL hasil
  error?: string;
};

/** Mulai render di proses Node terpisah (scripts/render-video.mjs) supaya server Next tetap responsif. */
export async function POST(req: Request) {
  const { props } = (await req.json().catch(() => ({}))) as { props?: VideoProps };
  if (!props?.scenes?.length) return NextResponse.json({ error: "Belum ada adegan." }, { status: 400 });

  // Renderer membuka aset lewat HTTP, jadi URL relatif dijadikan absolut ke server ini.
  const origin = new URL(req.url).origin;
  const abs = (u: string) => (u && u.startsWith("/") ? origin + u : u);
  const full: VideoProps = {
    ...props,
    music: abs(props.music),
    scenes: props.scenes.map((s) => ({ ...s, audio: abs(s.audio), images: s.images.map(abs) })),
  };

  const id = `${Date.now().toString(36)}-${randomBytes(3).toString("hex")}`;
  writeFileSync(workPath("jobs", `${id}.props.json`), JSON.stringify(full));
  const status: RenderStatus = { status: "queued", progress: 0 };
  writeFileSync(workPath("jobs", `${id}.json`), JSON.stringify(status));

  const log = openSync(workPath("jobs", `${id}.log`), "w");
  const child = spawn(process.execPath, [path.join(process.cwd(), "scripts", "render-video.mjs"), id], {
    cwd: process.cwd(),
    stdio: ["ignore", log, log],
    windowsHide: true,
  });
  child.on("error", (e) => writeFileSync(workPath("jobs", `${id}.json`), JSON.stringify({ status: "error", progress: 0, error: e.message })));
  return NextResponse.json({ id });
}

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[\w-]+$/.test(id)) return NextResponse.json({ error: "id tidak valid" }, { status: 400 });
  const file = workPath("jobs", `${id}.json`);
  if (!existsSync(file)) return NextResponse.json({ error: "Job tidak ditemukan." }, { status: 404 });
  try {
    return NextResponse.json(JSON.parse(readFileSync(file, "utf8")) as RenderStatus);
  } catch {
    // File sedang ditulis oleh proses render; anggap masih berjalan.
    return NextResponse.json({ status: "rendering", progress: 0 } satisfies RenderStatus);
  }
}
