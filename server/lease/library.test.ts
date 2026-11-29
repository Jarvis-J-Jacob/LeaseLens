import { describe, expect, it } from "vitest";
import { CATEGORIES, LIBRARY, matchClause, normalizeCategory, sharedWordCount } from "./library";

describe("clause library", () => {
  it("has 112 clauses in 14 categories", () => {
    expect(LIBRARY).toHaveLength(112);
    expect(CATEGORIES).toHaveLength(14);
  });

  it("finds an exact match inside the category", () => {
    const clause =
      "The tenant shall pay a painting charge of one month rent (Rs. 35,000), deducted from the deposit.";
    const entry = matchClause(clause, "painting-charges");
    expect(entry).not.toBeNull();
    expect(entry!.id).toBe("LL-BLR-025");
    expect(entry!.category).toBe("painting-charges");
  });

  it("returns null when no entry in the category matches", () => {
    const clause = "The tenant must park the car only in the visitor parking area.";
    expect(matchClause(clause, "guests")).toBeNull();
  });

  it("returns null for the category other", () => {
    const clause = "The tenant shall pay a painting charge of one month rent (Rs. 35,000).";
    expect(matchClause(clause, "other")).toBeNull();
  });

  it("maps unknown categories to other", () => {
    expect(normalizeCategory("deposit")).toBe("deposit");
    expect(normalizeCategory("Deposit")).toBe("deposit");
    expect(normalizeCategory("parking")).toBe("other");
    expect(normalizeCategory(undefined)).toBe("other");
  });

  it("counts shared words without stopwords", () => {
    expect(sharedWordCount("The tenant shall pay painting charge", "painting charge of rent")).toBe(2);
  });
});

describe("clause library translations", () => {
  const FIELDS = ["plain_meaning_kn", "plain_meaning_hi", "safer_text_kn", "safer_text_hi"] as const;
  const kannada = /[\u0C80-\u0CFF]/;
  const devanagari = /[\u0900-\u097F]/;

  it("gives every clause all 4 translated fields, none empty", () => {
    for (const clause of LIBRARY) {
      for (const field of FIELDS) {
        const value = String(clause[field] ?? "").trim();
        expect(value.length, `${clause.id} ${field}`).toBeGreaterThan(0);
      }
    }
  });

  it("writes Kannada fields in Kannada script and Hindi fields in Devanagari", () => {
    for (const clause of LIBRARY) {
      expect(kannada.test(clause.plain_meaning_kn), clause.id).toBe(true);
      expect(kannada.test(clause.safer_text_kn), clause.id).toBe(true);
      expect(devanagari.test(clause.plain_meaning_hi), clause.id).toBe(true);
      expect(devanagari.test(clause.safer_text_hi), clause.id).toBe(true);
    }
  });
});
