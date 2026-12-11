import { NextResponse } from "next/server";
import { guard, jsonError } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { userSettings } from "@/lib/server/schema";
import { DEFAULT_CRITERIA, SIGNAL_ORDER, type Criteria } from "@/lib/shopee";

export const runtime = "nodejs";

function cleanCriteria(v: unknown): Criteria {
  const c = (v && typeof v === "object" ? v : {}) as Partial<Criteria>;
  const n = (x: unknown, d: number) => (Number.isFinite(Number(x)) && Number(x) >= 0 ? Number(x) : d);
  return {
    maxAgeMonths: n(c.maxAgeMonths, DEFAULT_CRITERIA.maxAgeMonths),
    minSold: n(c.minSold, DEFAULT_CRITERIA.minSold),
    soldMetric: c.soldMetric === "30d" ? "30d" : "total",
    minCommission: n(c.minCommission, DEFAULT_CRITERIA.minCommission),
    commissionInclusive: Boolean(c.commissionInclusive),
    categoryId: String(c.categoryId ?? "").slice(0, 40),
    signals: Array.isArray(c.signals) ? c.signals.filter((s) => SIGNAL_ORDER.includes(s)) : [],
  };
}

export async function PUT(req: Request) {
  const g = await guard("login");
  if (g.error) return g.error;
  const body = (await req.json().catch(() => null)) as { criteria?: unknown } | null;
  if (!body) return jsonError(400, "Body tidak valid.");
  const criteria = cleanCriteria(body.criteria);
  const db = await getDb();
  await db
    .insert(userSettings)
    .values({ userId: g.user.id, criteria })
    .onConflictDoUpdate({ target: userSettings.userId, set: { criteria } });
  return NextResponse.json({ criteria });
}
