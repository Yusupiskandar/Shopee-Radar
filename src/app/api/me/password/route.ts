import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { guard, jsonError, startSession } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { allow } from "@/lib/server/rateLimit";
import { users } from "@/lib/server/schema";

export const runtime = "nodejs";

export async function PUT(req: Request) {
  const g = await guard("login");
  if (g.error) return g.error;
  if (!allow(`pw:${g.user.id}`, 10, 15 * 60_000)) return jsonError(429, "Terlalu banyak percobaan. Coba lagi nanti.");
  const b = (await req.json().catch(() => ({}))) as { current?: string; next?: string };
  if (!(await bcrypt.compare(String(b.current ?? ""), g.user.passwordHash))) return jsonError(400, "Password lama salah.");
  const next = String(b.next ?? "");
  if (next.length < 8) return jsonError(400, "Password baru minimal 8 karakter.");
  const db = await getDb();
  await db.update(users).set({ passwordHash: await bcrypt.hash(next, 10) }).where(eq(users.id, g.user.id));
  // Sesi di perangkat lain keluar; sesi ini diperbarui.
  await startSession(g.user);
  return NextResponse.json({ ok: true });
}
