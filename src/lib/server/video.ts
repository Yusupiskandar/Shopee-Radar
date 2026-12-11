// Utilitas sisi server untuk fitur Buat Video. Jangan diimpor dari komponen client.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";

/** Semua file kerja (foto unggahan, suara, hasil render) disimpan di sini, di luar git. */
export const WORK_DIR = path.join(process.cwd(), ".video-work");
export const SUBDIRS = ["assets", "tts", "out", "jobs"] as const;

export function workPath(sub: (typeof SUBDIRS)[number], name = "") {
  const dir = path.join(WORK_DIR, sub);
  mkdirSync(dir, { recursive: true });
  return name ? path.join(dir, name) : dir;
}

const keyCache = new Map<string, string>();

/**
 * Baca API key dari environment / .env.local. Di Windows, key yang disimpan dengan `setx`
 * belum terlihat oleh proses yang sudah berjalan, jadi dibaca juga dari HKCU\Environment.
 */
export function getKey(name: string): string {
  const env = process.env[name]?.trim();
  if (env) return env;
  if (keyCache.has(name)) return keyCache.get(name)!;
  let val = "";
  if (process.platform === "win32") {
    try {
      const out = execFileSync("reg", ["query", "HKCU\\Environment", "/v", name], { encoding: "utf8", windowsHide: true });
      const m = out.match(new RegExp(`${name}\\s+REG_\\w+\\s+(.+)`));
      val = m ? m[1].trim() : "";
    } catch {
      val = "";
    }
  }
  keyCache.set(name, val);
  return val;
}

/** GEMINI_API_KEY lalu GEMINI_API_KEY_2 … _9 (key cadangan dari project Google lain). */
export function geminiKeys(): string[] {
  const names = ["GEMINI_API_KEY", ...Array.from({ length: 8 }, (_, i) => `GEMINI_API_KEY_${i + 2}`)];
  return names.map(getKey).filter(Boolean);
}

export function pcmToWav(pcm: Buffer, rate = 24000, bits = 16, ch = 1): Buffer {
  const h = Buffer.alloc(44);
  const bps = bits / 8;
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(ch, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * ch * bps, 28);
  h.writeUInt16LE(ch * bps, 32);
  h.writeUInt16LE(bits, 34);
  h.write("data", 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

/** Durasi WAV PCM (membaca header fmt + ukuran chunk data). */
export function wavSeconds(wav: Buffer): number {
  let off = 12;
  let rate = 24000;
  let blockAlign = 2;
  while (off + 8 <= wav.length) {
    const id = wav.toString("ascii", off, off + 4);
    const size = wav.readUInt32LE(off + 4);
    if (id === "fmt ") {
      rate = wav.readUInt32LE(off + 12);
      blockAlign = wav.readUInt16LE(off + 20);
    } else if (id === "data") {
      return Math.min(size, wav.length - off - 8) / (rate * blockAlign);
    }
    off += 8 + size + (size % 2);
  }
  return 0;
}

/** Potong diam di awal dan akhir WAV mono 16-bit supaya caption dan suara pas. */
export function trimSilence(wav: Buffer, threshold = 400): Buffer {
  const rate = wav.readUInt32LE(24);
  const pcm = wav.subarray(44);
  const n = Math.floor(pcm.length / 2);
  let a = 0;
  let b = n - 1;
  while (a < n && Math.abs(pcm.readInt16LE(a * 2)) < threshold) a++;
  while (b > a && Math.abs(pcm.readInt16LE(b * 2)) < threshold) b--;
  if (a >= b) return wav;
  const pad = Math.round(rate * 0.05);
  a = Math.max(0, a - pad);
  b = Math.min(n - 1, b + pad * 3);
  return pcmToWav(Buffer.from(pcm.subarray(a * 2, (b + 1) * 2)), rate);
}
