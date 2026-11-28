/** Smoke test for the lease procedures. Run while the dev server is up. */
import { SAMPLE_AGREEMENT } from "../server/lease/sample";

const BASE = "http://localhost:3000/api/trpc";

async function call<T>(path: string, input: unknown): Promise<T> {
  const started = Date.now();
  const response = await fetch(`${BASE}/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ json: input }),
  });
  const body = (await response.json()) as { result?: { data?: { json?: T } }; error?: unknown };
  const ms = Date.now() - started;
  if (!response.ok || !body.result?.data?.json) {
    throw new Error(`${path} failed (${response.status}) after ${ms}ms: ${JSON.stringify(body).slice(0, 600)}`);
  }
  console.log(`${path}: ok in ${ms} ms`);
  return body.result.data.json;
}

const LIVE_AGREEMENT = `RENTAL AGREEMENT

This agreement is made on 2 May 2026 between Mr. Ravi Kumar (Landlord), Koramangala, Bengaluru, and Ms. Priya Nair (Tenant), for Flat 5C, 4th Block, Koramangala.

1. TERM. The tenancy starts on 10 May 2026 for 11 months. There is a lock-in of 6 months. If the tenant leaves during the lock-in, the tenant pays the rent for the notice period only.

2. RENT. The monthly rent is Rs. 28,000. The rent is due on the 7th day of each month. The tenant pays the rent by UPI transfer.

3. SECURITY DEPOSIT. The tenant pays a security deposit of Rs. 84,000, which is equal to 3 months of rent. The landlord returns the deposit within 30 days after the tenant leaves, after deducting the cost of damage.

4. RENT INCREASE. The rent increases by 7% at each renewal, once a year.

5. NOTICE. Either party may end the tenancy by giving 2 months written notice.

6. ENTRY. The landlord may enter the flat after giving 24 hours notice, or at any time in an emergency.

7. REPAIRS. The tenant pays for small repairs up to Rs. 1,500. The landlord pays for structural repairs and waterproofing.

8. MAINTENANCE. The tenant pays a monthly maintenance charge of Rs. 1,800 to the society.

9. The landlord keeps the original keys of the flat at all times and may use them to check the flat when the tenant is away for more than a week.`;

async function main() {
  const sample = await call<{ source: string; analysis: { lease_score: number; risks: unknown[] } }>(
    "lease.analyze",
    { text: SAMPLE_AGREEMENT }
  );
  console.log(`  sample -> source=${sample.source} score=${sample.analysis.lease_score} risks=${sample.analysis.risks.length}`);

  const live = await call<{
    source: string;
    analysis: { lease_score: number; summary: string; risks: { risk: string; clause: string }[] };
  }>("lease.analyze", { text: LIVE_AGREEMENT });
  console.log(`  live -> source=${live.source} score=${live.analysis.lease_score} risks=${live.analysis.risks.length}`);
  live.analysis.risks.forEach(item => console.log(`    ${item.risk}: ${item.clause.slice(0, 60)}`));
  console.log(`  summary: ${live.analysis.summary}`);

  const hindi = await call<{ summary: string; risks: { ask_landlord: string }[] }>("lease.translate", {
    analysis: live.analysis,
    language: "hi",
  });
  console.log(`  hi summary: ${hindi.summary.slice(0, 90)}`);
  console.log(`  hi first ask: ${hindi.risks[0]?.ask_landlord.slice(0, 90)}`);
}

main().catch(error => {
  console.error(error.message);
  process.exit(1);
});
