import { describe, expect, it } from "vitest";
import { CASES, MIN_CASES, caseSummary, enrichWithCases, isRefund } from "./cases";

describe("court cases", () => {
  it("holds the 20 residential cases only", () => {
    expect(CASES).toHaveLength(20);
  });

  it("counts refunds for the deposit category", () => {
    const summary = caseSummary("deposit");
    expect(summary.total).toBe(4);
    expect(summary.refunds).toBe(1);
    expect(summary.cases).toHaveLength(4);
  });

  it("counts a refund for tenant won and partly only", () => {
    expect(isRefund({ outcome: "tenant won" } as never)).toBe(true);
    expect(isRefund({ outcome: "partly" } as never)).toBe(true);
    expect(isRefund({ outcome: "landlord won" } as never)).toBe(false);
  });

  it("lists the cases newest first", () => {
    const years = caseSummary("painting-charges").cases.map(item => item.year);
    expect(years).toEqual([...years].sort((a, b) => b - a));
  });

  it("returns zero for a category with no cases", () => {
    const summary = caseSummary("pets");
    expect(summary.total).toBe(0);
    expect(summary.refunds).toBe(0);
  });

  it("hides the case fields when fewer than 2 cases match", () => {
    const one = enrichWithCases({ category: "deductions-at-move-out" });
    expect(one.cases_total).toBe(0);
    expect(one.cases).toEqual([]);
    const many = enrichWithCases({ category: "notice-period" });
    expect(many.cases_total).toBeGreaterThanOrEqual(MIN_CASES);
    expect(many.cases_refund).toBe(3);
  });
});
