import { describe, expect, it } from "vitest";
import { clientIpFrom, getClientIp, TRUSTED_PROXY_HOPS } from "./ip";

const socket = "169.254.169.126";
const cdn = "104.22.222.91";

describe("client IP", () => {
  it("uses 2 trusted proxies", () => {
    expect(TRUSTED_PROXY_HOPS).toBe(2);
  });

  it("gives the same IP with and without a fake X-Forwarded-For header", () => {
    const real = "13.212.68.186";
    const without = getClientIp({ headers: { "x-forwarded-for": `${real},${cdn}` }, socket: { remoteAddress: socket } });
    const withFake = getClientIp({
      headers: { "x-forwarded-for": `1.2.3.4,${real},${cdn}` },
      socket: { remoteAddress: socket },
    });
    expect(without).toBe(real);
    expect(withFake).toBe(real);
    expect(withFake).toBe(without);
  });

  it("ignores many fake entries and spaces", () => {
    const fake = "1.2.3.4, 5.6.7.8, 9.9.9.9";
    expect(getClientIp({ headers: { "x-forwarded-for": `${fake},13.1.1.1,${cdn}` }, socket: { remoteAddress: socket } })).toBe(
      "13.1.1.1"
    );
  });

  it("gives 2 different phones 2 different IPs", () => {
    const phoneA = getClientIp({ headers: { "x-forwarded-for": `49.36.10.5,${cdn}` }, socket: { remoteAddress: socket } });
    const phoneB = getClientIp({ headers: { "x-forwarded-for": `49.36.10.6,${cdn}` }, socket: { remoteAddress: socket } });
    expect(phoneA).not.toBe(phoneB);
  });

  it("falls back to the socket when there is no header", () => {
    expect(clientIpFrom([socket])).toBe(socket);
    expect(clientIpFrom([])).toBe("unknown");
  });
});
