import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FPS, OUTRO_FRAMES, TRANS, type Scene, type Segment, type VideoProps, buildTimeline, sceneFrames } from "./types";

const FONT = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
const ORANGE = "#ee4d2d";
const YELLOW = "#ffd43b";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Area foto: lebar penuh, y 150–1270. Caption di bawahnya, di atas zona tombol TikTok/Reels. */
const PHOTO_TOP = 150;
const PHOTO_H = 1120;
const CAPTION_TOP = 1300;

export const Slideshow: React.FC<VideoProps> = (p) => {
  const { starts, segments, total } = buildTimeline(p);
  const last = p.scenes.length - 1;
  const hasStats = Boolean(p.product.rating || p.product.sold);
  const hasPrice = Boolean(p.product.price);

  return (
    <AbsoluteFill style={{ backgroundColor: "#111", fontFamily: FONT }}>
      {segments.map((s, i) => (
        <Sequence key={i} from={s.from} durationInFrames={s.dur + (i < segments.length - 1 ? TRANS : 0)}>
          <Photo seg={s} fadeIn={i > 0} />
        </Sequence>
      ))}

      {p.scenes.map((s, i) => (
        <Sequence key={i} from={starts[i]} durationInFrames={sceneFrames(s)}>
          {s.audio && <Audio src={s.audio} />}
          <Caption scene={s} />
        </Sequence>
      ))}

      {p.product.name && p.scenes.length > 0 && (
        <Sequence from={0} durationInFrames={sceneFrames(p.scenes[0])}>
          <NameChip name={p.product.name} />
        </Sequence>
      )}
      {hasStats && p.scenes.length > 0 && (
        <Sequence from={p.scenes.length > 1 ? starts[1] : 0} durationInFrames={total}>
          <StatsChip rating={p.product.rating} sold={p.product.sold} />
        </Sequence>
      )}
      {hasPrice && last >= 0 && (
        <Sequence from={starts[last]}>
          <PriceCard price={p.product.price} before={p.product.priceBefore} />
        </Sequence>
      )}

      <Sequence from={total - OUTRO_FRAMES}>
        <Outro title={p.outro.title} sub={p.outro.sub} />
      </Sequence>

      {p.music && <Audio src={p.music} loop volume={(f) => (f > total - OUTRO_FRAMES ? 0.3 : 0.1)} />}
      <ProgressBar total={total} />
    </AbsoluteFill>
  );
};

/* ---------- Foto: latar blur + foto utuh dengan Ken Burns ---------- */

const Photo: React.FC<{ seg: Segment; fadeIn: boolean }> = ({ seg, fadeIn }) => {
  const f = useCurrentFrame();
  const span = seg.dur + TRANS;
  const opacity = fadeIn ? interpolate(f, [0, TRANS], [0, 1], clamp) : 1;
  const zoomIn = seg.variant % 2 === 0;
  const scale = interpolate(f, [0, span], zoomIn ? [1, 1.1] : [1.1, 1], clamp);
  const pan = seg.variant % 3 === 1 ? interpolate(f, [0, span], [-30, 30], clamp) : seg.variant % 3 === 2 ? interpolate(f, [0, span], [30, -30], clamp) : 0;
  const enter = fadeIn ? interpolate(f, [0, TRANS], [1.06, 1], clamp) : 1;

  return (
    <AbsoluteFill style={{ opacity }}>
      <Img
        src={seg.src}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: "blur(48px) brightness(0.5) saturate(1.2)", transform: "scale(1.25)" }}
      />
      <div style={{ position: "absolute", left: 0, right: 0, top: PHOTO_TOP, height: PHOTO_H, overflow: "hidden" }}>
        <Img
          src={seg.src}
          style={{ width: "100%", height: "100%", objectFit: "contain", transform: `scale(${scale * enter}) translateX(${pan}px)` }}
        />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 760, background: "linear-gradient(to top, rgba(0,0,0,0.85), rgba(0,0,0,0))" }} />
    </AbsoluteFill>
  );
};

/* ---------- Caption kata demi kata, mengikuti suara ---------- */

type Word = { text: string; at: number };

function timeWords(scene: Scene): Word[][] {
  const words = scene.text.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  // Waktu tiap kata dibagi menurut panjang hurufnya, kira-kira sama dengan laju bicara.
  const weights = words.map((w) => w.length + 2);
  const sum = weights.reduce((a, b) => a + b, 0);
  const speech = Math.max(1, scene.seconds * FPS * 0.97);
  let acc = 0;
  const timed = words.map((w, i) => {
    const at = (acc / sum) * speech;
    acc += weights[i];
    return { text: w, at };
  });
  // Kelompok maksimal 4 kata / ±22 huruf, dipotong juga setelah tanda baca.
  const chunks: Word[][] = [];
  let cur: Word[] = [];
  let len = 0;
  for (const w of timed) {
    if (cur.length && (cur.length >= 4 || len + w.text.length > 22)) {
      chunks.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(w);
    len += w.text.length + 1;
    if (/[.,!?;:…]$/.test(w.text) && cur.length >= 2) {
      chunks.push(cur);
      cur = [];
      len = 0;
    }
  }
  if (cur.length) chunks.push(cur);
  return chunks;
}

const Caption: React.FC<{ scene: Scene }> = ({ scene }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const chunks = timeWords(scene);
  if (!chunks.length) return null;
  let ci = 0;
  for (let i = 0; i < chunks.length; i++) if (chunks[i][0].at <= f) ci = i;
  const chunk = chunks[ci];
  const pop = spring({ frame: f - chunk[0].at, fps, config: { damping: 14, stiffness: 220 } });
  let active = 0;
  chunk.forEach((w, i) => {
    if (w.at <= f) active = i;
  });

  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: CAPTION_TOP, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "6px 14px",
          transform: `scale(${interpolate(pop, [0, 1], [0.85, 1])})`,
          opacity: pop,
        }}
      >
        {chunk.map((w, i) => (
          <span
            key={i}
            style={{
              fontSize: 84,
              fontWeight: 900,
              lineHeight: 1.15,
              padding: "2px 14px",
              borderRadius: 16,
              color: i === active ? "#111" : "#fff",
              background: i === active ? YELLOW : "transparent",
              textShadow: i === active ? "none" : "0 5px 0 rgba(0,0,0,0.45), 0 0 28px rgba(0,0,0,0.7)",
            }}
          >
            {w.text}
          </span>
        ))}
      </div>
    </div>
  );
};

