// Render satu video Remotion. Dipanggil oleh /api/video/render:  node scripts/render-video.mjs <jobId>
// Membaca .video-work/jobs/<id>.props.json, menulis status ke .video-work/jobs/<id>.json,
// hasilnya .video-work/out/<id>.mp4.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";

const id = process.argv[2];
const root = process.cwd();
const work = path.join(root, ".video-work");
const jobFile = path.join(work, "jobs", `${id}.json`);
const bundleDir = path.join(work, "bundle");
const srcDir = path.join(root, "src", "remotion");

let last = 0;
function status(s, force = false) {
  const now = Date.now();
  if (!force && now - last < 400) return;
  last = now;
  // Tulis ke file sementara lalu rename, supaya API tidak membaca JSON setengah jadi.
  try {
    writeFileSync(jobFile + ".tmp", JSON.stringify(s));
    renameSync(jobFile + ".tmp", jobFile);
  } catch {
    // Windows bisa menolak rename saat file sedang dibaca; tulis langsung saja.
    writeFileSync(jobFile, JSON.stringify(s));
  }
}

/** Bundle ulang hanya kalau file di src/remotion lebih baru dari bundle terakhir. */
async function getBundle() {
  const marker = path.join(bundleDir, "index.html");
  const newest = Math.max(...readdirSync(srcDir).map((f) => statSync(path.join(srcDir, f)).mtimeMs));
  if (existsSync(marker) && statSync(marker).mtimeMs > newest) return bundleDir;
  status({ status: "bundling", progress: 0 }, true);
  rmSync(bundleDir, { recursive: true, force: true });
  return bundle({
    entryPoint: path.join(srcDir, "index.ts"),
    outDir: bundleDir,
    onProgress: (p) => status({ status: "bundling", progress: p / 100 }),
  });
}

try {
  const inputProps = JSON.parse(readFileSync(path.join(work, "jobs", `${id}.props.json`), "utf8"));
  const serveUrl = await getBundle();
  const composition = await selectComposition({ serveUrl, id: "Slideshow", inputProps });
  mkdirSync(path.join(work, "out"), { recursive: true });
  status({ status: "rendering", progress: 0 }, true);
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    audioCodec: "aac",
    inputProps,
    outputLocation: path.join(work, "out", `${id}.mp4`),
    onProgress: ({ progress }) => status({ status: "rendering", progress }),
  });
  status({ status: "done", progress: 1, file: `/api/video/file/out/${id}.mp4` }, true);
  console.log("OK", id);
} catch (e) {
  console.error(e);
  status({ status: "error", progress: 0, error: String(e?.message ?? e).slice(0, 500) }, true);
  process.exitCode = 1;
}
