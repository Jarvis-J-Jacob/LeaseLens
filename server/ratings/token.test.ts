import { describe, expect, it } from "vitest";
import {
  createRatingToken,
  ratingTokenForCheck,
  TOKEN_MAX_AGE_MS,
  verifyRatingToken,
} from "./token";

// The tests use a fixed secret when the environment has none.
process.env.MANUS_JWT_SECRET = process.env.MANUS_JWT_SECRET || "test-secret-for-rating-tokens";

const now = Date.UTC(2026, 10, 29, 5, 0, 0);
const input = {
  reportId: "LL-2026-AB12",
  newDamageCount: 1,
  alreadyThereCount: 3,
};

describe("rating token", () => {
  it("accepts a good token and keeps the counts", () => {
    const token = createRatingToken(input, now);
    const result = verifyRatingToken(token, now + 60_000);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.reportId).toBe(input.reportId);
      expect(result.value.newDamageCount).toBe(1);
      expect(result.value.alreadyThereCount).toBe(3);
    }
  });

  it("rejects a token with a changed count", () => {
    const token = createRatingToken(input, now);
    const [payload, signature] = token.split(".");
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    data.newDamageCount = 0;
    data.alreadyThereCount = 40;
    const changed = Buffer.from(JSON.stringify(data), "utf8").toString("base64url");
    const result = verifyRatingToken(`${changed}.${signature}`, now);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("TOKEN_BAD_SIGNATURE");
  });

  it("rejects a wrong signature", () => {
    const token = createRatingToken(input, now);
    const [payload] = token.split(".");
    const result = verifyRatingToken(`${payload}.notarealsignature`, now);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("TOKEN_BAD_SIGNATURE");
    expect(verifyRatingToken("garbage", now).ok).toBe(false);
  });

  it("rejects a token older than 30 days", () => {
    const old = createRatingToken(input, now - TOKEN_MAX_AGE_MS - 60_000);
    const result = verifyRatingToken(old, now);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("TOKEN_EXPIRED");
    const fresh = createRatingToken(input, now - TOKEN_MAX_AGE_MS + 60_000);
    expect(verifyRatingToken(fresh, now).ok).toBe(true);
  });

  it("gives no token for the sample move-out flow", () => {
    const items = [
      { status: "Already there" },
      { status: "Already there" },
      { status: "Already there" },
      { status: "New damage" },
    ];
    expect(ratingTokenForCheck({ sample: true, reportId: "LL-2026-SRC4", items }, now)).toBeNull();
    const real = ratingTokenForCheck({ sample: false, reportId: "LL-2026-SRC4", items }, now);
    expect(real).not.toBeNull();
    const result = verifyRatingToken(real as string, now);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.alreadyThereCount).toBe(3);
      expect(result.value.newDamageCount).toBe(1);
    }
  });
});