/* ---------- Kartu info produk ---------- */

function useEnter(delay = 0) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - delay, fps, config: { damping: 16, stiffness: 160 } });
}

const NameChip: React.FC<{ name: string }> = ({ name }) => {
  const e = useEnter(4);
  return (
    <div style={{ position: "absolute", top: 60, left: 50, right: 50, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 18,
          maxWidth: 980,
          background: "rgba(255,255,255,0.96)",
          color: "#111",
          borderRadius: 26,
          padding: "18px 30px",
          fontSize: 40,
          fontWeight: 700,
          lineHeight: 1.2,
          boxShadow: "0 12px 40px rgba(0,0,0,0.35)",
          transform: `translateY(${interpolate(e, [0, 1], [-140, 0])}px)`,
        }}
      >
        <span style={{ flexShrink: 0, width: 16, height: 16, borderRadius: 8, background: ORANGE }} />
        <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{name}</span>
      </div>
    </div>
  );
};

const StatsChip: React.FC<{ rating: string; sold: string }> = ({ rating, sold }) => {
  const e = useEnter(2);
  return (
    <div style={{ position: "absolute", top: 64, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 22,
          background: "rgba(0,0,0,0.6)",
          color: "#fff",
          borderRadius: 999,
          padding: "16px 36px",
          fontSize: 44,
          fontWeight: 800,
          opacity: e,
          transform: `scale(${interpolate(e, [0, 1], [0.7, 1])})`,
        }}
      >
        {rating && (
          <span>
            <span style={{ color: YELLOW }}>★</span> {rating}
          </span>
        )}
        {rating && sold && <span style={{ opacity: 0.5 }}>|</span>}
        {sold && <span>{sold} terjual</span>}
      </div>
    </div>
  );
};

const digits = (s: string) => Number(s.replace(/[^\d]/g, "")) || 0;

const PriceCard: React.FC<{ price: string; before: string }> = ({ price, before }) => {
  const e = useEnter(3);
  const p = digits(price);
  const b = digits(before);
  const off = p && b > p ? Math.round((1 - p / b) * 100) : 0;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: PHOTO_TOP + PHOTO_H - 300, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          position: "relative",
          background: "#fff",
          borderRadius: 36,
          padding: "26px 56px 30px",
          textAlign: "center",
          boxShadow: "0 20px 60px rgba(0,0,0,0.45)",
          transform: `translateY(${interpolate(e, [0, 1], [80, 0])}px) rotate(${interpolate(e, [0, 1], [-4, -2])}deg)`,
          opacity: e,
        }}
      >
        {before && b > p && <div style={{ fontSize: 44, fontWeight: 600, color: "#94a3b8", textDecoration: "line-through" }}>{before}</div>}
        <div style={{ fontSize: 112, fontWeight: 900, color: ORANGE, lineHeight: 1.05 }}>{price}</div>
        {off > 0 && (
          <div
            style={{
              position: "absolute",
              top: -34,
              right: -40,
              background: "#e11d48",
              color: "#fff",
              fontSize: 46,
              fontWeight: 900,
              borderRadius: 999,
              padding: "12px 24px",
              transform: "rotate(8deg)",
            }}
          >
            -{off}%
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------- Penutup & progres ---------- */

const Outro: React.FC<{ title: string; sub: string }> = ({ title, sub }) => {
  const f = useCurrentFrame();
  const e = useEnter(0);
  const bounce = Math.abs(Math.sin((f / FPS) * Math.PI * 2)) * 18;
  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 700,
          background: `linear-gradient(160deg, ${ORANGE}, #ff7a45)`,
          borderTopLeftRadius: 60,
          borderTopRightRadius: 60,
          transform: `translateY(${interpolate(e, [0, 1], [700, 0])}px)`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          paddingTop: 90,
          color: "#fff",
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: 92, fontWeight: 900, lineHeight: 1.1, padding: "0 60px" }}>{title}</div>
        {sub && <div style={{ marginTop: 24, fontSize: 48, fontWeight: 600, opacity: 0.95, padding: "0 60px" }}>{sub}</div>}
        <svg width="110" height="110" viewBox="0 0 24 24" style={{ marginTop: 36, transform: `translateY(${bounce}px)` }}>
          <path d="M12 4v14M5 12l7 7 7-7" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </AbsoluteFill>
  );
};

const ProgressBar: React.FC<{ total: number }> = ({ total }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: "absolute", top: 0, left: 0, height: 12, width: `${(f / Math.max(1, total - 1)) * 100}%`, background: ORANGE }} />
  );
};
