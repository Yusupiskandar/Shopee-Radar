// Penghitung pengunjung yang sedang online, di memori proses (tanpa database, tanpa riwayat).
// Tiap tab mengirim sinyal berkala ke /api/presence; pengunjung dianggap online bila sinyal
// terakhirnya masih dalam ONLINE_MS. Hitungan kembali ke 0 saat server di-restart.
export const ONLINE_MS = 60_000;
const MAX_ENTRIES = 20_000;

type Entry = { seen: number; member: boolean };

const g = globalThis as unknown as { __radarPresence?: Map<string, Entry> };
const visitors: Map<string, Entry> = (g.__radarPresence ??= new Map<string, Entry>());

function prune(now: number) {
  for (const [k, v] of visitors) if (now - v.seen >= ONLINE_MS) visitors.delete(k);
}

/** Catat sinyal dari satu pengunjung. `id` sudah divalidasi pemanggil. */
export function touch(id: string, member: boolean) {
  const now = Date.now();
  if (!visitors.has(id) && visitors.size >= MAX_ENTRIES) {
    prune(now);
    if (visitors.size >= MAX_ENTRIES) return;
  }
  visitors.set(id, { seen: now, member });
}

/** Hapus pengunjung saat tab ditutup (sinyal "pergi"). */
export function leave(id: string) {
  visitors.delete(id);
}

export function onlineStats(): { total: number; members: number; guests: number } {
  prune(Date.now());
  let members = 0;
  for (const v of visitors.values()) if (v.member) members++;
  return { total: visitors.size, members, guests: visitors.size - members };
}
