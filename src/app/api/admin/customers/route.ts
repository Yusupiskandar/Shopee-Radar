import bcrypt from "bcryptjs";
import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { guard, jsonError, toPublic } from "@/lib/server/auth";
import { cleanPayment, extend } from "@/lib/server/customers";
import { getDb } from "@/lib/server/db";
import { payments, users } from "@/lib/server/schema";

export const runtime = "nodejs";

export async function GET() {
  const g = await guard("admin");
  if (g.error) return g.error;
  const db = await getDb();
  const list = await db.select().from(users).where(eq(users.role, "customer")).orderBy(desc(users.createdAt));
  const pays = await db.select().from(payments).orderBy(desc(payments.createdAt)).limit(1000);
  return NextResponse.json({
    customers: list.map((u) => ({ ...toPublic(u), createdAt: u.createdAt.toISOString() })),
    payments: pays,
  });
}

/** Buat akun pelanggan (password sementara), opsional langsung dengan masa sewa awal. */
export async function POST(req: Request) {
  const g = await guard("admin");
  if (g.error) return g.error;
  const b = (await req.json().catch(() => ({}))) as {
    email?: string; name?: string; phone?: string; password?: string;
    days?: number; amount?: number; method?: string; note?: string;
  };
  const email = String(b.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonError(400, "Email tidak valid.");
  const password = String(b.password ?? "");
  if (password.length < 8) return jsonError(400, "Password sementara minimal 8 karakter.");
  const pay = b.days ? cleanPayment(b) : null;
  if (typeof pay === "string") return jsonError(400, pay);

  const db = await getDb();
  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (exists) return jsonError(409, "Email sudah terdaftar.");
  const [u] = await db
    .insert(users)
    .values({
      email,
      name: String(b.name ?? "").slice(0, 120),
      phone: String(b.phone ?? "").slice(0, 40),
      passwordHash: await bcrypt.hash(password, 10),
      role: "customer",
    })
    .returning();
  if (pay) await extend(db, u.id, pay, g.user.id);
  return NextResponse.json({ ok: true, id: u.id });
}
