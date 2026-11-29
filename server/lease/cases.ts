import casesData from "./cases.json";

/** One residential deposit case from research/cases/cases.csv. */
export type CourtCase = {
  name: string;
  category: string;
  court: string;
  year: number;
  city: string;
  outcome: "tenant won" | "landlord won" | "partly";
  key_reason: string;
  source_url: string;
};

/** Residential cases only. */
export const CASES: CourtCase[] = casesData as CourtCase[];

/** A case counts as a refund when the tenant won or the court partly allowed the claim. */
export function isRefund(item: CourtCase): boolean {
  return item.outcome === "tenant won" || item.outcome === "partly";
}

export type CaseSummary = {
  /** Number of residential cases in this category. */
  total: number;
  /** Number of those cases where the court ordered a refund. */
  refunds: number;
  /** The cases, newest first. */
  cases: CourtCase[];
};

/** Count the residential cases for one category, and list them newest first. */
export function caseSummary(category: string): CaseSummary {
  const key = String(category ?? "").trim().toLowerCase();
  const cases = CASES.filter(item => item.category === key).sort((a, b) => b.year - a.year);
  return {
    total: cases.length,
    refunds: cases.filter(isRefund).length,
    cases,
  };
}

/** A section needs at least this many residential cases in the same category. */
export const MIN_CASES = 2;

/** Add the case counts and the case list to a risky clause. */
export function enrichWithCases<T extends { category?: unknown }>(
  item: T
): T & { cases_total: number; cases_refund: number; cases: CourtCase[] } {
  const summary = caseSummary(String(item.category ?? ""));
  const show = summary.total >= MIN_CASES;
  return {
    ...item,
    cases_total: show ? summary.total : 0,
    cases_refund: show ? summary.refunds : 0,
    cases: show ? summary.cases : [],
  };
}
