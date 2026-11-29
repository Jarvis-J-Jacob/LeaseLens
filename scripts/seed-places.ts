/**
 * Add the 3 demo places with sample ratings. Run one time: the script skips
 * when the sample places already exist, so it never overwrites real ratings.
 *
 *   pnpm tsx scripts/seed-places.ts
 */
import { eq } from "drizzle-orm";
import { places, ratings } from "../drizzle/schema";
import { getDb } from "../server/db";

const SAMPLE = [
  {
    name: "Nestora PG",
    type: "PG" as const,
    area: "Koramangala",
    ratings: [
      { stars: 5, depositReturned: "full" as const, newDamageCount: 0, alreadyThereCount: 2 },
      { stars: 4, depositReturned: "full" as const, newDamageCount: 1, alreadyThereCount: 3 },
      { stars: 5, depositReturned: "part" as const, newDamageCount: 2, alreadyThereCount: 1 },
      { stars: 3, depositReturned: "full" as const, newDamageCount: 0, alreadyThereCount: 1 },
      { stars: 4, depositReturned: "none" as const, newDamageCount: 3, alreadyThereCount: 1 },
      { stars: 5, depositReturned: "full" as const, newDamageCount: 1, alreadyThereCount: 4 },
    ],
  },
  {
    name: "Colive Bloom",
    type: "co-living" as const,
    area: "HSR Layout",
    ratings: [
      { stars: 4, depositReturned: "full" as const, newDamageCount: 0, alreadyThereCount: 3 },
      { stars: 4, depositReturned: "part" as const, newDamageCount: 2, alreadyThereCount: 2 },
      { stars: 5, depositReturned: "full" as const, newDamageCount: 1, alreadyThereCount: 2 },
      { stars: 3, depositReturned: "full" as const, newDamageCount: 1, alreadyThereCount: 0 },
      { stars: 4, depositReturned: "part" as const, newDamageCount: 3, alreadyThereCount: 1 },
    ],
  },
  {
    name: "Urban Nest Managers",
    type: "property manager" as const,
    area: "Indiranagar",
    ratings: [
      { stars: 2, depositReturned: "part" as const, newDamageCount: 4, alreadyThereCount: 0 },
      { stars: 3, depositReturned: "none" as const, newDamageCount: 2, alreadyThereCount: 1 },
    ],
  },
];

async function main() {
  const db = await getDb();
  if (!db) throw new Error("DATABASE_URL is not set");
  let index = 0;
  for (const place of SAMPLE) {
    const existing = await db.select({ id: places.id }).from(places).where(eq(places.name, place.name)).limit(1);
    if (existing.length > 0) {
      console.log(`skip ${place.name}`);
      continue;
    }
    const [created] = await db.insert(places).values({
      name: place.name,
      type: place.type,
      area: place.area,
      isSample: true,
    });
    const placeId = Number(created.insertId);
    for (const [position, rating] of place.ratings.entries()) {
      index += 1;
      await db.insert(ratings).values({
        placeId,
        reportId: `LL-DEMO-${String(index).padStart(4, "0")}`,
        browserId: `sample-browser-${String(position + 1).padStart(2, "0")}`,
        stars: rating.stars,
        depositReturned: rating.depositReturned,
        newDamageCount: rating.newDamageCount,
        alreadyThereCount: rating.alreadyThereCount,
      });
    }
    console.log(`added ${place.name} with ${place.ratings.length} sample ratings`);
  }
  process.exit(0);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
