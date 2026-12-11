// Simpan & baca produk. affiliateLink tidak pernah disimpan maupun dikirim (link milik akun admin).
import { eq, sql } from "drizzle-orm";
import type { Product } from "@/lib/shopee";
import { getDb } from "./db";
import { productHistory, products, snapshots } from "./schema";

const DAY = 86400;
const MONTH_DAYS = 30.44;

type Row = typeof products.$inferSelect;

/** Umur & momentum dihitung saat dibaca, supaya umur produk tidak berhenti di tanggal unggah. */
export function rowToProduct(r: Row, now = Date.now() / 1000): Product {
  return {
    id: r.id,
    shopId: r.shopId,
    categoryId: r.categoryId,
    sources: r.sources,
    name: r.name,
    shopName: r.shopName,
    shopLocation: r.shopLocation,
    image: r.image,
    createdAt: r.createdAtShopee,
    ageMonths: r.createdAtShopee ? (now - r.createdAtShopee) / DAY / MONTH_DAYS : Infinity,
    sold30: r.sold30,
    soldTotal: r.soldTotal,
    soldTotalText: r.soldTotalText,
    price: r.price,
    priceBefore: r.priceBefore,
    discount: r.discount,
    commission: r.commission,
    commissionSeller: r.commissionSeller,
    commissionDefault: r.commissionDefault,
    commissionMax: r.commissionMax,
    commissionPerSale: r.commissionPerSale,
    rating: r.rating,
    ratingCount: r.ratingCount,
    likes: r.likes,
    stock: r.stock,
    momentum: r.soldTotal > 0 ? Math.min(1, r.sold30 / r.soldTotal) : 0,
    productLink: r.productLink,
    affiliateLink: "",
    official: r.official,
    verified: r.verified,
    dataAt: Math.floor(r.updatedAt.getTime() / 1000),
  };
}

export async function listProducts(): Promise<Product[]> {
  const db = await getDb();
  const rows = await db.select().from(products);
  const now = Date.now() / 1000;
  return rows.map((r) => rowToProduct(r, now));
}

const int = (v: unknown) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);
const flt = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const str = (v: unknown, max = 2000) => String(v ?? "").slice(0, max);

/** Bersihkan data kiriman browser (jangan percaya bentuknya begitu saja). */
function clean(p: Partial<Product>) {
  const id = str(p.id, 40);
  if (!/^\d+$/.test(id)) return null;
  return {
    id,
    shopId: str(p.shopId, 40),
    categoryId: str(p.categoryId, 40),
    name: str(p.name, 500) || "(tanpa nama)",
    shopName: str(p.shopName, 200),
    shopLocation: str(p.shopLocation, 200),
    image: str(p.image, 200),
    createdAtShopee: int(p.createdAt),
    official: Boolean(p.official),
    verified: Boolean(p.verified),
    productLink: /^https:\/\//.test(str(p.productLink)) ? str(p.productLink) : "",
    sold30: int(p.sold30),
    soldTotal: int(p.soldTotal),
    soldTotalText: str(p.soldTotalText, 40),
    price: flt(p.price),
    priceBefore: flt(p.priceBefore),
    discount: str(p.discount, 40),
    commission: flt(p.commission),
    commissionSeller: flt(p.commissionSeller),
    commissionDefault: flt(p.commissionDefault),
    commissionMax: flt(p.commissionMax),
    commissionPerSale: int(p.commissionPerSale),
    rating: flt(p.rating),
    ratingCount: int(p.ratingCount),
    likes: int(p.likes),
    stock: int(p.stock),
    sources: Array.isArray(p.sources) ? p.sources.map((s) => str(s, 10)).slice(0, 10) : [],
  };
}

/** Upsert satu potongan produk ke snapshot, catat riwayat, perbarui jumlah produk snapshot. */
export async function saveChunk(snapshotId: number, input: Partial<Product>[]): Promise<number> {
  const byId = new Map<string, NonNullable<ReturnType<typeof clean>>>();
  for (const p of input) {
    const c = clean(p);
    if (c) byId.set(c.id, c);
  }
  const rows = [...byId.values()];
  if (!rows.length) return 0;
  const db = await getDb();
  await db.transaction(async (tx) => {
    await tx
      .insert(products)
      .values(rows.map((r) => ({ ...r, lastSnapshotId: snapshotId, updatedAt: new Date() })))
      .onConflictDoUpdate({
        target: products.id,
        set: {
          shopId: sql`excluded.shop_id`,
          categoryId: sql`excluded.category_id`,
          name: sql`excluded.name`,
          shopName: sql`excluded.shop_name`,
          shopLocation: sql`excluded.shop_location`,
          image: sql`excluded.image`,
          createdAtShopee: sql`excluded.created_at_shopee`,
          official: sql`excluded.official`,
          verified: sql`excluded.verified`,
          productLink: sql`excluded.product_link`,
          sold30: sql`excluded.sold30`,
          soldTotal: sql`excluded.sold_total`,
          soldTotalText: sql`excluded.sold_total_text`,
          price: sql`excluded.price`,
          priceBefore: sql`excluded.price_before`,
          discount: sql`excluded.discount`,
          commission: sql`excluded.commission`,
          commissionSeller: sql`excluded.commission_seller`,
          commissionDefault: sql`excluded.commission_default`,
          commissionMax: sql`excluded.commission_max`,
          commissionPerSale: sql`excluded.commission_per_sale`,
          rating: sql`excluded.rating`,
          ratingCount: sql`excluded.rating_count`,
          likes: sql`excluded.likes`,
          stock: sql`excluded.stock`,
          // Sumber (XTRA, Sample, dst.) digabung, bukan ditimpa.
          sources: sql`(select coalesce(array_agg(distinct s), '{}') from unnest(${products.sources} || excluded.sources) as s)`,
          lastSnapshotId: sql`excluded.last_snapshot_id`,
          updatedAt: sql`excluded.updated_at`,
        },
      });
    await tx
      .insert(productHistory)
      .values(
        rows.map((r) => ({
          snapshotId,
          productId: r.id,
          sold30: r.sold30,
          soldTotal: r.soldTotal,
          price: r.price,
          commission: r.commission,
          stock: r.stock,
        })),
      )
      .onConflictDoNothing();
    await tx
      .update(snapshots)
      .set({ productCount: sql`(select count(*)::int from ${productHistory} where ${productHistory.snapshotId} = ${snapshotId})` })
      .where(eq(snapshots.id, snapshotId));
  });
  return rows.length;
}
