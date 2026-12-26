// Parsing & normalisasi payload Shopee Affiliate (product offer list).

/** Daftar penawaran di portal (parameter list_type). */
export const LIST_TYPES: Record<string, string> = {
  "0": "Semua",
  "2": "Terlaris",
  "3": "Per kategori",
  "7": "Komisi XTRA",
  "9": "Sample Gratis",
};

/** Kategori utama Shopee (match_id = catid produk). Tambahkan di sini bila menemukan ID baru. */
export const CATEGORY_NAMES: Record<string, string> = {
  "100001": "Kesehatan",
  "100010": "Elektronik",
  "100014": "Fashion Muslim",
  "100017": "Pakaian Wanita",
  "100629": "Makanan & Minuman",
  "100630": "Kecantikan",
  "100633": "Bayi & Anak",
  "100636": "Perlengkapan Rumah",
  "100638": "Buku & Alat Tulis",
  "100641": "Otomotif",
  "100644": "Komputer & Aksesoris",
};

export const categoryLabel = (id: string) => CATEGORY_NAMES[id] ?? `ID ${id}`;

export type Product = {
  id: string;
  shopId: string;
  categoryId: string; // catid utama dari Shopee
  sources?: string[]; // list_type asal produk (dari file unduhan script); data lama bisa kosong
  name: string;
  shopName: string;
  shopLocation: string;
  image: string;
  createdAt: number; // epoch detik
  ageMonths: number;
  sold30: number;
  soldTotal: number;
  soldTotalText: string;
  price: number;
  priceBefore: number;
  discount: string;
  commission: number; // persen, dipakai untuk filter
  commissionSeller: number;
  commissionDefault: number;
  commissionMax: number;
  commissionPerSale: number; // Rupiah
  rating: number;
  ratingCount: number;
  likes: number;
  stock: number;
  momentum: number; // sold30 / soldTotal (0..1)
  productLink: string;
  affiliateLink: string;
  official: boolean;
  verified: boolean;
  dataAt?: number; // epoch detik data terakhir diperbarui (versi online)
};

export type Criteria = {
  maxAgeMonths: number;
  minSold: number;
  soldMetric: "total" | "30d";
  minCommission: number;
  commissionInclusive: boolean;
  categoryId: string; // "" = semua kategori
  signals: SignalKey[]; // [] = semua sinyal
};

export const DEFAULT_CRITERIA: Criteria = {
  maxAgeMonths: 5,
  minSold: 300,
  soldMetric: "total",
  minCommission: 8,
  commissionInclusive: false,
  categoryId: "",
  signals: [],
};

export type Check = { age: boolean; sold: boolean; commission: boolean; score: number };

const DAY = 86400;
const MONTH_DAYS = 30.44;

export function parsePercent(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v !== "string") return 0;
  const n = parseFloat(v.replace("%", "").replace(",", ".").trim());
  return Number.isFinite(n) ? n : 0;
}

