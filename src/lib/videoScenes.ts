// Memecah naskah menjadi adegan dan membagi foto ke tiap adegan (dipakai di halaman /video).

/** Satu baris = satu adegan. Kalau naskah hanya satu paragraf, dipecah per kalimat. */
export function splitScenes(script: string): string[] {
  const lines = script
    .split(/\n+/)
    .map((l) =>
      l
        .replace(/\*\*\[[^\]]*\]\*\*/g, "")
        .replace(/^\s*\[[^\]]*\]\s*/, "")
        .replace(/\*\*/g, "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(Boolean);
  if (lines.length !== 1) return lines;
  const sentences = lines[0].split(/(?<=[.!?…])\s+/).filter(Boolean);
  // Kalimat sangat pendek (< 4 kata) digabung dengan kalimat berikutnya.
  const out: string[] = [];
  for (const s of sentences) {
    const prev = out[out.length - 1];
    if (prev && prev.split(" ").length < 4) out[out.length - 1] = `${prev} ${s}`;
    else out.push(s);
  }
  return out;
}

/** Bagi foto berurutan ke adegan. Foto lebih banyak → satu adegan bisa beberapa foto; lebih sedikit → foto dipakai ulang. */
export function assignImages(nScenes: number, nImages: number): number[][] {
  if (!nImages) return Array.from({ length: nScenes }, () => []);
  return Array.from({ length: nScenes }, (_, i) => {
    if (nImages <= nScenes) return [Math.floor((i * nImages) / nScenes)];
    const a = Math.floor((i * nImages) / nScenes);
    const b = Math.floor(((i + 1) * nImages) / nScenes);
    return Array.from({ length: b - a }, (_, k) => a + k);
  });
}

/** Perkiraan durasi bicara untuk preview sebelum suara dibuat (±2,6 kata/detik). */
export const estimateSeconds = (text: string) => Math.max(1.2, text.split(/\s+/).filter(Boolean).length / 2.6);

/** Angka polos jadi format Rupiah: "120000" → "Rp120.000". Teks lain dibiarkan. */
export function formatRupiah(v: string): string {
  const t = v.trim();
  if (!/^\d[\d.]*$/.test(t)) return t;
  const n = Number(t.replace(/\./g, ""));
  return n ? "Rp" + n.toLocaleString("id-ID") : t;
}

export function fileSlug(name: string): string {
  const base = name.replace(/[^\p{L}\p{N} ]+/gu, " ").trim().split(/\s+/).slice(0, 6).join(" ");
  return base || "Video produk";
}
