import { createHmac } from "node:crypto";

type RequestLike = { ip?: string; headers: Record<string, unknown> };

/** Read the IP the same way the rateLimit function in server/routers.ts does. */
export function clientIp(req: RequestLike): string {
  const forwarded = String(req.headers["x-forwarded-for"] ?? "");
  return req.ip || forwarded.split(",")[0].trim() || "unknown";
}

/**
 * Store only a keyed SHA-256 hash of the IP address (HMAC-SHA256). The key is
 * MANUS_JWT_SECRET, so a database copy cannot be used to list IP addresses.
 */
export function hashIp(ip: string): string {
  const key = process.env.MANUS_JWT_SECRET;
  if (!key) throw new Error("MANUS_JWT_SECRET is not set");
  return createHmac("sha256", key).update(`ip:${ip}`).digest("hex");
}
