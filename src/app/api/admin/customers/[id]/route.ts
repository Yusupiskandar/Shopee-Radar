import bcrypt from "bcryptjs";
import { and, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { guard, jsonError } from "@/lib/server/auth";
import { cleanPayment, extend } from "@/lib/server/customers";
import { getDb } from "@/lib/server/db";
import { users } from "@/lib/server/schema";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

async function customerId(params: Ctx["params"]) {
  const id = Number((await params).id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Perpanjang sewa + catat pembayaran. */
export async function POST(req: Request, { params }: Ctx) {
  const g = await guard("admin");
  if (g.error) return g.error;
  const id = await customerId(params);
  if (!id) return jsonError(400, "ID tidak valid.");
  const pay = cleanPayment((await req.json().catch(() => ({}))) as object);
  if (typeof pay === "string") return jsonError(400, pay);
  const db = await getDb();
  const until = await extend(db, id, pay, g.user.id);
  if (!until) return jsonError(404, "Pelanggan tidak ditemukan.");
  return NextResponse.json({ ok: true, activeUntil: until });
}

/** Ubah data pelanggan: nonaktifkan/aktifkan, reset password, nama, nomor HP. */
export async function PATCH(req: Request, { params }: Ctx) {
  const g = await guard("admin");
  if (g.error) return g.error;
  const id = await customerId(params);
  if (!id) return jsonError(400, "ID tidak valid.");
  const b = (await req.json().catch(() => ({}))) as { disabled?: boolean; password?: string; name?: string; phone?: string };
  const set: Record<string, unknown> = {};
  if (typeof b.name === "string") set.name = b.name.slice(0, 120);
  if (typeof b.phone === "string") set.phone = b.phone.slice(0, 40);
  if (typeof b.disabled === "boolean") set.disabled = b.disabled;
  if (b.password != null) {
    if (String(b.password).length < 8) return jsonError(400, "Password minimal 8 karakter.");
    set.passwordHash = await bcrypt.hash(String(b.password), 10);
  }
  // Reset password atau nonaktifkan → sesi pelanggan yang sedang berjalan langsung keluar.
  if (b.password != null || b.disabled === true) set.sessionVersion = sql`${users.sessionVersion} + 1`;
  if (!Object.keys(set).length) return jsonError(400, "Tidak ada perubahan.");
  const db = await getDb();
  const done = await db
    .update(users)
    .set(set as typeof users.$inferInsert)
    .where(and(eq(users.id, id), eq(users.role, "customer")))
    .returning({ id: users.id });
  if (!done.length) return jsonError(404, "Pelanggan tidak ditemukan.");
  return NextResponse.json({ ok: true });
}
