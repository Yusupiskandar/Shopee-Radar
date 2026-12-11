import { sql } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull().default(""),
  phone: text("phone").notNull().default(""),
  role: text("role", { enum: ["admin", "customer"] }).notNull().default("customer"),
  activeUntil: timestamp("active_until", { withTimezone: true }),
  disabled: boolean("disabled").notNull().default(false),
  // Naik setiap login: sesi lama otomatis tidak berlaku (satu sesi aktif per akun).
  sessionVersion: integer("session_version").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull().default(0),
  daysAdded: integer("days_added").notNull(),
  method: text("method").notNull().default(""),
  note: text("note").notNull().default(""),
  createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const snapshots = pgTable("snapshots", {
  id: serial("id").primaryKey(),
  label: text("label").notNull().default(""),
  listType: text("list_type").notNull().default(""),
  categoryId: text("category_id").notNull().default(""),
  totalCount: integer("total_count"),
  productCount: integer("product_count").notNull().default(0),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  uploadedBy: integer("uploaded_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Data terkini yang dibaca pelanggan. affiliate_link sengaja TIDAK disimpan (milik akun admin). */
export const products = pgTable("products", {
  id: text("id").primaryKey(), // itemid Shopee
  shopId: text("shop_id").notNull().default(""),
  categoryId: text("category_id").notNull().default(""),
  name: text("name").notNull(),
  shopName: text("shop_name").notNull().default(""),
  shopLocation: text("shop_location").notNull().default(""),
  image: text("image").notNull().default(""),
  createdAtShopee: integer("created_at_shopee").notNull().default(0), // epoch detik
  official: boolean("official").notNull().default(false),
  verified: boolean("verified").notNull().default(false),
  productLink: text("product_link").notNull().default(""),
  sold30: integer("sold30").notNull().default(0),
  soldTotal: integer("sold_total").notNull().default(0),
  soldTotalText: text("sold_total_text").notNull().default(""),
  price: doublePrecision("price").notNull().default(0),
  priceBefore: doublePrecision("price_before").notNull().default(0),
  discount: text("discount").notNull().default(""),
  commission: doublePrecision("commission").notNull().default(0),
  commissionSeller: doublePrecision("commission_seller").notNull().default(0),
  commissionDefault: doublePrecision("commission_default").notNull().default(0),
  commissionMax: doublePrecision("commission_max").notNull().default(0),
  commissionPerSale: integer("commission_per_sale").notNull().default(0),
  rating: doublePrecision("rating").notNull().default(0),
  ratingCount: integer("rating_count").notNull().default(0),
  likes: integer("likes").notNull().default(0),
  stock: integer("stock").notNull().default(0),
  sources: text("sources").array().notNull().default(sql`'{}'::text[]`),
  lastSnapshotId: integer("last_snapshot_id").references(() => snapshots.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Riwayat per unggahan, untuk grafik tren nanti. */
export const productHistory = pgTable(
  "product_history",
  {
    snapshotId: integer("snapshot_id").notNull().references(() => snapshots.id, { onDelete: "cascade" }),
    productId: text("product_id").notNull(),
    sold30: integer("sold30").notNull().default(0),
    soldTotal: integer("sold_total").notNull().default(0),
    price: doublePrecision("price").notNull().default(0),
    commission: doublePrecision("commission").notNull().default(0),
    stock: integer("stock").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.snapshotId, t.productId] })],
);

export const userSettings = pgTable("user_settings", {
  userId: integer("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  criteria: jsonb("criteria").notNull(),
});

export type User = typeof users.$inferSelect;
