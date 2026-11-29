import { boolean, index, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * A place that can be rated: a PG, a co-living brand or a property manager.
 * Private landlords are never stored here.
 */
export const places = mysqlTable("places", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 80 }).notNull(),
  type: mysqlEnum("type", ["PG", "co-living", "property manager"]).notNull(),
  /** Area in Bangalore, for example "Indiranagar". */
  area: varchar("area", { length: 80 }).notNull(),
  /** Demo data, shown with a "Sample data" mark. */
  isSample: boolean("isSample").default(false).notNull(),
  /** HMAC-SHA256 hash of the IP address that added the place. Used for the daily limit only. */
  ipHash: varchar("ipHash", { length: 64 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type Place = typeof places.$inferSelect;
export type InsertPlace = typeof places.$inferInsert;

/**
 * One rating from one move-out check. A report_id can give one rating only.
 * The browser id is used for the daily limit; it is not shown anywhere.
 */
export const ratings = mysqlTable(
  "ratings",
  {
    id: int("id").autoincrement().primaryKey(),
    placeId: int("placeId").notNull(),
    reportId: varchar("reportId", { length: 40 }).notNull().unique(),
    browserId: varchar("browserId", { length: 64 }).notNull(),
    /** HMAC-SHA256 hash of the IP address. Used for the daily limit only. */
    ipHash: varchar("ipHash", { length: 64 }),
    stars: int("stars").notNull(),
    depositReturned: mysqlEnum("depositReturned", ["full", "part", "none"]).notNull(),
    newDamageCount: int("newDamageCount").notNull().default(0),
    alreadyThereCount: int("alreadyThereCount").notNull().default(0),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [
    index("idx_ratings_place").on(table.placeId),
    index("idx_ratings_browser").on(table.browserId),
    index("idx_ratings_ip").on(table.ipHash),
  ]
);
export type Rating = typeof ratings.$inferSelect;
export type InsertRating = typeof ratings.$inferInsert;

/** A "Report this place" flag. It is saved and never hides the place. */
export const placeFlags = mysqlTable("placeFlags", {
  id: int("id").autoincrement().primaryKey(),
  placeId: int("placeId").notNull(),
  reason: varchar("reason", { length: 200 }),
  /** HMAC-SHA256 hash of the IP address. Used for the daily limit only. */
  ipHash: varchar("ipHash", { length: 64 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type PlaceFlag = typeof placeFlags.$inferSelect;