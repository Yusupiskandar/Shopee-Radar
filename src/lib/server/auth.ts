// Sesi & hak akses di sisi server. Semua pengecekan peran/masa sewa dilakukan di sini, bukan hanya di tampilan.
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_DAYS, signSession, verifySession } from "@/lib/session";
import { getDb } from "./db";
import { users, type User } from "./schema";

export type PublicUser = {
  id: number;
  email: string;
  name: string;
  phone: string;
  role: "admin" | "customer";
  activeUntil: string | null;
  disabled: boolean;
  active: boolean; // boleh membuka data
};

export function isActive(u: Pick<User, "role" | "disabled" | "activeUntil">, now = new Date()): boolean {
  if (u.disabled) return false;
  if (u.role === "admin") return true;
  return !!u.activeUntil && u.activeUntil > now;
}

export function toPublic(u: User): PublicUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    phone: u.phone,
    role: u.role,
    activeUntil: u.activeUntil ? u.activeUntil.toISOString() : null,
    disabled: u.disabled,
    active: isActive(u),
  };
}

/** Pengguna yang sedang login, atau null. Sesi lama (session_version berbeda) dianggap keluar. */
export async function currentUser(): Promise<User | null> {
  const jar = await cookies();
  const claims = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!claims) return null;
  const db = await getDb();
  const [u] = await db.select().from(users).where(eq(users.id, claims.uid)).limit(1);
  if (!u || u.sessionVersion !== claims.sv) return null;
  return u;
}

/** Login berhasil: naikkan session_version (sesi di perangkat lain keluar) lalu pasang cookie. */
export async function startSession(u: User): Promise<void> {
  const db = await getDb();
  const [row] = await db
    .update(users)
    .set({ sessionVersion: u.sessionVersion + 1 })
    .where(eq(users.id, u.id))
    .returning({ sv: users.sessionVersion });
  const token = await signSession({ uid: u.id, sv: row.sv, role: u.role });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

/** Keluar: naikkan session_version agar token ini (dan salinannya) tidak berlaku lagi, lalu hapus cookie. */
export async function endSession(): Promise<void> {
  const user = await currentUser();
  if (user) {
    const db = await getDb();
    await db.update(users).set({ sessionVersion: user.sessionVersion + 1 }).where(eq(users.id, user.id));
  }
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

/** Sisa hari sampai tanggal (dibulatkan ke atas); null bila tanpa tanggal. */
export function daysUntil(d: Date | null): number | null {
  return d ? Math.ceil((d.getTime() - Date.now()) / 86_400_000) : null;
}

/** Untuk halaman (server component): arahkan ke /login, /langganan-habis, atau / bila tidak berhak. */
export async function requirePage(level: "login" | "active" | "admin"): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (level === "admin" && user.role !== "admin") redirect("/");
  if (level === "active" && !isActive(user)) redirect("/langganan-habis");
  return user;
}

export const jsonError = (status: number, error: string) => NextResponse.json({ error }, { status });

type Guard = { user: User; error?: undefined } | { user?: undefined; error: NextResponse };

/** Untuk route API. level: "login" = asal login, "active" = sewa aktif, "admin" = hanya admin. */
export async function guard(level: "login" | "active" | "admin"): Promise<Guard> {
  const user = await currentUser();
  if (!user) return { error: jsonError(401, "Silakan login dulu.") };
  if (level === "admin" && user.role !== "admin") return { error: jsonError(403, "Khusus admin.") };
  if (level === "active" && !isActive(user)) return { error: jsonError(402, "Masa sewa sudah habis.") };
  return { user };
}
