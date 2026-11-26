// Tipe dan hitungan waktu yang dipakai bersama oleh komposisi Remotion, halaman /video, dan skrip render.
// File di folder ini hanya boleh memakai import relatif (bundler Remotion tidak mengenal alias "@/").

export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;
/** Jeda setelah suara tiap adegan sebelum adegan berikutnya (frame). */
export const GAP = 6;
/** Lama crossfade antar foto (frame). */
export const TRANS = 10;
/** Lama layar penutup (frame). */
export const OUTRO_FRAMES = 75;

export type Scene = {
  text: string;
  audio: string; // URL file WAV
  seconds: number; // durasi suara
  images: string[]; // URL foto yang tampil selama adegan ini
};

export type ProductInfo = {
  name: string;
  price: string;
  priceBefore: string;
  rating: string;
  sold: string;
};

export type VideoProps = {
  scenes: Scene[];
  product: ProductInfo;
  outro: { title: string; sub: string };
  music: string; // URL musik latar, kosong = tanpa musik
};

export const sceneFrames = (s: Scene) => Math.max(1, Math.ceil(s.seconds * FPS)) + GAP;

export const totalFrames = (p: VideoProps) => p.scenes.reduce((n, s) => n + sceneFrames(s), 0) + OUTRO_FRAMES;

export type Segment = { src: string; from: number; dur: number; variant: number };

/** Susun urutan foto di sepanjang video. Foto terakhir tetap tampil sampai penutup selesai. */
export function buildTimeline(p: VideoProps) {
  const starts: number[] = [];
  const segments: Segment[] = [];
  let t = 0;
  p.scenes.forEach((s) => {
    starts.push(t);
    const dur = sceneFrames(s);
    const imgs = s.images.length ? s.images : segments.length ? [segments[segments.length - 1].src] : [];
    imgs.forEach((src, k) => {
      const a = t + Math.round((dur * k) / imgs.length);
      const b = t + Math.round((dur * (k + 1)) / imgs.length);
      const prev = segments[segments.length - 1];
      // Foto yang sama berturut-turut digabung supaya tidak "berkedip".
      if (prev && prev.src === src && prev.from + prev.dur === a) prev.dur += b - a;
      else segments.push({ src, from: a, dur: b - a, variant: segments.length });
    });
    t += dur;
  });
  if (segments.length) segments[segments.length - 1].dur += OUTRO_FRAMES;
  return { starts, segments, total: t + OUTRO_FRAMES };
}

export const EMPTY_PROPS: VideoProps = {
  scenes: [],
  product: { name: "", price: "", priceBefore: "", rating: "", sold: "" },
  outro: { title: "Cek keranjang kuning", sub: "Link produk ada di bio" },
  music: "",
};
