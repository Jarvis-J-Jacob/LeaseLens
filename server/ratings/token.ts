import { createHmac, timingSafeEqual } from "node:crypto";
import type { Result } from "./logic";

/**
 * A rating token is made only at the end of a real move-out check. It holds the report ID,
 * the damage counts and the time. The server signs it with HMAC-SHA256, using
 * MANUS_JWT_SECRET. The client cannot change the counts: any change breaks the signature.
 */
export const TOKEN_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
/** A token from the future (more than this) is not accepted. */
const CLOCK_SKEW_MS = 5 * 60 * 1000;

export type RatingToken = {
  reportId: string;
  newDamageCount: number;
  alreadyThereCount: number;
  at: number;
};

export type RatingTokenInput = Omit<RatingToken, "at">;

function secret(): string {
  const value = process.env.MANUS_JWT_SECRET;
  if (!value) throw new Error("MANUS_JWT_SECRET is not set");
  return value;
}

function sign(payload: string, key: string): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

function sameText(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function createRatingToken(input: RatingTokenInput, now = Date.now()): string {
  const token: RatingToken = {
    reportId: input.reportId,
    newDamageCount: input.newDamageCount,
    alreadyThereCount: input.alreadyThereCount,
    at: now,
  };
  const payload = Buffer.from(JSON.stringify(token), "utf8").toString("base64url");
  return `${payload}.${sign(payload, secret())}`;
}

export function verifyRatingToken(token: string, now = Date.now()): Result<RatingToken> {
  const parts = token.split(".");
  if (parts.length !== 2 || parts[0].length === 0 || parts[1].length === 0) {
    return { ok: false, error: "TOKEN_INVALID" };
  }
  const [payload, signature] = parts;
  if (!sameText(sign(payload, secret()), signature)) {
    return { ok: false, error: "TOKEN_BAD_SIGNATURE" };
  }
  let data: unknown;
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return { ok: false, error: "TOKEN_INVALID" };
  }
  const value = data as Partial<RatingToken>;
  if (
    typeof value !== "object" ||
    value === null ||
    typeof value.reportId !== "string" ||
    !/^[A-Za-z0-9-]{8,40}$/.test(value.reportId) ||
    !Number.isInteger(value.newDamageCount) ||
    !Number.isInteger(value.alreadyThereCount) ||
    (value.newDamageCount as number) < 0 ||
    (value.alreadyThereCount as number) < 0 ||
    (value.newDamageCount as number) > 50 ||
    (value.alreadyThereCount as number) > 50 ||
    typeof value.at !== "number"
  ) {
    return { ok: false, error: "TOKEN_INVALID" };
  }
  if (value.at > now + CLOCK_SKEW_MS) return { ok: false, error: "TOKEN_INVALID" };
  if (now - value.at > TOKEN_MAX_AGE_MS) return { ok: false, error: "TOKEN_EXPIRED" };
  return {
    ok: true,
    value: {
      reportId: value.reportId,
      newDamageCount: value.newDamageCount as number,
      alreadyThereCount: value.alreadyThereCount as number,
      at: value.at,
    },
  };
}

export type MoveOutItem = { status: string };

/**
 * Make the token at the end of a move-out check. A sample check gets no token, so sample
 * data cannot be rated.
 */
export function ratingTokenForCheck(
  input: { sample: boolean; reportId: string; items: MoveOutItem[] },
  now = Date.now()
): string | null {
  if (input.sample) return null;
  return createRatingToken(
    {
      reportId: input.reportId,
      newDamageCount: input.items.filter(item => item.status === "New damage").length,
      alreadyThereCount: input.items.filter(item => item.status === "Already there").length,
    },
    now
  );
}
