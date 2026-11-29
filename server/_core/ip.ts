/**
 * The live app has 2 proxies in front of it (a CDN and the platform router). Each one adds the
 * address it received to X-Forwarded-For. So the client address is 2 places from the right of
 * the chain. A fake X-Forwarded-For header only adds entries to the left, and the app ignores them.
 *
 * This was checked on the live URL: a plain request had ["<client>", "<cdn>"] and a request with
 * "X-Forwarded-For: 1.2.3.4" had ["1.2.3.4", "<client>", "<cdn>"].
 */
export const TRUSTED_PROXY_HOPS = 2;

type RequestLike = {
  ip?: string;
  headers: Record<string, unknown>;
  socket?: { remoteAddress?: string };
};

/** Pick the client address from the X-Forwarded-For list plus the socket address. */
export function clientIpFrom(chain: string[], hops = TRUSTED_PROXY_HOPS): string {
  const clean = chain.map(value => value.trim()).filter(Boolean);
  if (clean.length === 0) return "unknown";
  const index = clean.length - 1 - hops;
  return clean[index] ?? clean[clean.length - 1];
}

/** The client IP address. Use this everywhere instead of req.ip or the first X-Forwarded-For entry. */
export function getClientIp(req: RequestLike): string {
  const forwarded = String(req.headers["x-forwarded-for"] ?? "");
  const chain = [...forwarded.split(","), req.socket?.remoteAddress ?? req.ip ?? ""];
  return clientIpFrom(chain);
}
