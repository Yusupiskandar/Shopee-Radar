import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { NextResponse } from "next/server";
import { geminiKeys, getKey, pcmToWav, trimSilence, wavSeconds, workPath } from "@/lib/server/video";

export const runtime = "nodejs";

type Body = { text?: string; provider?: "elevenlabs" | "gemini"; voice?: string; style?: string };

// Setelan yang sudah disetujui di seri video lain (gaya semangat).
const EL_DEFAULT_VOICE = "xlBOShi2835jfBgaEld4";
const EL_MODEL = "eleven_multilingual_v2";
const EL_SETTINGS = { stability: 0.3, similarity_boost: 0.75, style: 0.55, use_speaker_boost: true, speed: 1.08 };
const GEMINI_DEFAULT_VOICE = "Brio";
const GEMINI_MODELS = ["gemini-3.8-flash-tts", "gemini-3.1-flash-tts-preview"];
const GEMINI_DEFAULT_STYLE =
  "Baca dengan gaya host video jualan TikTok yang ceria, semangat, dan meyakinkan, bahasa Indonesia santai, tempo agak cepat.";

class TtsError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body;
  const text = (body.text ?? "").trim();
  const provider = body.provider === "gemini" ? "gemini" : "elevenlabs";
  if (!text) return NextResponse.json({ error: "Teks kosong." }, { status: 400 });
  if (text.length > 1000) return NextResponse.json({ error: "Satu adegan maksimal 1000 karakter." }, { status: 400 });

  const voice = body.voice?.trim() || (provider === "gemini" ? GEMINI_DEFAULT_VOICE : EL_DEFAULT_VOICE);
  const style = body.style?.trim() || GEMINI_DEFAULT_STYLE;
  // Cache berdasarkan isi: klik "Buat video" lagi hanya membuat suara untuk kalimat yang berubah.
  const sig = JSON.stringify(provider === "gemini" ? [provider, voice, style, text] : [provider, voice, EL_MODEL, EL_SETTINGS, text]);
  const name = createHash("sha1").update(sig).digest("hex").slice(0, 20) + ".wav";
  const file = workPath("tts", name);

  try {
    if (!existsSync(file)) {
      const wav = provider === "gemini" ? await gemini(text, voice, style) : await elevenlabs(text, voice);
      writeFileSync(file, trimSilence(wav));
    }
    const seconds = wavSeconds(readFileSync(file));
    return NextResponse.json({ url: `/api/video/file/tts/${name}`, seconds });
  } catch (e) {
    const err = e as TtsError;
    return NextResponse.json({ error: err.message }, { status: err.status ?? 500 });
  }
}

async function elevenlabs(text: string, voice: string): Promise<Buffer> {
  const key = getKey("ELEVENLABS_API_KEY");
  if (!key) throw new TtsError("ELEVENLABS_API_KEY belum di-set (isi di .env.local atau environment Windows).", 400);
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=pcm_24000`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/pcm" },
    body: JSON.stringify({ text, model_id: EL_MODEL, voice_settings: EL_SETTINGS }),
    signal: AbortSignal.timeout(120000),
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    throw new TtsError(`ElevenLabs HTTP ${res.status}: ${detail}`, res.status === 401 || res.status === 429 ? 429 : 502);
  }
  return pcmToWav(Buffer.from(await res.arrayBuffer()), 24000);
}

async function gemini(text: string, voice: string, style: string): Promise<Buffer> {
  const keys = geminiKeys();
  if (!keys.length) throw new TtsError("GEMINI_API_KEY belum di-set (isi di .env.local atau environment Windows).", 400);
  const words = text.split(/\s+/).length;
  let lastErr = "";
  // Coba tiap model utama/cadangan dengan tiap key; pindah kalau kena limit atau model tidak tersedia.
  for (const model of GEMINI_MODELS) {
    for (const key of keys) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          signal: AbortSignal.timeout(120000),
          method: "POST",
          headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: `${style}\n\n## Transcript:\n${text}` }] }],
            generationConfig: {
              temperature: 1,
              responseModalities: ["AUDIO"],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
            },
          }),
        });
        if (!res.ok) {
          lastErr = `Gemini ${model} HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`;
          if ([403, 404, 429, 500, 503].includes(res.status)) break; // limit / model penuh: key atau model berikutnya
          throw new TtsError(lastErr);
        }
        const json = await res.json();
        const parts: { inlineData?: { data: string; mimeType: string } }[] = json?.candidates?.[0]?.content?.parts ?? [];
        const chunks = parts.filter((p) => p.inlineData?.data);
        if (!chunks.length) {
          lastErr = `Gemini ${model} tidak mengembalikan audio.`;
          continue;
        }
        const mime = chunks[0].inlineData!.mimeType;
        const rate = Number(/rate=(\d+)/.exec(mime)?.[1] ?? 24000);
        const raw = Buffer.concat(chunks.map((p) => Buffer.from(p.inlineData!.data, "base64")));
        const wav = raw.subarray(0, 4).toString("ascii") === "RIFF" ? raw : pcmToWav(raw, rate);
        // Gemini kadang mengulang kalimat atau menghasilkan audio terlalu panjang: tolak lalu coba sekali lagi.
        if (wavSeconds(wav) > words * 1.0 + 3 && attempt === 0) {
          lastErr = "Audio Gemini terlalu panjang, dicoba ulang.";
          continue;
        }
        return wav;
      }
    }
  }
  throw new TtsError(lastErr || "Gemini TTS gagal.", 429);
}
