/** Rules for PG and co-living ratings. Pure functions, so they are easy to test. */

export const PLACE_TYPES = ["PG", "co-living", "property manager"] as const;
export type PlaceType = (typeof PLACE_TYPES)[number];

export const DEPOSIT_RESULTS = ["full", "part", "none"] as const;
export type DepositResult = (typeof DEPOSIT_RESULTS)[number];

export const MAX_TEXT = 80;
export const MAX_COUNT = 50;
export const DAILY_RATING_LIMIT = 5;
export const DAILY_CREATE_LIMIT = 5;
export const DAILY_FLAG_LIMIT = 10;
/** A place needs this many ratings before we show its numbers. */
export const MIN_RATINGS = 3;

const REPORT_ID = /^[A-Za-z0-9-]{8,40}$/;
const BROWSER_ID = /^[A-Za-z0-9-]{8,64}$/;

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export type PlaceInput = { name: string; type: string; area: string };

/** Check the name, the type and the area of a new place. */
export function validatePlaceInput(input: Partial<PlaceInput>): Result<PlaceInput> {
  const name = String(input.name ?? "").trim();
  const area = String(input.area ?? "").trim();
  const type = String(input.type ?? "").trim();
  if (name.length < 2 || name.length > MAX_TEXT) return { ok: false, error: "NAME_LENGTH" };
  if (area.length < 2 || area.length > MAX_TEXT) return { ok: false, error: "AREA_LENGTH" };
  if (!PLACE_TYPES.includes(type as PlaceType)) return { ok: false, error: "TYPE_INVALID" };
  if (!/^[\p{L}\p{N} .,'&()/-]+$/u.test(name)) return { ok: false, error: "NAME_CHARS" };
  return { ok: true, value: { name, area, type } };
}

export type RatingInput = {
  stars: number;
  depositReturned: string;
  newDamageCount: number;
  alreadyThereCount: number;
  reportId: string;
  browserId: string;
};

/** Check the stars, the deposit result, the counts and the ids. */
export function validateRatingInput(input: Partial<RatingInput>): Result<RatingInput> {
  const stars = Number(input.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return { ok: false, error: "STARS_INVALID" };
  const depositReturned = String(input.depositReturned ?? "");
  if (!DEPOSIT_RESULTS.includes(depositReturned as DepositResult)) {
    return { ok: false, error: "DEPOSIT_INVALID" };
  }
  const newDamageCount = Number(input.newDamageCount);
  const alreadyThereCount = Number(input.alreadyThereCount);
  for (const count of [newDamageCount, alreadyThereCount]) {
    if (!Number.isInteger(count) || count < 0 || count > MAX_COUNT) return { ok: false, error: "COUNT_INVALID" };
  }
  const reportId = String(input.reportId ?? "").trim();
  if (!REPORT_ID.test(reportId)) return { ok: false, error: "REPORT_INVALID" };
  const browserId = String(input.browserId ?? "").trim();
  if (!BROWSER_ID.test(browserId)) return { ok: false, error: "BROWSER_INVALID" };
  return {
    ok: true,
    value: { stars, depositReturned, newDamageCount, alreadyThereCount, reportId, browserId },
  };
}

export type RatingRow = {
  stars: number;
  depositReturned: string;
  newDamageCount: number;
  alreadyThereCount: number;
};

export type PlaceSummary = {
  count: number;
  avgStars: number;
  fullDeposit: number;
  /** Share of all damage that was already there, 0 to 100. Null when there was no damage. */
  alreadyShare: number | null;
  /** True when the place has enough ratings to show its numbers. */
  enough: boolean;
};

/** Count the ratings of one place and make its public numbers. */
export function summarizeRatings(rows: RatingRow[]): PlaceSummary {
  const count = rows.length;
  const stars = rows.reduce((sum, row) => sum + row.stars, 0);
  const fullDeposit = rows.filter(row => row.depositReturned === "full").length;
  const already = rows.reduce((sum, row) => sum + row.alreadyThereCount, 0);
  const fresh = rows.reduce((sum, row) => sum + row.newDamageCount, 0);
  const total = already + fresh;
  return {
    count,
    avgStars: count === 0 ? 0 : Math.round((stars / count) * 10) / 10,
    fullDeposit,
    alreadyShare: total === 0 ? null : Math.round((already / total) * 100),
    enough: count >= MIN_RATINGS,
  };
}

/** One browser can give at most 5 ratings in one day. */
export function canRateToday(ratingsInLastDay: number): boolean {
  return ratingsInLastDay < DAILY_RATING_LIMIT;
}
