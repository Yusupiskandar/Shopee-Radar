// Generator script untuk dijalankan di Console DevTools pada tab affiliate.shopee.co.id
// (memakai sesi login milik user sendiri, jadi tidak perlu cookie/kredensial di app ini).

import { CATEGORY_NAMES, LIST_TYPES, categoryLabel } from "./shopee";

export const API_BASE = "https://affiliate.shopee.co.id/api/v3/offer/product/list";

export type FetchParams = Record<string, string>;

export const DEFAULT_PARAMS: FetchParams = paramsFor("3", "100633");

/** Susun parameter untuk satu daftar portal. Hanya list_type 3 (per kategori) yang memakai match_id. */
export function paramsFor(listType: string, categoryId: string, sortType = "1"): FetchParams {
  const p: FetchParams = { list_type: listType, sort_type: sortType, client_type: "1" };
  if (listType === "3") Object.assign(p, { match_type: "2", match_id: categoryId });
  return p;
}

/** Nama yang mudah dibaca untuk nama file, mis. "Komisi XTRA" atau "Bayi & Anak". */
export function paramsFileTitle(p: FetchParams): string {
  const title =
    p.list_type === "3" && p.match_id
      ? CATEGORY_NAMES[p.match_id] ?? "Kategori " + p.match_id
      : p.list_type === "0"
        ? "Semua Produk"
        : LIST_TYPES[p.list_type ?? ""] ?? "Daftar " + (p.list_type ?? "");
  return title.replace(/[\\/:*?"<>|]+/g, "-").trim(); // karakter terlarang di nama file Windows
}

export function paramsLabel(p: FetchParams): string {
  if (p.list_type === "3" && p.match_id) return "Kategori " + categoryLabel(p.match_id);
  return LIST_TYPES[p.list_type ?? ""] ?? "list_type " + p.list_type;
}

/** Ambil parameter dari Request URL yang disalin dari tab Network (tanpa offset/limit). */
export function paramsFromUrl(url: string): FetchParams | null {
  try {
    const u = new URL(url.trim());
    if (!u.pathname.includes("/offer/product/list")) return null;
    const out: FetchParams = {};
    u.searchParams.forEach((v, k) => {
      if (k !== "page_offset" && k !== "page_limit") out[k] = v;
    });
    return out;
  } catch {
    return null;
  }
}

/**
 * Ukuran halaman dicoba dari terbesar. Ukuran dianggap "diterima" bila server mengembalikan
 * sebanyak yang diminta (atau sisa total). Shopee bisa membalas ukuran yang tidak didukung
 * dengan 1 item saja, jadi kita turun ke kandidat berikutnya, minimal 20 (nilai bawaan portal).
 */
export function pageSizeCandidates(maxLimit: number): number[] {
  const base = [500, 200, 100, 50, 20];
  // Nilai di bawah 20 / tidak valid diabaikan: 1 item per request terlalu lambat.
  const max = Number.isFinite(maxLimit) ? Math.min(500, Math.max(20, Math.round(maxLimit))) : 500;
  return [...new Set([max, ...base.filter((n) => n < max)])];
}

export function buildSnippet(params: FetchParams, target: number, pageLimit: number): string {
  return `// Shopee Radar — jalankan di Console pada tab affiliate.shopee.co.id (dalam keadaan login)
(async () => {
  const BASE = ${JSON.stringify(API_BASE)};
  const PARAMS = ${JSON.stringify(params)};
  const LABEL = ${JSON.stringify(paramsLabel(params))};
  const FILE_TITLE = ${JSON.stringify(paramsFileTitle(params))};
  const TARGET = ${target};
  const SIZES = ${JSON.stringify(pageSizeCandidates(pageLimit))};
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const log = (...a) => console.log("[Shopee Radar]", ...a);

  const S = (window.__shopeeRadar = { list: [], seen: new Set(), total: null, done: false });
  // Bisa dipanggil manual kapan saja untuk mengunduh data yang sudah terkumpul:
  window.shopeeRadarDownload = () => {
    const out = { list: S.list, page_offset: 0, page_limit: S.list.length, total_count: S.total, params: PARAMS, label: LABEL, fetched_at: new Date().toISOString(), complete: S.done };
    const text = JSON.stringify(out);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const d = new Date(), pad = (n) => String(n).padStart(2, "0");
    const tanggal = pad(d.getDate()) + "-" + pad(d.getMonth() + 1) + "-" + d.getFullYear() + " " + pad(d.getHours()) + "." + pad(d.getMinutes());
    // Contoh: "Shopee - Bayi & Anak - 500 produk - 22-11-2026 01.07.json"
    a.download = "Shopee - " + FILE_TITLE + " - " + S.list.length + " produk" + (S.done ? "" : " (sebagian)") + " - " + tanggal + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    try { copy(text); } catch (e) {}
    log("File diunduh ke folder Downloads: " + a.download + " (" + S.list.length + " produk)");
  };

  // Ambil satu halaman, dengan retry saat jaringan putus / server error.
  async function getPage(offset, limit) {
    for (let attempt = 1; attempt <= 5; attempt++) {
      try {
        const qs = new URLSearchParams({ ...PARAMS, page_offset: offset, page_limit: limit });
        const res = await fetch(BASE + "?" + qs, { credentials: "include" });
        const json = await res.json().catch(() => null);
        const data = json && (json.data || json);
        if (res.ok && data && Array.isArray(data.list)) return data;
        log("Respons tidak valid (HTTP " + res.status + "), percobaan " + attempt + "/5", json);
        if (res.status === 401 || res.status === 403) return null; // sesi login habis
      } catch (e) {
        log("Jaringan error (" + e.message + "), percobaan " + attempt + "/5");
      }
      await sleep(2000 * attempt);
    }
    return null;
  }

  function add(list) {
    let n = 0;
    for (const it of list) if (!S.seen.has(it.item_id)) { S.seen.add(it.item_id); S.list.push(it); n++; }
    return n;
  }

  // 1) Cari ukuran halaman terbesar yang benar-benar diterima server.
  let limit = 20, offset = 0;
  for (const size of SIZES) {
    const want = Math.min(size, TARGET);
    const data = await getPage(0, want);
    if (!data) break;
    S.total = data.total_count ?? S.total;
    const expected = Math.min(want, S.total ?? want);
    log("Uji page_limit=" + want + " → server memberi " + data.list.length + " item");
    if (data.list.length >= expected || size === SIZES[SIZES.length - 1]) {
      limit = want; add(data.list); offset = data.list.length;
      break;
    }
    await sleep(500);
  }
  log("Memakai page_limit=" + limit + ", total di " + LABEL + ": " + S.total);

  // 2) Ambil halaman berikutnya.
  let failed = false;
  while (S.list.length < TARGET && (S.total == null || offset < S.total) && offset > 0) {
    await sleep(700 + Math.random() * 800);
    const data = await getPage(offset, Math.min(limit, TARGET - S.list.length));
    if (!data) { failed = true; break; }
    S.total = data.total_count ?? S.total;
    const n = add(data.list);
    log("offset " + offset + ": +" + n + " → " + S.list.length + "/" + Math.min(TARGET, S.total ?? TARGET));
    if (data.list.length === 0) break;
    offset += data.list.length;
  }

  S.done = !failed;
  if (failed) log("Berhenti karena error. Data yang sudah terkumpul tetap diunduh.");
  if (S.list.length) window.shopeeRadarDownload();
  else log("Tidak ada data. Pastikan Anda login di affiliate.shopee.co.id.");
})();`;
}
