// Gerbang pertama: cek token sesi (tanpa database) dan flag fitur video.
// Pengecekan lengkap (sesi masih berlaku, masa sewa, peran) dilakukan lagi di server: lib/server/auth.ts.
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

const PUBLIC = ["/login", "/landing", "/api/auth/login", "/api/presence", "/syarat", "/privasi"];

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");
  const isVideo = pathname === "/video" || pathname.startsWith("/video/") || pathname.startsWith("/api/video/");

  if (isVideo && process.env.FEATURE_VIDEO === "false") {
    return isApi ? NextResponse.json({ error: "Fitur tidak tersedia." }, { status: 404 }) : new NextResponse("Fitur Buat Video tidak tersedia di versi ini.", { status: 404 });
  }
  if (PUBLIC.some((p) => pathname === p)) return NextResponse.next();

  const claims = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!claims) {
    // Pengunjung yang belum login melihat landing page di "/" (URL tidak berubah).
    if (pathname === "/") return NextResponse.rewrite(new URL("/landing", req.url));
    if (isApi) return NextResponse.json({ error: "Silakan login dulu." }, { status: 401 });
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  const adminOnly = isVideo || pathname.startsWith("/admin") || pathname.startsWith("/api/admin/");
  if (adminOnly && claims.role !== "admin") {
    return isApi ? NextResponse.json({ error: "Khusus admin." }, { status: 403 }) : NextResponse.redirect(new URL("/", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)"],
};
