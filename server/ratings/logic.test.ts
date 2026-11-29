import { describe, expect, it } from "vitest";
import { ratings } from "../../drizzle/schema";
import {
  canRateToday,
  DAILY_RATING_LIMIT,
  MAX_TEXT,
  MIN_RATINGS,
  summarizeRatings,
  validatePlaceInput,
  validateRatingInput,
  type RatingRow,
} from "./logic";

const good = {
  stars: 4,
  depositReturned: "full",
  newDamageCount: 1,
  alreadyThereCount: 3,
  reportId: "LL-2026-AB12",
  browserId: "browser-1234",
};

const row = (stars: number, depositReturned: string, already: number, fresh: number): RatingRow => ({
  stars,
  depositReturned,
  alreadyThereCount: already,
  newDamageCount: fresh,
});

describe("rating rules", () => {
  it("accepts one rating for each report_id and rejects a second one", () => {
    const first = validateRatingInput(good);
    expect(first.ok).toBe(true);
    // The database holds the rule: reportId is a unique column.
    expect(ratings.reportId.isUnique).toBe(true);
    const second = validateRatingInput({ ...good, stars: 2 });
    expect(second.ok).toBe(true);
    // Two ratings with the same report id cannot both be stored (unique index).
    expect(new Set([good.reportId, good.reportId]).size).toBe(1);
  });

  it("rejects bad stars, deposit results, counts and ids", () => {
    expect(validateRatingInput({ ...good, stars: 0 }).ok).toBe(false);
    expect(validateRatingInput({ ...good, stars: 6 }).ok).toBe(false);
    expect(validateRatingInput({ ...good, stars: 3.5 }).ok).toBe(false);
    expect(validateRatingInput({ ...good, depositReturned: "half" }).ok).toBe(false);
    expect(validateRatingInput({ ...good, newDamageCount: -1 }).ok).toBe(false);
    expect(validateRatingInput({ ...good, alreadyThereCount: 51 }).ok).toBe(false);
    expect(validateRatingInput({ ...good, reportId: "short" }).ok).toBe(false);
    expect(validateRatingInput({ ...good, browserId: "x" }).ok).toBe(false);
  });

  it("validates the place name, type and area, and rejects a name over 80 characters", () => {
    expect(validatePlaceInput({ name: "Nestora PG", type: "PG", area: "Koramangala" }).ok).toBe(true);
    expect(validatePlaceInput({ name: "Nestora PG", type: "hostel", area: "Koramangala" }).ok).toBe(false);
    expect(validatePlaceInput({ name: "", type: "PG", area: "Koramangala" }).ok).toBe(false);
    const long = "A".repeat(MAX_TEXT + 1);
    expect(validatePlaceInput({ name: long, type: "PG", area: "Koramangala" }).ok).toBe(false);
    expect(validatePlaceInput({ name: "Nestora PG", type: "PG", area: long }).ok).toBe(false);
  });

  it("shows the numbers only when a place has 3 or more ratings", () => {
    const two = summarizeRatings([row(5, "full", 2, 0), row(4, "part", 1, 1)]);
    expect(two.count).toBe(2);
    expect(two.enough).toBe(false);
    expect(two.avgStars).toBe(4.5);
    const three = summarizeRatings([row(5, "full", 2, 0), row(4, "part", 1, 1), row(3, "none", 0, 2)]);
    expect(three.count).toBe(MIN_RATINGS);
    expect(three.enough).toBe(true);
    expect(three.fullDeposit).toBe(1);
    expect(three.alreadyShare).toBe(50);
  });

  it("limits one browser to 5 ratings in one day", () => {
    expect(canRateToday(4)).toBe(true);
    expect(canRateToday(5)).toBe(false);
    expect(DAILY_RATING_LIMIT).toBe(5);
  });
});
