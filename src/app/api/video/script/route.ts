import { NextResponse } from "next/server";
import { geminiKeys, getKey } from "@/lib/server/video";

export const runtime = "nodejs";

type Body = {
  text?: string;
  seconds?: number;
  product?: { name?: string; price?: string; priceBefore?: string; rating?: string; sold?: string };
};

let modelList: string[] | null = null;

/**
 * Urutan model teks yang dicoba: GEMINI_TEXT_MODEL (kalau di-set), lalu model "flash" teks
 * dari versi terbaru ke lama. Model terbaru sering penuh (503), jadi model berikutnya jadi cadangan.
 */
async function textModels(key: string): Promise<string[]> {
  const forced = getKey("GEMINI_TEXT_MODEL");
  if (!modelList) {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", {
      headers: { "x-goog-api-key": key },
      signal: AbortSignal.timeout(15000),
    }).catch(() => null);
    const json = res?.ok ? await res.json() : { models: [] };
    const names: string[] = (json.models ?? [])
      .filter((m: { supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m: { name: string }) => m.name.replace(/^models\//, ""));
    const ver = (n: string) => Number(/gemini-(\d+(?:\.\d+)?)/.exec(n)?.[1] ?? 0);
    const newest = (re: RegExp) => names.filter((n) => re.test(n)).sort((a, b) => ver(b) - ver(a));
    // Flash terbaru dulu; flash-lite (lebih jarang penuh) sebagai cadangan.
    modelList = [...newest(/^gemini-\d+(\.\d+)?-flash$/).slice(0, 2), ...newest(/^gemini-\d+(\.\d+)?-flash-lite$/).slice(0, 2), "gemini-flash-lite-latest"];
  }
  return forced ? [forced, ...modelList.filter((m) => m !== forced)] : modelList;
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body;
  const text = (body.text ?? "").trim();
  if (!text) return NextResponse.json({ error: "Deskripsi / naskah kosong." }, { status: 400 });
  const keys = geminiKeys();
  if (!keys.length) return NextResponse.json({ error: "GEMINI_API_KEY belum di-set." }, { status: 400 });

  const seconds = Math.min(90, Math.max(10, Number(body.seconds) || 30));
  const words = Math.round(seconds * 2.4);
  const p = body.product ?? {};
  const facts = [
    p.name && `Nama produk: ${p.name}`,
    p.price && `Harga: ${p.price}`,
    p.priceBefore && `Harga sebelum diskon: ${p.priceBefore}`,
    p.rating && `Rating: ${p.rating}`,
    p.sold && `Terjual: ${p.sold}`,
  ]
    .filter(Boolean)
    .join("\n");

  const prompt = `Kamu copywriter video affiliate Shopee untuk TikTok/Reels. Ubah bahan di bawah menjadi naskah voiceover berbahasa Indonesia yang santai, semangat, dan meyakinkan.

Aturan:
- Panjang total sekitar ${words} kata (±${seconds} detik dibacakan).
- Tulis SATU kalimat per baris, 4–8 baris. Tiap baris maksimal 14 kata.
- Baris pertama adalah hook yang bikin orang berhenti scroll.
- Baris tengah: keunggulan produk yang paling menjual, diambil dari bahan.
- Jangan mengarang fitur, bahan, ukuran, angka, atau klaim yang tidak ada di bahan.
- Boleh menyebut harga, rating, atau jumlah terjual hanya kalau ada di data produk. Tulis angka seperti diucapkan (mis. "seratus dua puluh ribu").
- Baris terakhir ajakan membeli, misalnya cek keranjang kuning.
- Tanpa emoji, hashtag, label adegan, tanda bintang, atau tanda kutip. Keluarkan naskahnya saja.

${facts ? `Data produk:\n${facts}\n\n` : ""}Bahan (deskripsi / naskah kasar):
"""
${text.slice(0, 6000)}
"""`;

  let lastErr = "";
  const deadline = Date.now() + 100_000;
  // Model di luar, key di dalam: 503 (model penuh) berlaku untuk semua key, jadi langsung pindah model;
  // 429/403 (kuota key habis) pindah ke key berikutnya.
  models: for (const model of await textModels(keys[0])) {
    for (const key of keys) {
      const left = deadline - Date.now();
      if (left < 3000) break models;
      let res: Response;
      try {
        res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST",
          headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.8 } }),
          signal: AbortSignal.timeout(Math.min(30_000, left)),
        });
      } catch {
        lastErr = `Gemini ${model} tidak merespons.`;
        continue models;
      }
      if (!res.ok) {
        lastErr = `Gemini ${model} HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`;
        if (res.status === 429 || res.status === 403) continue;
        continue models;
      }
      const json = await res.json();
      const out: string = (json?.candidates?.[0]?.content?.parts ?? [])
        .filter((x: { thought?: boolean }) => !x.thought)
        .map((x: { text?: string }) => x.text ?? "")
        .join("");
      const script = out
        .split("\n")
        .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").replace(/[*"“”#]/g, "").trim())
        .filter(Boolean)
        .join("\n");
      if (script) return NextResponse.json({ script, model });
      lastErr = `Gemini ${model} tidak mengembalikan teks.`;
      continue models;
    }
  }
  if (/HTTP 503|tidak merespons/.test(lastErr)) lastErr = `Server Gemini sedang penuh, coba lagi beberapa menit lagi. (${lastErr})`;
  return NextResponse.json({ error: lastErr || "Gagal membuat naskah." }, { status: 502 });
}
