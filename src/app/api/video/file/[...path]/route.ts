import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { WORK_DIR } from "@/lib/server/video";

export const runtime = "nodejs";

const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  mp4: "video/mp4",
};

/** Sajikan file dari .video-work (assets / tts / out) dengan dukungan Range untuk audio & video. */
export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const parts = (await ctx.params).path;
  if (parts.length !== 2 || !["assets", "tts", "out"].includes(parts[0]) || !/^[\w.-]+$/.test(parts[1])) {
    return new Response("Not found", { status: 404 });
  }
  const file = path.join(WORK_DIR, parts[0], parts[1]);
  if (!existsSync(file)) return new Response("Not found", { status: 404 });

  const size = statSync(file).size;
  const ext = parts[1].split(".").pop()!.toLowerCase();
  const headers: Record<string, string> = {
    "Content-Type": TYPES[ext] ?? "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
  };
  const download = new URL(req.url).searchParams.get("download");
  if (download) {
    const safe = download.replace(/[^\w .()-]+/g, "").trim() || "video";
    headers["Content-Disposition"] = `attachment; filename="${safe}.${ext}"`;
  }

  const range = req.headers.get("range");
  const m = range && /bytes=(\d*)-(\d*)/.exec(range);
  if (m && (m[1] || m[2])) {
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    const stream = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
    return new Response(stream, {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
    });
  }
  const stream = Readable.toWeb(createReadStream(file)) as ReadableStream;
  return new Response(stream, { headers: { ...headers, "Content-Length": String(size) } });
}
