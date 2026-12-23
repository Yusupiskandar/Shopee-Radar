import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { guard, jsonError } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { snapshots } from "@/lib/server/schema";

export const runtime = "nodejs";

export async function GET() {
  const g = await guard("admin");
  if (g.error) return g.error;
  const db = await getDb();
  const rows = await db.select().from(snapshots).orderBy(desc(snapshots.createdAt)).limit(200);
  return NextResponse.json({ snapshots: rows });
}

/** Buat snapshot baru (satu file unggahan). Produknya dikirim terpisah per potongan. */
export async function POST(req: Request) {
  const g = await guard("admin");
  if (g.error) return g.error;
  const b = (await req.json().catch(() => ({}))) as {
    label?: string;
    listType?: string;
    categoryId?: string;
    totalCount?: number;
    fetchedAt?: string;
  };
  const fetched = b.fetchedAt ? new Date(b.fetchedAt) : new Date();
  if (Number.isNaN(fetched.getTime())) return jsonError(400, "Tanggal fetched_at tidak valid.");
  try {
    const db = await getDb();
    const [row] = await db
      .insert(snapshots)
      .values({
        label: String(b.label ?? "").slice(0, 200),
        listType: String(b.listType ?? "").slice(0, 10),
        categoryId: String(b.categoryId ?? "").slice(0, 40),
        totalCount: Number.isFinite(b.totalCount) ? Math.round(b.totalCount!) : null,
        fetchedAt: fetched,
        uploadedBy: g.user.id,
      })
      .returning();
    return NextResponse.json({ snapshot: row });
  } catch (e) {
    // Khusus admin: tampilkan pesan aslinya supaya penyebab gagal simpan terlihat di log unggahan.
    console.error("[snapshots/create]", e);
    const err = e as { message?: string; cause?: { message?: string } };
    const msg = [err?.message, err?.cause?.message].filter(Boolean).join(" · ").slice(0, 500) || String(e);
    return jsonError(500, `Gagal membuat snapshot: ${msg}`);
  }
}
