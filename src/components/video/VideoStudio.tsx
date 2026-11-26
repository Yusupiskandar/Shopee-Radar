"use client";

import { Player } from "@remotion/player";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Slideshow } from "@/remotion/Slideshow";
import { EMPTY_PROPS, FPS, HEIGHT, WIDTH, totalFrames, type ProductInfo, type Scene, type VideoProps } from "@/remotion/types";
import { assignImages, estimateSeconds, fileSlug, formatRupiah, splitScenes } from "@/lib/videoScenes";

type Upload = { url: string; name: string };
type Provider = "elevenlabs" | "gemini";
type Job = { id: string; status: "queued" | "bundling" | "rendering" | "done" | "error"; progress: number; file?: string; error?: string };

type Saved = {
  photos: Upload[];
  product: ProductInfo;
  script: string;
  aiSeconds: number;
  provider: Provider;
  voices: Record<Provider, string>;
  music: Upload | null;
  outro: VideoProps["outro"];
};

const STORE = "video-studio-v1";
const DEFAULTS: Saved = {
  photos: [],
  product: EMPTY_PROPS.product,
  script: "",
  aiSeconds: 30,
  provider: "elevenlabs",
  voices: { elevenlabs: "xlBOShi2835jfBgaEld4", gemini: "Brio" },
  music: null,
  outro: EMPTY_PROPS.outro,
};

