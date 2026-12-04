import { eq, sql } from "drizzle-orm";
import type { DB } from "./db";
import { payments, users } from "./schema";

export type PaymentInput = { days: number; amount?: number; method?: string; note?: string };

export function cleanPayment(b: Partial<PaymentInput>): PaymentInput | string {
  const days = Math.round(Number(b.days));
  if (!Number.isFinite(days) || days < 1 || days > 3660) return "Jumlah hari harus 1–3660.";
  const amount = Math.round(Number(b.amount ?? 0));
  return {
    days,
    amount: Number.isFinite(amount) && amount >= 0 ? amount : 0,
    method: String(b.method ?? "").slice(0, 60),
    note: String(b.note ?? "").slice(0, 300),
  };
}

/** Perpanjang sewa: active_until = max(sekarang, active_until) + hari, dan catat pembayarannya. */
export async function extend(db: DB, userId: number, p: PaymentInput, adminId: number) {
  return db.transaction(async (tx) => {
    const [u] = await tx
      .update(users)
      .set({
        activeUntil: sql`greatest(now(), coalesce(${users.activeUntil}, now())) + make_interval(days => ${p.days})`,
      })
      .where(eq(users.id, userId))
      .returning({ activeUntil: users.activeUntil });
    if (!u) return null;
    await tx.insert(payments).values({
      userId,
      amount: p.amount ?? 0,
      daysAdded: p.days,
      method: p.method ?? "",
      note: p.note ?? "",
      createdBy: adminId,
    });
    return u.activeUntil;
  });
}
