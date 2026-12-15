import { NextResponse } from "next/server";
import { guard } from "@/lib/server/auth";
import { onlineStats } from "@/lib/server/presence";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const g = await guard("admin");
  if (g.error) return g.error;
  return NextResponse.json(onlineStats(), { headers: { "Cache-Control": "no-store" } });
}