function num(v: unknown): number {
  const n = typeof v === "string" ? parseFloat(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : 0;
}

// Harga Shopee disimpan dalam satuan 1/100000 Rupiah.
function price(v: unknown): number {
  return num(v) / 100000;
}

/** Pisahkan teks yang mungkin berisi beberapa objek JSON yang ditempel berurutan. */
function splitJsonChunks(text: string): string[] {
  const chunks: string[] = [];
  let depth = 0;
  let start = -1;
  let inStr = false;
  let esc = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{" || c === "[") {
      if (depth === 0) start = i;
      depth++;
    } else if (c === "}" || c === "]") {
      depth--;
      if (depth === 0 && start >= 0) {
        chunks.push(text.slice(start, i + 1));
        start = -1;
      }
    }
  }
  return chunks;
}

/** Cari array item penawaran di dalam struktur apa pun (list, data.list, array langsung). */
function findItems(node: unknown, out: unknown[]): void {
  if (Array.isArray(node)) {
    if (node.some((x) => x && typeof x === "object" && "batch_item_for_item_card_full" in x)) {
      out.push(...node);
      return;
    }
    node.forEach((x) => findItems(x, out));
  } else if (node && typeof node === "object") {
    Object.values(node).forEach((x) => findItems(x, out));
  }
}

export type ParseResult = { products: Product[]; chunks: number; errors: string[]; totalCount?: number };

export function parsePayload(text: string, now = Date.now() / 1000): ParseResult {
  const errors: string[] = [];
  const raw: unknown[] = [];
  const rawSource: (string | undefined)[] = [];
  let totalCount: number | undefined;
  const trimmed = text.trim();
  if (!trimmed) return { products: [], chunks: 0, errors: ["Payload kosong."] };

  let chunks: string[];
  try {
    JSON.parse(trimmed);
    chunks = [trimmed];
  } catch {
    chunks = splitJsonChunks(trimmed);
  }
  if (chunks.length === 0) errors.push("Tidak ditemukan JSON yang valid.");

  chunks.forEach((chunk, i) => {
    try {
      const obj = JSON.parse(chunk);
      if (obj && typeof obj === "object") {
        const tc = (obj as Record<string, unknown>).total_count ?? (obj as { data?: { total_count?: unknown } }).data?.total_count;
        if (typeof tc === "number") totalCount = tc;
      }
      const before = raw.length;
      findItems(obj, raw);
      // File dari script menyimpan parameter permintaan, termasuk list_type.
      const lt = (obj as { params?: { list_type?: unknown } } | null)?.params?.list_type;
      for (let k = before; k < raw.length; k++) rawSource[k] = lt != null ? String(lt) : undefined;
      if (raw.length === before) errors.push(`Blok JSON #${i + 1}: tidak ada daftar produk.`);
    } catch (e) {
      errors.push(`Blok JSON #${i + 1} tidak valid: ${(e as Error).message}`);
    }
  });

  const products: Product[] = [];
  for (let k = 0; k < raw.length; k++) {
    try {
      const p = normalize(raw[k] as Record<string, unknown>, now);
      if (rawSource[k]) p.sources = [rawSource[k]!];
      products.push(p);
    } catch {
      /* lewati item rusak */
    }
  }
  return { products: dedupe(products), chunks: chunks.length, errors, totalCount };
}

function normalize(it: Record<string, unknown>, now: number): Product {
  const c = it.batch_item_for_item_card_full as Record<string, unknown>;
  const ctime = num(c.ctime);
  const seller = parsePercent(it.seller_commission_rate);
  const def = parsePercent(it.default_commission_rate);
  const max = parsePercent(it.max_commission_rate);
  const commission = Math.max(seller, def, max);
  const p = price(c.price ?? c.price_min);
  const sold30 = num(c.sold);
  const soldTotal = num(c.historical_sold);
  const rating = (c.item_rating as { rating_star?: number; rating_count?: number[] }) ?? {};
  return {
    id: String(it.item_id ?? c.itemid),
    shopId: String(c.shopid ?? ""),
    categoryId: String(c.catid ?? ""),
    name: String(c.name ?? "(tanpa nama)"),
    shopName: String(c.shop_name ?? ""),
    shopLocation: String(c.shop_location ?? ""),
    image: String(c.image ?? ""),
    createdAt: ctime,
    ageMonths: ctime ? (now - ctime) / DAY / MONTH_DAYS : Infinity,
    sold30,
    soldTotal,
    soldTotalText: String(c.historical_sold_text ?? soldTotal),
    price: p,
    priceBefore: price(c.price_before_discount),
    discount: String(c.discount ?? ""),
    commission,
    commissionSeller: seller,
    commissionDefault: def,
    commissionMax: max,
    commissionPerSale: Math.round((p * commission) / 100),
    rating: num(rating.rating_star),
    ratingCount: Array.isArray(rating.rating_count) ? num(rating.rating_count[0]) : 0,
    likes: num(c.liked_count),
    stock: num(c.stock),
    momentum: soldTotal > 0 ? Math.min(1, sold30 / soldTotal) : 0,
    productLink: String(it.product_link ?? `https://shopee.co.id/product/${c.shopid}/${c.itemid}`),
    affiliateLink: String(it.long_link ?? ""),
    official: Boolean(c.is_official_shop),
    verified: Boolean(c.shopee_verified),
  };
}

export function dedupe(list: Product[]): Product[] {
  const map = new Map<string, Product>();
  for (const p of list) {
    const old = map.get(p.id);
    // Data terbaru dipakai, tapi sumber (XTRA, Sample, dst.) digabung.
    const sources = [...new Set([...(old?.sources ?? []), ...(p.sources ?? [])])];
    map.set(p.id, sources.length ? { ...p, sources } : p);
  }
  return [...map.values()];
}

/** Filter kategori & sinyal (bukan bagian skor kriteria; produk di luar pilihan disembunyikan). */
export function inScope(p: Product, c: Criteria): boolean {
  if (c.categoryId && p.categoryId !== c.categoryId) return false;
  if (c.signals?.length && !c.signals.includes(signal(p).key)) return false;
  return true;
}

export function check(p: Product, c: Criteria): Check {
  const age = p.ageMonths < c.maxAgeMonths;
  const soldVal = c.soldMetric === "total" ? p.soldTotal : p.sold30;
  const sold = soldVal >= c.minSold;
  const commission = c.commissionInclusive ? p.commission >= c.minCommission : p.commission > c.minCommission;
  return { age, sold, commission, score: +age + +sold + +commission };
}

export function imageUrl(id: string, thumb = true): string {
  return id ? `https://down-id.img.susercontent.com/file/${id}${thumb ? "_tn" : ""}` : "";
}

export const rupiah = (n: number) =>
  "Rp" + Math.round(n).toLocaleString("id-ID");

export const compact = (n: number) =>
  n >= 1000 ? (n / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + "rb" : String(n);

export function formatDate(epoch: number): string {
  if (!epoch) return "-";
  return new Date(epoch * 1000).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

export function toCsv(rows: (Product & { check: Check })[]): string {
  const head = [
    "item_id", "nama", "toko", "lokasi", "dibuat", "umur_bulan", "terjual_30h", "terjual_total",
    "harga", "komisi_persen", "komisi_per_penjualan", "rating", "momentum_persen", "sinyal", "akselerasi", "lolos_kriteria", "link_produk",
  ];
  const esc = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = rows.map((r) =>
    [
      r.id, r.name, r.shopName, r.shopLocation, new Date(r.createdAt * 1000).toISOString().slice(0, 10),
      r.ageMonths.toFixed(1), r.sold30, r.soldTotal, r.price, r.commission, r.commissionPerSale,
      r.rating.toFixed(2), Math.round(r.momentum * 100), signal(r).label, signal(r).accelText, `${r.check.score}/3`, r.productLink,
    ].map(esc).join(","),
  );
  return [head.join(","), ...lines].join("\n");
}

/**
 * Shopee membulatkan angka terjual: di atas 1.000 dibulatkan ke bawah per ribuan ("6RB+" = 6.000–6.999),
 * dan dibatasi di 10.000 ("10RB+" = 10.000 atau lebih). Fungsi ini memberi rentang nilai sebenarnya.
 */
export const SOLD_CAP = 10000;
export function soldRange(n: number): [number, number] {
  if (n >= SOLD_CAP) return [n, Infinity];
  if (n >= 1000 && n % 1000 === 0) return [n, n + 999];
  return [n, n];
}

/**
 * Sinyal momentum yang memperhitungkan umur produk.
 * Akselerasi = terjual 30 hari ÷ rata-rata terjual per bulan sejak produk dibuat.
 *   > 1 → bulan ini lebih laris dari biasanya (sedang naik), ≈ 1 → stabil, < 1 → melambat.
 * Karena angka Shopee dibulatkan, akselerasi dihitung sebagai rentang [min, maks] dan label hanya
 * diberikan bila seluruh rentang mendukungnya (konservatif). Produk < 1 bulan belum bisa dibandingkan.
 */
export type SignalKey = "meledak" | "naik" | "stabil" | "melambat" | "lewat" | "mapan" | "baru" | "na";
export type Signal = { key: SignalKey; label: string; accel: number; accelText: string; note: string };

export const SIGNAL_STYLE: Record<SignalKey, string> = {
  meledak: "bg-emerald-600 text-white",
  naik: "bg-emerald-100 text-emerald-800",
  stabil: "bg-slate-100 text-slate-700",
  melambat: "bg-amber-100 text-amber-800",
  lewat: "bg-red-100 text-red-700",
  mapan: "bg-violet-100 text-violet-800",
  baru: "bg-sky-100 text-sky-800",
  na: "bg-slate-50 text-slate-400",
};

/** Urutan tampil sinyal (dari paling panas). */
export const SIGNAL_ORDER: SignalKey[] = ["meledak", "naik", "stabil", "melambat", "lewat", "mapan", "baru", "na"];

export const SIGNAL_LABELS: Record<SignalKey, string> = {
  meledak: "Naik daun", naik: "Naik", stabil: "Stabil", melambat: "Melambat", lewat: "Lewat tren",
  mapan: "Laris lama", baru: "Baru", na: "—",
};

const fmt = (n: number) => (Number.isFinite(n) ? Math.round(n).toLocaleString("id-ID") : "∞");
const fmtX = (n: number) => (n >= 10 ? n.toFixed(0) : n.toFixed(1));

export function signal(p: Pick<Product, "ageMonths" | "sold30" | "soldTotal">): Signal {
  const age = p.ageMonths; // bisa null untuk data lama (Infinity tidak tersimpan di JSON)
  const mk = (key: SignalKey, accel: number, accelText: string, note: string): Signal => ({ key, label: SIGNAL_LABELS[key], accel, accelText, note });
  if (age == null || !Number.isFinite(age) || age <= 0 || p.soldTotal <= 0) {
    return mk("na", -1, "", "Umur atau total terjual tidak diketahui.");
  }
  const [s30lo, s30hi] = soldRange(p.sold30);
  const [totLo, totHi] = soldRange(p.soldTotal);
  if (age < 1) {
    const days = Math.max(1, Math.round(age * MONTH_DAYS));
    return mk("baru", -0.5, "", `Baru ${days} hari, belum bisa dibandingkan. Laju ≈ ${fmt((totLo / days) * MONTH_DAYS)}+ terjual/bulan.`);
  }
  // Rentang akselerasi: paling kecil = 30 hari terendah ÷ rata-rata tertinggi, dan sebaliknya.
  const lo = s30lo / (Math.max(totHi, s30lo) / age);
  const hi = Math.min(s30hi, totHi) / (totLo / age);
  const avgText = totHi === totLo ? fmt(totLo / age) : `${fmt(totLo / age)}–${fmt(totHi / age)}`;
  const base = `30 hari terakhir ${fmt(s30lo)}${s30hi > s30lo ? "+" : ""} terjual; rata-rata ${avgText}/bulan selama ${age.toFixed(1)} bulan`;

  if (totHi === Infinity) {
    // Total mentok di 10RB+: rata-rata bulanan sebenarnya tidak diketahui (hanya batas bawah).
    if (hi < 0.8) return mk(hi < 0.4 ? "lewat" : "melambat", hi, `≤×${fmtX(hi)}`, `${base}. Total di atas 10rb (dibatasi Shopee), jadi akselerasi paling tinggi ×${fmtX(hi)}.`);
    return mk("mapan", 0.9, "10rb+", `${base}. Total terjual sudah di atas 10rb (Shopee membatasi angkanya), jadi naik/turunnya tidak bisa dihitung. Produk terbukti laris dalam jangka panjang.`);
  }
  const accelText = Math.abs(hi - lo) < 0.15 ? `×${fmtX(lo)}` : `×${fmtX(lo)}–${fmtX(hi)}`;
  const note = `${base} (${accelText.replace("×", "akselerasi ×")}).`;
  // Label hanya bila seluruh rentang setuju; selain itu dianggap stabil/tidak pasti.
  if (lo >= 2) return mk("meledak", lo, accelText, note);
  if (lo >= 1.2) return mk("naik", lo, accelText, note);
  if (hi < 0.4) return mk("lewat", hi, accelText, note);
  if (hi < 0.8) return mk("melambat", hi, accelText, note);
  return mk("stabil", (lo + hi) / 2, accelText, note);
}
