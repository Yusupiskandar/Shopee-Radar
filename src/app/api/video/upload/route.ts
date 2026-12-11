import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { NextResponse } from "next/server";
import { workPath } from "@/lib/server/video";

export const runtime = "nodejs";

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/wave": "wav",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
};
const MAX = 25 * 1024 * 1024;

/** Simpan foto produk / musik latar ke .video-work/assets dan kembalikan URL-nya. */
export async function POST(req: Request) {
  const form = await req.formData();
  const files = form.getAll("file").filter((f): f is File => f instanceof File);
  if (!files.length) return NextResponse.json({ error: "Tidak ada file." }, { status: 400 });
  const out: { url: string; name: string }[] = [];
  for (const f of files) {
    const ext = EXT[f.type];
    if (!ext) return NextResponse.json({ error: `${f.name}: format ${f.type || "?"} tidak didukung.` }, { status: 400 });
    if (f.size > MAX) return NextResponse.json({ error: `${f.name}: maksimal 25 MB.` }, { status: 400 });
    const name = `${Date.now().toString(36)}-${randomBytes(4).toString("hex")}.${ext}`;
    writeFileSync(workPath("assets", name), Buffer.from(await f.arrayBuffer()));
    out.push({ url: `/api/video/file/assets/${name}`, name: f.name });
  }
  return NextResponse.json({ files: out });
}
