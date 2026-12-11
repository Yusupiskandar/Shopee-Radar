/**
 * Perintah database (jalankan saat server dev MATI bila memakai PGlite lokal):
 *   npm run db:migrate                          → terapkan migrasi
 *   npm run admin:create -- email password      → buat/ubah akun admin
 *
 * DATABASE_URL di .env.local dipakai bila ada; kalau kosong, memakai PGlite di .data/pglite.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import * as schema from "../src/lib/server/schema";

const MIGRATIONS = path.join(process.cwd(), "drizzle");

async function open() {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const client = postgres(url, { max: 1, prepare: false });
    const db = drizzle(client, { schema });
    return { db, migrate: () => migrate(db, { migrationsFolder: MIGRATIONS }), close: () => client.end(), where: "DATABASE_URL" };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  mkdirSync(path.join(process.cwd(), ".data"), { recursive: true });
  const client = new PGlite(path.join(process.cwd(), ".data", "pglite"));
  const db = drizzle(client, { schema });
  return { db, migrate: () => migrate(db, { migrationsFolder: MIGRATIONS }), close: () => client.close(), where: ".data/pglite" };
}

async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  const conn = await open();
  try {
    await conn.migrate();
    console.log(`Migrasi selesai (${conn.where}).`);
    if (cmd === "create-admin") {
      const [emailArg, password] = args;
      const email = String(emailArg ?? "").trim().toLowerCase();
      if (!email || !password || password.length < 8) {
        throw new Error("Pakai: npm run admin:create -- email@contoh.com passwordMinimal8");
      }
      const hash = await bcrypt.hash(password, 10);
      const db = conn.db as unknown as import("drizzle-orm/pglite").PgliteDatabase<typeof schema>;
      const [old] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
      if (old) {
        await db.update(schema.users).set({ passwordHash: hash, role: "admin", disabled: false, sessionVersion: old.sessionVersion + 1 }).where(eq(schema.users.id, old.id));
        console.log(`Akun ${email} diperbarui menjadi admin (password diganti).`);
      } else {
        await db.insert(schema.users).values({ email, passwordHash: hash, role: "admin", name: "Admin" });
        console.log(`Admin ${email} dibuat.`);
      }
    } else if (cmd && cmd !== "migrate") {
      throw new Error(`Perintah tidak dikenal: ${cmd}`);
    }
  } finally {
    await conn.close();
  }
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