function load(): Saved {
  try {
    const raw = localStorage.getItem(STORE);
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json as T;
}

async function upload(files: File[]): Promise<Upload[]> {
  const fd = new FormData();
  files.forEach((f) => fd.append("file", f));
  const res = await fetch("/api/video/upload", { method: "POST", body: fd });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json.files;
}

export default function VideoStudio() {
  const [s, setS] = useState<Saved>(load);
  const set = <K extends keyof Saved>(k: K, v: Saved[K]) => setS((p) => ({ ...p, [k]: v }));
  const setProduct = (k: keyof ProductInfo, v: string) => setS((p) => ({ ...p, product: { ...p.product, [k]: v } }));

  // Adegan yang suaranya sudah dibuat + pembagian foto per adegan (index ke s.photos).
  const [built, setBuilt] = useState<Scene[] | null>(null);
  const [builtScript, setBuiltScript] = useState("");
  const [manualMap, setManualMap] = useState<number[][]>([]);
  const [busy, setBusy] = useState<string>("");
  const [error, setError] = useState("");
  const [job, setJob] = useState<Job | null>(null);
  const [renderedKey, setRenderedKey] = useState("");
  const [undoScript, setUndoScript] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const dragFrom = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(s));
    } catch {
      /* penyimpanan browser tidak tersedia */
    }
  }, [s]);

  const lines = useMemo(() => splitScenes(s.script), [s.script]);

  // Pembagian foto otomatis; pilihan manual dipakai selama jumlah adegan / foto masih cocok.
  const imageMap = useMemo(() => {
    const valid = manualMap.length === lines.length && manualMap.every((ids) => ids.every((i) => i < s.photos.length));
    return valid ? manualMap : assignImages(lines.length, s.photos.length);
  }, [manualMap, lines.length, s.photos.length]);

  const fresh = built !== null && builtScript === s.script;
  const props: VideoProps = useMemo(() => {
    const product = { ...s.product, price: formatRupiah(s.product.price), priceBefore: formatRupiah(s.product.priceBefore) };
    const scenes: Scene[] = lines.map((text, i) => ({
      text,
      audio: fresh ? built![i].audio : "",
      seconds: fresh ? built![i].seconds : estimateSeconds(text),
      images: (imageMap[i] ?? []).map((k) => s.photos[k]?.url).filter(Boolean),
    }));
    return { scenes, product, outro: s.outro, music: s.music?.url ?? "" };
  }, [lines, fresh, built, imageMap, s.photos, s.product, s.outro, s.music]);

  const propsKey = JSON.stringify(props);
  const duration = totalFrames(props);

  // Polling status render.
  useEffect(() => {
    if (!job || job.status === "done" || job.status === "error") return;
    const t = setInterval(async () => {
      try {
        const res = await fetch(`/api/video/render?id=${job.id}`);
        const st = await res.json();
        if (res.ok) setJob({ ...st, id: job.id });
      } catch {
        /* coba lagi di putaran berikutnya */
      }
    }, 1200);
    return () => clearInterval(t);
  }, [job]);

  const addPhotos = useCallback(async (files: FileList | File[]) => {
    const imgs = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!imgs.length) return;
    setUploading(true);
    setError("");
    try {
      const up = await upload(imgs);
      setS((p) => ({ ...p, photos: [...p.photos, ...up] }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }, []);

  // Ctrl+V di mana saja di halaman: gambar dari clipboard langsung jadi foto produk.
  // Kalau clipboard berisi teks (mis. menempel naskah), perilaku bawaan dibiarkan.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.items ?? [])
        .filter((it) => it.kind === "file" && it.type.startsWith("image/"))
        .map((it) => it.getAsFile())
        .filter((f): f is File => f !== null);
      if (!files.length) return;
      e.preventDefault();
      addPhotos(files);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addPhotos]);

  async function addMusic(f: File | undefined) {
    if (!f) return;
    setError("");
    try {
      const [up] = await upload([f]);
      set("music", up);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function movePhoto(from: number, to: number) {
    if (from === to || to < 0 || to >= s.photos.length) return;
    const photos = [...s.photos];
    const [p] = photos.splice(from, 1);
    photos.splice(to, 0, p);
    set("photos", photos);
    setManualMap(assignImages(lines.length, photos.length));
  }

  function removePhoto(i: number) {
    set(
      "photos",
      s.photos.filter((_, k) => k !== i),
    );
    setManualMap(assignImages(lines.length, s.photos.length - 1));
  }

  function toggleSceneImage(scene: number, img: number) {
    setManualMap(
      imageMap.map((ids, i) => {
        if (i !== scene) return ids;
        const next = ids.includes(img) ? ids.filter((k) => k !== img) : [...ids, img].sort((a, b) => a - b);
        return next;
      }),
    );
  }

  async function rapikan() {
    setError("");
    setBusy("AI sedang menulis naskah…");
    try {
      const { script } = await postJson<{ script: string }>("/api/video/script", { text: s.script, seconds: s.aiSeconds, product: s.product });
      setUndoScript(s.script);
      set("script", script);
    } catch (e) {
      setError(`Rapikan naskah gagal: ${(e as Error).message}`);
    } finally {
      setBusy("");
    }
  }

  async function startRender(p: VideoProps) {
    setBusy("Memulai render…");
    const { id } = await postJson<{ id: string }>("/api/video/render", { props: p });
    setRenderedKey(JSON.stringify(p));
    setJob({ id, status: "queued", progress: 0 });
  }

  async function buat() {
    setError("");
    setJob(null);
    try {
      const scenes: Scene[] = [];
      for (let i = 0; i < lines.length; i++) {
        setBusy(`Membuat suara ${i + 1}/${lines.length}…`);
        const r = await postJson<{ url: string; seconds: number }>("/api/video/tts", {
          text: lines[i],
          provider: s.provider,
          voice: s.voices[s.provider],
        });
        scenes.push({ text: lines[i], audio: r.url, seconds: r.seconds, images: [] });
      }
      setBuilt(scenes);
      setBuiltScript(s.script);
      const p: VideoProps = {
        ...props,
        scenes: props.scenes.map((sc, i) => ({ ...sc, audio: scenes[i].audio, seconds: scenes[i].seconds })),
      };
      await startRender(p);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }

  async function renderUlang() {
    setError("");
    try {
      await startRender(props);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }

  const rendering = job && job.status !== "done" && job.status !== "error";
  const canBuild = lines.length > 0 && s.photos.length > 0 && !busy && !rendering && !uploading;
  const changedSinceRender = job?.status === "done" && renderedKey !== propsKey;
  const fileName = `${fileSlug(s.product.name)} - video`;
  const isEmpty = !s.photos.length && !s.script.trim() && !Object.values(s.product).some(Boolean) && !s.music && !job;

  /** Kosongkan isian untuk produk berikutnya. Pilihan suara (penyedia + voice) dan teks penutup dipertahankan. */
  function reset() {
    if (!confirm("Reset semua isian? Foto, info produk, naskah, musik, dan hasil render di halaman ini akan dikosongkan.")) return;
    setS((p) => ({ ...DEFAULTS, provider: p.provider, voices: p.voices, aiSeconds: p.aiSeconds, outro: p.outro }));
    setBuilt(null);
    setBuiltScript("");
    setManualMap([]);
    setJob(null);
    setRenderedKey("");
    setUndoScript(null);
    setError("");
  }

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Buat Video Produk</h1>
          <p className="mt-1 text-sm text-slate-500">
            Masukkan foto dan naskah. Video slideshow dibuat dengan teks animasi dan voiceover yang mengikuti naskah, lalu bisa diunduh sebagai MP4.
          </p>
        </div>
        <button className="btn" onClick={reset} disabled={isEmpty || !!busy || !!rendering}>
          ↺ Reset
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          {/* 1. Foto */}
          <section className="card">
            <div className="card-head">
              <h2>1. Foto produk</h2>
              <span className="text-xs text-slate-500">{s.photos.length} foto · geser untuk mengurutkan</span>
            </div>
            <div className="p-4">
              <label
                className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500 hover:border-orange-300 hover:bg-orange-50/40"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragFrom.current === null) addPhotos(e.dataTransfer.files);
                }}
              >
                <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => e.target.files && addPhotos(e.target.files)} />
                <span className="font-medium text-slate-700">{uploading ? "Mengunggah…" : "Klik, seret, atau tempel (Ctrl+V) foto di sini"}</span>
                <span className="mt-1 text-xs">JPG, PNG, atau WEBP. Disarankan 4–8 foto. Tempel bisa dilakukan di mana saja di halaman ini.</span>
              </label>

              {s.photos.length > 0 && (
                <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
                  {s.photos.map((p, i) => (
                    <div
                      key={p.url}
                      draggable
                      onDragStart={() => (dragFrom.current = i)}
                      onDragEnd={() => (dragFrom.current = null)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (dragFrom.current !== null) movePhoto(dragFrom.current, i);
                        dragFrom.current = null;
                      }}
                      className="group relative aspect-square cursor-grab overflow-hidden rounded-md border border-slate-200 bg-slate-100"
                      title={p.name}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt={p.name} className="h-full w-full object-cover" />
                      <span className="absolute left-1 top-1 rounded bg-black/60 px-1.5 text-[10px] font-medium text-white">{i + 1}</span>
                      <button
                        onClick={() => removePhoto(i)}
                        className="absolute right-1 top-1 hidden h-5 w-5 place-items-center rounded-full bg-black/60 text-xs text-white group-hover:grid"
                        aria-label="Hapus foto"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 2. Info produk */}
          <section className="card">
            <div className="card-head">
              <h2>2. Info produk</h2>
              <span className="text-xs text-slate-500">opsional, tampil sebagai kartu di video</span>
            </div>
            <div className="grid gap-3 p-4 sm:grid-cols-2">
              <Field label="Nama produk" className="sm:col-span-2">
                <input className="input" value={s.product.name} onChange={(e) => setProduct("name", e.target.value)} placeholder="Flatshoes Ballerina Harmony" />
              </Field>
              <Field label="Harga">
                <input className="input" value={s.product.price} onChange={(e) => setProduct("price", e.target.value)} placeholder="120000" />
              </Field>
              <Field label="Harga coret">
                <input className="input" value={s.product.priceBefore} onChange={(e) => setProduct("priceBefore", e.target.value)} placeholder="150000" />
              </Field>
              <Field label="Rating">
                <input className="input" value={s.product.rating} onChange={(e) => setProduct("rating", e.target.value)} placeholder="4.9" />
              </Field>
              <Field label="Terjual">
                <input className="input" value={s.product.sold} onChange={(e) => setProduct("sold", e.target.value)} placeholder="10RB+" />
              </Field>
            </div>
          </section>

          {/* 3. Naskah */}
          <section className="card">
            <div className="card-head">
              <h2>3. Deskripsi / naskah</h2>
              <span className="text-xs text-slate-500">
                {lines.length} adegan · ±{Math.round(props.scenes.reduce((n, x) => n + x.seconds, 0))} detik
              </span>
            </div>
            <div className="space-y-3 p-4">
              <textarea
                className="input min-h-44 font-normal leading-relaxed"
                value={s.script}
                onChange={(e) => {
                  set("script", e.target.value);
                  setUndoScript(null);
                }}
                placeholder={"Satu baris = satu adegan. Contoh:\nSepatu ini empuk banget dipakai seharian!\nBahannya lembut, nggak bikin lecet.\nCek keranjang kuning sekarang!"}
              />
              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-3 py-2">
                <span className="text-xs text-slate-600">Tempel deskripsi panjang dari toko, lalu</span>
                <button className="btn" onClick={rapikan} disabled={!s.script.trim() || !!busy}>
                  ✨ Rapikan pakai AI
                </button>
                <select className="input w-auto py-1 text-xs" value={s.aiSeconds} onChange={(e) => set("aiSeconds", Number(e.target.value))}>
                  {[15, 20, 30, 45, 60].map((n) => (
                    <option key={n} value={n}>
                      ±{n} detik
                    </option>
                  ))}
                </select>
                {undoScript !== null && (
                  <button
                    className="btn-ghost"
                    onClick={() => {
                      set("script", undoScript);
                      setUndoScript(null);
                    }}
                  >
                    Batalkan
                  </button>
                )}
                <span className="text-[11px] text-slate-400">Gemini · tidak menambah klaim di luar deskripsi</span>
              </div>
            </div>
          </section>

          {/* 4. Adegan & foto */}
          {lines.length > 0 && s.photos.length > 0 && (
            <section className="card">
              <div className="card-head">
                <h2>4. Adegan & foto</h2>
                <span className="text-xs text-slate-500">klik foto untuk memasang / melepas di adegan</span>
              </div>
              <ol className="divide-y divide-slate-100">
                {lines.map((t, i) => (
                  <li key={i} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 gap-2 text-sm">
                      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-orange-100 text-[11px] font-semibold text-orange-700">{i + 1}</span>
                      <span className="text-slate-700">{t}</span>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-1">
                      {s.photos.map((p, k) => {
                        const on = imageMap[i]?.includes(k);
                        return (
                          <button
                            key={p.url}
                            onClick={() => toggleSceneImage(i, k)}
                            className={`h-9 w-9 overflow-hidden rounded border-2 ${on ? "border-orange-500" : "border-transparent opacity-35 hover:opacity-70"}`}
                            title={`Foto ${k + 1}`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={p.url} alt="" className="h-full w-full object-cover" />
                          </button>
                        );
                      })}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* 5. Suara & penutup */}
          <section className="card">
            <div className="card-head">
              <h2>5. Suara & penutup</h2>
            </div>
            <div className="grid gap-3 p-4 sm:grid-cols-2">
              <Field label="Penyedia suara">
                <select className="input" value={s.provider} onChange={(e) => set("provider", e.target.value as Provider)}>
                  <option value="elevenlabs">ElevenLabs</option>
                  <option value="gemini">Gemini TTS</option>
                </select>
              </Field>
              <Field label={s.provider === "gemini" ? "Nama voice Gemini" : "Voice ID ElevenLabs"}>
                <input
                  className="input font-mono text-xs"
                  value={s.voices[s.provider]}
                  onChange={(e) => set("voices", { ...s.voices, [s.provider]: e.target.value })}
                />
              </Field>
              <Field label="Teks penutup">
                <input className="input" value={s.outro.title} onChange={(e) => set("outro", { ...s.outro, title: e.target.value })} />
              </Field>
              <Field label="Sub-teks penutup">
                <input className="input" value={s.outro.sub} onChange={(e) => set("outro", { ...s.outro, sub: e.target.value })} />
              </Field>
              <Field label="Musik latar (opsional)" className="sm:col-span-2">
                <div className="flex items-center gap-2">
                  <label className="btn cursor-pointer">
                    <input type="file" accept="audio/*" className="hidden" onChange={(e) => addMusic(e.target.files?.[0])} />
                    {s.music ? "Ganti musik" : "Pilih file musik"}
                  </label>
                  {s.music && (
                    <>
                      <span className="truncate text-xs text-slate-600">{s.music.name}</span>
                      <button className="btn-ghost" onClick={() => set("music", null)}>
                        Hapus
                      </button>
                    </>
                  )}
                </div>
              </Field>
            </div>
          </section>
        </div>

        {/* Preview & aksi */}
        <aside className="space-y-3 lg:sticky lg:top-20 lg:self-start">
          <div className="card overflow-hidden">
            {props.scenes.length > 0 ? (
              <Player
                component={Slideshow}
                inputProps={props}
                durationInFrames={duration}
                compositionWidth={WIDTH}
                compositionHeight={HEIGHT}
                fps={FPS}
                controls
                acknowledgeRemotionLicense
                style={{ width: "100%", aspectRatio: "9 / 16" }}
              />
            ) : (
              <div className="grid aspect-[9/16] place-items-center bg-slate-900 p-6 text-center text-sm text-slate-400">
                Preview muncul setelah naskah diisi.
              </div>
            )}
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500">
            {fresh
              ? "Preview memakai suara asli."
              : "Preview tanpa suara (durasi diperkirakan). Suara dibuat saat klik Buat video."}
          </p>

          <button className="btn-primary w-full justify-center py-2.5 text-sm" onClick={buat} disabled={!canBuild}>
            {busy || (rendering ? "Sedang render…" : "Buat video")}
          </button>
          {!s.photos.length && <p className="text-xs text-slate-500">Tambahkan minimal satu foto.</p>}

          {job && (
            <div className="card space-y-2 p-3 text-sm">
              {rendering && (
                <>
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>{job.status === "bundling" ? "Menyiapkan…" : job.status === "queued" ? "Antre…" : "Merender video…"}</span>
                    <span className="tabular-nums">{Math.round(job.progress * 100)}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full bg-orange-500 transition-all" style={{ width: `${Math.max(3, job.progress * 100)}%` }} />
                  </div>
                </>
              )}
              {job.status === "done" && job.file && (
                <>
                  <a className="btn-primary w-full justify-center bg-emerald-600 py-2.5 text-sm hover:bg-emerald-700" href={`${job.file}?download=${encodeURIComponent(fileName)}`}>
                    ⬇ Download MP4
                  </a>
                  {changedSinceRender && (
                    <button className="btn w-full justify-center" onClick={fresh ? renderUlang : buat}>
                      Ada perubahan, render ulang
                    </button>
                  )}
                </>
              )}
              {job.status === "error" && <p className="text-xs text-rose-600">Render gagal: {job.error}</p>}
            </div>
          )}
          {error && <p className="rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
        </aside>
      </div>
    </div>
  );
}

function Field({ label, className = "", children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      {children}
    </label>
  );
}
