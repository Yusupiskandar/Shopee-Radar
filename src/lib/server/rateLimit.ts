// Rate limit sederhana di memori (per instance server). Cukup untuk menahan percobaan
// login beruntun dan penarikan data berulang; di serverless tiap instance punya hitungan sendiri.
const g = globalThis as unknown as { __radarRate?: Map<string, number[]> };
const hits: Map<string, number[]> = (g.__radarRate ??= new Map<string, number[]>());

/** true = boleh lanjut. Maksimal `limit` kejadian per `windowMs` untuk satu kunci. */
export function allow(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= limit) {
    hits.set(key, list);
    return false;
  }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  }
  return true;
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}
