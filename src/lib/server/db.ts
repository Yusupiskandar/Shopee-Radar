// Koneksi database. Hanya untuk kode server.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { drizzle as drizzlePg, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

export type DB = PostgresJsDatabase<typeof schema>;

/**
 * DATABASE_URL terisi (Neon/Supabase/Postgres) → driver postgres-js.
 * Kosong → PGlite (Postgres di dalam proses, file di .data/pglite) untuk dijalankan secara lokal tanpa akun apa pun.
 * Keduanya memakai skema & migrasi yang sama (folder drizzle/).
 */
const g = globalThis as unknown as { __radarDb?: Promise<DB> };

export const MIGRATIONS_DIR = path.join(process.cwd(), "drizzle");
export const PGLITE_DIR = path.join(process.cwd(), ".data", "pglite");

async function open(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    const client = postgres(url, { max: 5, prepare: false });
    return drizzlePg(client, { schema });
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  mkdirSync(path.dirname(PGLITE_DIR), { recursive: true });
  const client = new PGlite(PGLITE_DIR);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS_DIR });
  return db as unknown as DB;
}

export function getDb(): Promise<DB> {
  if (!g.__radarDb) {
    g.__radarDb = open().catch((e) => {
      g.__radarDb = undefined;
      throw e;
    });
  }
  return g.__radarDb;
}
