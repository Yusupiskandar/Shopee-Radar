import { NextResponse } from "next/server";
import { guard, jsonError } from "@/lib/server/auth";
import { listProducts } from "@/lib/server/products";
import { allow } from "@/lib/server/rateLimit";

export const runtime = "nodejs";

/** Semua produk untuk dashboard (tanpa affiliateLink). Hanya untuk pelanggan aktif dan admin. */
export async function GET() {
  const g = await guard("active");
  if (g.error) return g.error;
  if (g.user.role !== "admin" && !allow(`products:${g.user.id}`, 30, 10 * 60_000)) {
    return jsonError(429, "Terlalu sering memuat data. Tunggu beberapa menit.");
  }
  const products = await listProducts();
  return NextResponse.json({ products }, { headers: { "Cache-Control": "private, no-store" } });
}
