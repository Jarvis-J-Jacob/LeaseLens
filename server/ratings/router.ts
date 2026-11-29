import { and, desc, eq, gte, like, or } from "drizzle-orm";
import { z } from "zod";
import { placeFlags, places, ratings } from "../../drizzle/schema";
import { getDb } from "../db";
import { publicProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import {
  canRateToday,
  DAILY_RATING_LIMIT,
  summarizeRatings,
  validatePlaceInput,
  validateRatingInput,
  type PlaceSummary,
} from "./logic";

function placeValues(place: { name: string; type: string; area: string }) {
  return { name: place.name, type: place.type as "PG" | "co-living" | "property manager", area: place.area };
}

type PlaceRow = {
  id: number;
  name: string;
  type: string;
  area: string;
  isSample: boolean;
};

export type PlaceWithStats = PlaceRow & PlaceSummary;

function bad(message: string): never {
  throw new TRPCError({ code: "BAD_REQUEST", message });
}

/** Public numbers of every place. Private people and report details are never returned. */
async function placesWithStats(query: string): Promise<PlaceWithStats[]> {
  const db = await getDb();
  if (!db) return [];
  const text = query.trim();
  const rows = text
    ? await db
        .select()
        .from(places)
        .where(or(like(places.name, `%${text}%`), like(places.area, `%${text}%`)))
        .limit(50)
    : await db.select().from(places).orderBy(desc(places.isSample)).limit(50);
  const all = await db
    .select({
      placeId: ratings.placeId,
      stars: ratings.stars,
      depositReturned: ratings.depositReturned,
      newDamageCount: ratings.newDamageCount,
      alreadyThereCount: ratings.alreadyThereCount,
    })
    .from(ratings);
  return rows.map(row => ({
    id: row.id,
    name: row.name,
    type: row.type,
    area: row.area,
    isSample: row.isSample,
    ...summarizeRatings(all.filter(rating => rating.placeId === row.id)),
  }));
}

export const placesRouter = router({
  /** Search by name or area. */
  search: publicProcedure
    .input(z.object({ query: z.string().max(80).optional() }).optional())
    .query(async ({ input }) => ({ places: await placesWithStats(input?.query ?? "") })),

  /** Add a place: name, type and area. */
  create: publicProcedure
    .input(z.object({ name: z.string(), type: z.string(), area: z.string() }))
    .mutation(async ({ input }) => {
      const checked = validatePlaceInput(input);
      if (!checked.ok) bad(checked.error);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB_UNAVAILABLE" });
      const [result] = await db.insert(places).values(placeValues(checked.value));
      return { id: Number(result.insertId) };
    }),

  /** Save one rating. The counts come from the move-out check. */
  rate: publicProcedure
    .input(
      z.object({
        placeId: z.number().int().positive().optional(),
        place: z.object({ name: z.string(), type: z.string(), area: z.string() }).optional(),
        stars: z.number(),
        depositReturned: z.string(),
        newDamageCount: z.number(),
        alreadyThereCount: z.number(),
        reportId: z.string(),
        browserId: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      const checked = validateRatingInput(input);
      if (!checked.ok) bad(checked.error);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB_UNAVAILABLE" });

      const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const today = await db
        .select({ id: ratings.id })
        .from(ratings)
        .where(and(eq(ratings.browserId, checked.value.browserId), gte(ratings.createdAt, since)));
      if (!canRateToday(today.length)) {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "DAILY_LIMIT" });
      }

      let placeId = input.placeId ?? 0;
      if (!placeId) {
        if (!input.place) bad("PLACE_REQUIRED");
        const place = validatePlaceInput(input.place!);
        if (!place.ok) bad(place.error);
        const [created] = await db.insert(places).values(placeValues(place.value));
        placeId = Number(created.insertId);
      } else {
        const found = await db.select({ id: places.id }).from(places).where(eq(places.id, placeId)).limit(1);
        if (found.length === 0) bad("PLACE_NOT_FOUND");
      }

      try {
        await db.insert(ratings).values({
          placeId,
          reportId: checked.value.reportId,
          browserId: checked.value.browserId,
          stars: checked.value.stars,
          depositReturned: checked.value.depositReturned as "full" | "part" | "none",
          newDamageCount: checked.value.newDamageCount,
          alreadyThereCount: checked.value.alreadyThereCount,
        });
      } catch (error) {
        const err = error as { code?: string; cause?: { code?: string } };
        if (err.code === "ER_DUP_ENTRY" || err.cause?.code === "ER_DUP_ENTRY") bad("ALREADY_RATED");
        throw error;
      }
      return { placeId, left: Math.max(0, DAILY_RATING_LIMIT - today.length - 1) };
    }),

  /** Save a flag for a place. The place stays visible. */
  flag: publicProcedure
    .input(z.object({ placeId: z.number().int().positive(), reason: z.string().max(200).optional() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB_UNAVAILABLE" });
      await db.insert(placeFlags).values({ placeId: input.placeId, reason: input.reason ?? null });
      return { ok: true };
    }),
});
