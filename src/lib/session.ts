// Token sesi (JWT di cookie httpOnly). Dipakai oleh proxy.ts dan kode server; tidak menyentuh database.
import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE = "radar_session";
export const SESSION_DAYS = 30;

export type SessionClaims = { uid: number; sv: number; role: "admin" | "customer" };

let warned = false;
function secret(): Uint8Array {
  let s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET belum diisi (minimal 32 karakter).");
    if (!warned) {
      console.warn("[auth] AUTH_SECRET kosong: memakai kunci pengembangan. Isi AUTH_SECRET sebelum online.");
      warned = true;
    }
    s = "dev-only-secret-ganti-sebelum-online-0000";
  }
  return new TextEncoder().encode(s);
}

export async function signSession(c: SessionClaims): Promise<string> {
  return new SignJWT({ sv: c.sv, role: c.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(c.uid))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    const uid = Number(payload.sub);
    const role = payload.role === "admin" ? "admin" : "customer";
    if (!Number.isInteger(uid) || typeof payload.sv !== "number") return null;
    return { uid, sv: payload.sv, role };
  } catch {
    return null;
  }
}
