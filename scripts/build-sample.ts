/**
 * Build the saved sample result.
 * Run one time: the sample then opens with no AI request.
 *
 *   MANUS_API_URL="$BUILT_IN_FORGE_API_URL" MANUS_API_KEY="$BUILT_IN_FORGE_API_KEY" \
 *     pnpm tsx scripts/build-sample.ts
 */
import { writeFileSync } from "node:fs";
import { analyzeAgreement, translateAnalysis, type AnalysisResult } from "../server/lease/analysis";
import { SAMPLE_AGREEMENT } from "../server/lease/sample";

async function main() {
  const analysis = await analyzeAgreement(SAMPLE_AGREEMENT);
  const kn = await translateAnalysis(analysis, "kn");
  const hi = await translateAnalysis(analysis, "hi");

  const result: AnalysisResult = { ...analysis, translations: { kn, hi } };
  writeFileSync(
    new URL("../server/lease/sampleData.json", import.meta.url),
    JSON.stringify(result, null, 2) + "\n"
  );
  console.log(`Saved ${analysis.risks.length} risks, score ${analysis.lease_score}`);
  analysis.risks.forEach(item => console.log(`- ${item.risk}: ${item.clause.slice(0, 70)}`));
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
