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
import { counterClauses, extractFurnitureList, scanFurniture } from "./lease/furniture";
import sampleFurniture from "./lease/sampleFurniture.json";
import type { SavedFurniture } from "./lease/furniture";

const saved = sampleFurniture as SavedFurniture;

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
      .mutation(async ({ input }): Promise<{ source: "sample" | "live"; analysis: AnalysisResult }> => {
        const text = input.text.trim();
        if (text.length < 100) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "TOO_SHORT" });
        }
        if (isSampleAgreement(text)) {
          return { source: "sample", analysis: sampleData as AnalysisResult };
        }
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
      .mutation(async ({ input }) => {
        try {
          return await translateAnalysis(input.analysis, input.language);
        } catch (error) {
          console.error("[Lease] Translation failed:", error);
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "TRANSLATION_FAILED" });
        }
      }),

    /** Read the text from a photo of an agreement. */
    readImage: publicProcedure
      .input(z.object({ dataUrl: z.string().max(8_000_000) }))
      .mutation(async ({ input }) => {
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
      .mutation(async ({ input }) => {
        if (isSampleAgreement(input.text)) return { items: saved.list };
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
          photos: z.array(z.string().max(8_000_000)).max(10),
          list: z.array(z.object({ name: z.string(), quantity: z.number() })).max(100),
          sample: z.boolean(),
        })
      )
      .mutation(async ({ input }) => {
        if (input.sample) return { items: saved.scan.items };
        if (input.photos.length === 0) throw new TRPCError({ code: "BAD_REQUEST", message: "NO_PHOTOS" });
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
          risks: z.array(z.object({ clause: z.string(), risk: z.string() })).max(30),
          sample: z.boolean(),
        })
      )
      .mutation(async ({ input }) => {
        if (input.sample) {
          const byClause = new Map(saved.counter.map(item => [item.clause, item.fairer]));
          const items = input.risks.map(risk => ({
            clause: risk.clause,
            risk: risk.risk,
            fairer: byClause.get(risk.clause) ?? "",
          }));
          if (items.every(item => item.fairer)) return { items };
        }
        try {
          return { items: await counterClauses(input.risks) };
        } catch (error) {
          console.error("[Lease] Counter clauses failed:", error);
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "COUNTER_FAILED" });
        }
      }),
  }),
});

export type AppRouter = typeof appRouter;
