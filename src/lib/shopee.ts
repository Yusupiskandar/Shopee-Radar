// Parsing & normalisasi payload Shopee Affiliate (product offer list).

export type Product = {
  id: string;
  shopId: string;
  categoryId: string; // catid utama dari Shopee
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
};

export type Criteria = {
  maxAgeMonths: number;
  minSold: number;
  soldMetric: "total" | "30d";
  minCommission: number;
  commissionInclusive: boolean;
  categoryId: string; // "" = semua kategori
  keywords: string; // dipisah koma; produk lolos bila namanya memuat salah satu
};

export const DEFAULT_CRITERIA: Criteria = {
  maxAgeMonths: 5,
  minSold: 300,
  soldMetric: "total",
  minCommission: 8,
  commissionInclusive: false,
  categoryId: "",
  keywords: "",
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
      if (raw.length === before) errors.push(`Blok JSON #${i + 1}: tidak ada daftar produk.`);
    } catch (e) {
      errors.push(`Blok JSON #${i + 1} tidak valid: ${(e as Error).message}`);
    }
  });

  const products: Product[] = [];
  for (const r of raw) {
    try {
      products.push(normalize(r as Record<string, unknown>, now));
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
  for (const p of list) map.set(p.id, p);
  return [...map.values()];
}

/** Kata kunci cepat untuk sub-kategori yang tidak tersedia di data Shopee. */
export const KEYWORD_PRESETS: { label: string; words: string[] }[] = [
  { label: "Bayi", words: ["bayi", "baby", "newborn", "new born", "infant"] },
  { label: "Anak", words: ["anak", "kids", "kid", "balita", "toddler", "junior", "children"] },
];

export function splitKeywords(text: string): string[] {
  return [...new Set(text.split(",").map((w) => w.trim().toLowerCase()).filter(Boolean))];
}

/** Filter kategori + kata kunci (bukan bagian skor kriteria; produk yang tidak cocok disembunyikan). */
export function inScope(p: Product, c: Criteria): boolean {
  if (c.categoryId && p.categoryId !== c.categoryId) return false;
  const words = splitKeywords(c.keywords);
  if (!words.length) return true;
  const name = p.name.toLowerCase();
  return words.some((w) => name.includes(w));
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
    "harga", "komisi_persen", "komisi_per_penjualan", "rating", "lolos_kriteria", "link_produk", "link_affiliate",
  ];
  const esc = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = rows.map((r) =>
    [
      r.id, r.name, r.shopName, r.shopLocation, new Date(r.createdAt * 1000).toISOString().slice(0, 10),
      r.ageMonths.toFixed(1), r.sold30, r.soldTotal, r.price, r.commission, r.commissionPerSale,
      r.rating.toFixed(2), `${r.check.score}/3`, r.productLink, r.affiliateLink,
    ].map(esc).join(","),
  );
  return [head.join(","), ...lines].join("\n");
}
