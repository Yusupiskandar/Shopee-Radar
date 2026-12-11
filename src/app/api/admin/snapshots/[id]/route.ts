import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { guard, jsonError } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { saveChunk } from "@/lib/server/products";
import { products, snapshots } from "@/lib/server/schema";

export const runtime = "nodejs";

const MAX_CHUNK = 1000;

async function snapshotId(params: Promise<{ id: string }>) {
  const id = Number((await params).id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Tambah satu potongan produk (±500) ke snapshot. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guard("admin");
  if (g.error) return g.error;
  const id = await snapshotId(params);
  if (!id) return jsonError(400, "ID snapshot tidak valid.");
  const b = (await req.json().catch(() => ({}))) as { products?: unknown };
  if (!Array.isArray(b.products)) return jsonError(400, "Kirim { products: [...] }.");
  if (b.products.length > MAX_CHUNK) return jsonError(413, `Maksimal ${MAX_CHUNK} produk per kiriman.`);
  const db = await getDb();
  const [s] = await db.select({ id: snapshots.id }).from(snapshots).where(eq(snapshots.id, id)).limit(1);
  if (!s) return jsonError(404, "Snapshot tidak ditemukan.");
  const saved = await saveChunk(id, b.products);
  return NextResponse.json({ saved });
}

/** Hapus snapshot beserta riwayatnya. Produk yang terakhir diperbarui oleh snapshot ini ikut dihapus. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guard("admin");
  if (g.error) return g.error;
  const id = await snapshotId(params);
  if (!id) return jsonError(400, "ID snapshot tidak valid.");
  const db = await getDb();
  const removed = await db.transaction(async (tx) => {
    const del = await tx.delete(products).where(eq(products.lastSnapshotId, id)).returning({ id: products.id });
    await tx.delete(snapshots).where(eq(snapshots.id, id));
    return del.length;
  });
  return NextResponse.json({ ok: true, productsRemoved: removed });
}
