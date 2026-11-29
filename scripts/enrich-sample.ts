/**
 * Add the library fields (category, library_id, law_reference, safer_text) and the case
 * counts (cases_total, cases_refund, cases) to the saved sample.
 * Run one time. This script makes no AI request.
 *
 *   pnpm tsx scripts/enrich-sample.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { enrichWithCases } from "../server/lease/cases";
import { enrichWithLibrary } from "../server/lease/library";

const PATH = new URL("../server/lease/sampleData.json", import.meta.url);

/** Category of each saved sample clause, in the saved order. */
const SAMPLE_CATEGORIES = [
  "lock-in",
  "rent-increase",
  "deposit",
  "landlord-entry",
  "repairs",
  "painting-charges",
  "deductions-at-move-out",
];

const data = JSON.parse(readFileSync(PATH, "utf8"));
if (data.risks.length !== SAMPLE_CATEGORIES.length) {
  throw new Error(`Expected ${SAMPLE_CATEGORIES.length} risks, found ${data.risks.length}`);
}
data.risks = data.risks.map((risk: { clause: string }, index: number) =>
  enrichWithCases(enrichWithLibrary({ ...risk, category: SAMPLE_CATEGORIES[index] }))
);
writeFileSync(PATH, JSON.stringify(data, null, 2) + "\n");
console.log(`Score ${data.lease_score}, ${data.risks.length} risks`);
for (const risk of data.risks) {
  console.log(
    `- ${risk.category}: ${risk.library_id || "NO MATCH"} | ${risk.law_reference.slice(0, 40)} | cases ${risk.cases_refund}/${risk.cases_total}`
  );
}
