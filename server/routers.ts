import { COOKIE_NAME } from "@shared/const";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import {
  analyzeAgreement,
  readAgreementImage,
  translateAnalysis,
  type AnalysisResult,
} from "./lease/analysis";
import sampleData from "./lease/sampleData.json";
import { isSampleAgreement, SAMPLE_AGREEMENT } from "./lease/sample";
import { compareMoveOut, counterClauses, extractFurnitureList, scanFurniture } from "./lease/furniture";
import { placesRouter } from "./ratings/router";
import { ratingTokenForCheck } from "./ratings/token";
import sampleFurniture from "./lease/sampleFurniture.json";
import sampleMoveOut from "./lease/sampleMoveOut.json";
import type { SavedFurniture } from "./lease/furniture";

const saved = sampleFurniture as SavedFurniture;

const IMAGE_DATA_URL = /^data:image\/(jpeg|png|webp);base64,/;
const imageDataUrl = z.string().max(8_000_000).regex(IMAGE_DATA_URL, "BAD_IMAGE");

/** A simple per-IP limit for the AI routes. Sample requests are free. */
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 10;
const rateHits = new Map<string, number[]>();

function rateLimit(ctx: { req: { ip?: string; headers: Record<string, unknown> } }) {
  const forwarded = String(ctx.req.headers["x-forwarded-for"] ?? "");
  const ip = ctx.req.ip || forwarded.split(",")[0].trim() || "unknown";
  const now = Date.now();
  const hits = (rateHits.get(ip) ?? []).filter(time => now - time < RATE_WINDOW_MS);
  if (hits.length >= RATE_MAX) {
    throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "TOO_MANY_CHECKS" });
  }
  hits.push(now);
  rateHits.set(ip, hits);
  if (rateHits.size > 5000) rateHits.clear();
}

const riskSchema = z.object({
  clause: z.string(),
  risk: z.enum(["High", "Medium", "Low"]),
  meaning: z.string(),
  why_it_matters: z.string(),
  ask_landlord: z.string(),
});

const analysisSchema = z.object({
  lease_score: z.number(),
  summary: z.string(),
  risks: z.array(riskSchema),
});

export const appRouter = router({
  places: placesRouter,
  // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  lease: router({
    /** The sample text for the "Try a sample agreement" button. */
    sampleText: publicProcedure.query(() => ({ text: SAMPLE_AGREEMENT })),

    /** Analyze an agreement. The sample returns saved data, so it is always fast. */
    analyze: publicProcedure
      .input(z.object({ text: z.string().max(60000) }))
      .mutation(async ({ input, ctx }): Promise<{ source: "sample" | "live"; analysis: AnalysisResult }> => {
        const text = input.text.trim();
        if (text.length < 100) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "TOO_SHORT" });
        }
        if (isSampleAgreement(text)) {
          return { source: "sample", analysis: sampleData as AnalysisResult };
        }
        rateLimit(ctx);
        try {
          const analysis = await analyzeAgreement(text);
          return { source: "live", analysis: { ...analysis, translations: {} } };
        } catch (error) {
          console.error("[Lease] Analysis failed:", error);
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "ANALYSIS_FAILED" });
        }
      }),

    /** Translate the plain-language fields of a live result into Kannada or Hindi. */
    translate: publicProcedure
      .input(z.object({ analysis: analysisSchema, language: z.enum(["kn", "hi"]) }))
      .mutation(async ({ input, ctx }) => {
        rateLimit(ctx);
        try {
          return await translateAnalysis(input.analysis, input.language);
        } catch (error) {
          console.error("[Lease] Translation failed:", error);
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "TRANSLATION_FAILED" });
        }
      }),

    /** Read the text from a photo of an agreement. */
    readImage: publicProcedure
      .input(z.object({ dataUrl: imageDataUrl }))
      .mutation(async ({ input, ctx }) => {
        rateLimit(ctx);
        try {
          return { text: await readAgreementImage(input.dataUrl) };
        } catch (error) {
          console.error("[Lease] Image read failed:", error);
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "IMAGE_FAILED" });
        }
      }),

    /** Read the furniture list (for example Annexure A) from the agreement. */
    furnitureList: publicProcedure
      .input(z.object({ text: z.string().max(60000) }))
      .mutation(async ({ input, ctx }) => {
        if (isSampleAgreement(input.text)) return { items: saved.list };
        rateLimit(ctx);
        try {
          return { items: await extractFurnitureList(input.text) };
        } catch (error) {
          console.error("[Lease] Furniture list failed:", error);
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "LIST_FAILED" });
        }
      }),

    /** Check the photos of the flat. The sample photos return saved data, so they are always fast. */
    scanPhotos: publicProcedure
      .input(
        z.object({
          photos: z.array(imageDataUrl).max(10),
          list: z.array(z.object({ name: z.string(), quantity: z.number() })).max(100),
          sample: z.boolean(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        if (input.sample) return { items: saved.scan.items };
        if (input.photos.length === 0) throw new TRPCError({ code: "BAD_REQUEST", message: "NO_PHOTOS" });
        rateLimit(ctx);
        try {
          return { items: await scanFurniture(input.photos, input.list) };
        } catch (error) {
          console.error("[Lease] Scan failed:", error);
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "SCAN_FAILED" });
        }
      }),

    /** Write a fairer clause for each High or Medium risk clause. */
    counterClauses: publicProcedure
      .input(
        z.object({
          risks: z
            .array(z.object({ clause: z.string(), risk: z.string(), safer_text: z.string().max(2000).optional() }))
            .max(30),
          sample: z.boolean(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        if (input.sample) {
          const byClause = new Map(saved.counter.map(item => [item.clause, item.fairer]));
          const items = input.risks.map(risk => ({
            clause: risk.clause,
            risk: risk.risk,
            fairer: risk.safer_text?.trim() || (byClause.get(risk.clause) ?? ""),
          }));
          if (items.every(item => item.fairer)) return { items };
        }
        rateLimit(ctx);
        try {
          return { items: await counterClauses(input.risks) };
        } catch (error) {
          console.error("[Lease] Counter clauses failed:", error);
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "COUNTER_FAILED" });
        }
      }),

    /** Compare the move-in photos with the move-out photos. The sample returns saved data. */
    moveOutCheck: publicProcedure
      .input(
        z.object({
          photos: z.array(imageDataUrl).max(10),
          moveIn: z
            .array(z.object({ item: z.string(), photo: imageDataUrl }))
            .max(10),
          sample: z.boolean(),
          /** The report ID from the move-in report, when there is one. */
          reportId: z.string().regex(/^[A-Za-z0-9-]{8,40}$/).optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        if (input.sample) {
          // Sample data cannot be rated: there is no rating token.
          return { items: sampleMoveOut.items, ratingToken: null };
        }
        if (input.photos.length === 0) throw new TRPCError({ code: "BAD_REQUEST", message: "NO_PHOTOS" });
        rateLimit(ctx);
        try {
          const items = await compareMoveOut(input.moveIn, input.photos);
          const reportId =
            input.reportId ??
            `LL-MO-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
          return { items, ratingToken: ratingTokenForCheck({ sample: false, reportId, items }) };
        } catch (error) {
          console.error("[Lease] Move-out check failed:", error);
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "MOVEOUT_FAILED" });
        }
      }),
  }),
});

export type AppRouter = typeof appRouter;
