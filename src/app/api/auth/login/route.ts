import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { isActive, jsonError, startSession } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { allow, clientIp } from "@/lib/server/rateLimit";
import { users } from "@/lib/server/schema";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!email || !password) return jsonError(400, "Isi email dan password.");

  const ip = clientIp(req);
  if (!allow(`login-ip:${ip}`, 20, 15 * 60_000) || !allow(`login-email:${email}`, 8, 15 * 60_000)) {
    return jsonError(429, "Terlalu banyak percobaan login. Coba lagi 15 menit lagi.");
  }

  const db = await getDb();
  const [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!u || !(await bcrypt.compare(password, u.passwordHash))) {
    return jsonError(401, "Email atau password salah.");
  }
  await startSession(u);
  return NextResponse.json({ role: u.role, active: isActive(u) });
}
