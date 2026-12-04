import { defineConfig } from "drizzle-kit";

// Hanya untuk membuat file migrasi (npm run db:generate). Migrasi dijalankan oleh scripts/db.ts.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/server/schema.ts",
  out: "./drizzle",
});
