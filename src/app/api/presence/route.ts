// Sinyal "masih di sini" dari setiap tab pengunjung (publik, tanpa login).
import { NextResponse, type NextRequest } from "next/server";
import { leave, touch } from "@/lib/server/presence";
import { allow, clientIp } from "@/lib/server/rateLimit";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

export const runtime = "nodejs";

const ID_RE = /^[A-Za-z0-9-]{8,64}$/;

export async function POST(req: NextRequest) {
  if (!allow(`presence:${clientIp(req)}`, 60, 60_000)) return new NextResponse(null, { status: 429 });
  // sendBeacon mengirim text/plain, jadi body dibaca sebagai teks lalu di-parse.
  const body = (await req.text().then((t) => JSON.parse(t)).catch(() => ({}))) as { id?: unknown; leave?: unknown };
  const id = typeof body.id === "string" && ID_RE.test(body.id) ? body.id : null;
  if (!id) return new NextResponse(null, { status: 400 });

  if (body.leave === true) {
    leave(id);
  } else {
    const claims = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
    // Admin tidak ikut dihitung; hapus juga entri tab ini kalau tadi tercatat sebagai tamu (sebelum login).
    if (claims?.role === "admin") leave(id);
    else touch(id, !!claims);
  }
  return new NextResponse(null, { status: 204 });
}
