import { and, desc, eq, gte, like, or } from "drizzle-orm";
import { z } from "zod";
import { placeFlags, places, ratings } from "../../drizzle/schema";
import { getDb } from "../db";
import { publicProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import {
  canRateToday,
  DAILY_CREATE_LIMIT,
  DAILY_FLAG_LIMIT,
  DAILY_RATING_LIMIT,
  summarizeRatings,
  validatePlaceInput,
  validateRatingInput,
  type PlaceSummary,
} from "./logic";
import { hashIp } from "./ip";
import { verifyRatingToken } from "./token";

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

function tooMany(): never {
  throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "IP_DAILY_LIMIT" });
}

function placeValues(place: { name: string; type: string; area: string }) {
  return { name: place.name, type: place.type as "PG" | "co-living" | "property manager", area: place.area };
}

/** The same IP reading as rateLimit in server/routers.ts. */
function clientIpOf(ctx: { req: { ip?: string; headers: Record<string, unknown> } }): string {
  const forwarded = String(ctx.req.headers["x-forwarded-for"] ?? "");
  return ctx.req.ip || forwarded.split(",")[0].trim() || "unknown";
}

const DAY_MS = 24 * 60 * 60 * 1000;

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

  /** Add a place: name, type and area. 5 for each IP address in one day. */
  create: publicProcedure
    .input(z.object({ name: z.string(), type: z.string(), area: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const checked = validatePlaceInput(input);
      if (!checked.ok) bad(checked.error);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB_UNAVAILABLE" });
      const ipHash = hashIp(clientIpOf(ctx));
      const since = new Date(Date.now() - DAY_MS);
      const today = await db
        .select({ id: places.id })
        .from(places)
        .where(and(eq(places.ipHash, ipHash), gte(places.createdAt, since)));
      if (today.length >= DAILY_CREATE_LIMIT) tooMany();
      const [result] = await db.insert(places).values({ ...placeValues(checked.value), ipHash });
      return { id: Number(result.insertId) };
    }),

  /**
   * Save one rating. The token comes from a real move-out check. The report ID and the damage
   * counts come from the token only. 5 for each IP address and 5 for each browser in one day.
   */
  rate: publicProcedure
    .input(
      z.object({
        placeId: z.number().int().positive().optional(),
        place: z.object({ name: z.string(), type: z.string(), area: z.string() }).optional(),
        stars: z.number(),
        depositReturned: z.string(),
        token: z.string().max(2000),
        browserId: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const checked = validateRatingInput({
        stars: input.stars,
        depositReturned: input.depositReturned,
        newDamageCount: 0,
        alreadyThereCount: 0,
        reportId: "TOKEN-CHECK",
        browserId: input.browserId,
      });
      if (!checked.ok) bad(checked.error);
      const token = verifyRatingToken(input.token);
      if (!token.ok) bad(token.error);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB_UNAVAILABLE" });

      const ipHash = hashIp(clientIpOf(ctx));
      const since = new Date(Date.now() - DAY_MS);
      const fromIp = await db
        .select({ id: ratings.id })
        .from(ratings)
        .where(and(eq(ratings.ipHash, ipHash), gte(ratings.createdAt, since)));
      if (fromIp.length >= DAILY_RATING_LIMIT) tooMany();
      const fromBrowser = await db
        .select({ id: ratings.id })
        .from(ratings)
        .where(and(eq(ratings.browserId, checked.value.browserId), gte(ratings.createdAt, since)));
      if (!canRateToday(fromBrowser.length)) {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "DAILY_LIMIT" });
      }

      let placeId = input.placeId ?? 0;
      if (!placeId) {
        if (!input.place) bad("PLACE_REQUIRED");
        const place = validatePlaceInput(input.place!);
        if (!place.ok) bad(place.error);
        const created = await db
          .select({ id: places.id })
          .from(places)
          .where(and(eq(places.ipHash, ipHash), gte(places.createdAt, since)));
        if (created.length >= DAILY_CREATE_LIMIT) tooMany();
        const [result] = await db.insert(places).values({ ...placeValues(place.value), ipHash });
        placeId = Number(result.insertId);
      } else {
        const found = await db.select({ id: places.id }).from(places).where(eq(places.id, placeId)).limit(1);
        if (found.length === 0) bad("PLACE_NOT_FOUND");
      }

      try {
        await db.insert(ratings).values({
          placeId,
          reportId: token.value.reportId,
          browserId: checked.value.browserId,
          ipHash,
          stars: checked.value.stars,
          depositReturned: checked.value.depositReturned as "full" | "part" | "none",
          newDamageCount: token.value.newDamageCount,
          alreadyThereCount: token.value.alreadyThereCount,
        });
      } catch (error) {
        const err = error as { code?: string; cause?: { code?: string } };
        if (err.code === "ER_DUP_ENTRY" || err.cause?.code === "ER_DUP_ENTRY") bad("ALREADY_RATED");
        throw error;
      }
      return { placeId, left: Math.max(0, DAILY_RATING_LIMIT - fromBrowser.length - 1) };
    }),

  /** Save a flag for a place. The place stays visible. 10 for each IP address in one day. */
  flag: publicProcedure
    .input(z.object({ placeId: z.number().int().positive(), reason: z.string().max(200).optional() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB_UNAVAILABLE" });
      const ipHash = hashIp(clientIpOf(ctx));
      const since = new Date(Date.now() - DAY_MS);
      const today = await db
        .select({ id: placeFlags.id })
        .from(placeFlags)
        .where(and(eq(placeFlags.ipHash, ipHash), gte(placeFlags.createdAt, since)));
      if (today.length >= DAILY_FLAG_LIMIT) tooMany();
      await db.insert(placeFlags).values({ placeId: input.placeId, reason: input.reason ?? null, ipHash });
      return { ok: true };
    }),
});
