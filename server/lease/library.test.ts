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
