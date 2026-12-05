import { afterEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ws = require("./index.cjs") as typeof import("./index.cjs");

const originalEnv = process.env.LW_ENVIRONMENT;
afterEach(() => {
  if (originalEnv === undefined) delete process.env.LW_ENVIRONMENT;
  else process.env.LW_ENVIRONMENT = originalEnv;
});

describe("contentSecurityPolicy", () => {
  it("allows inline scripts only with the response's nonce when one is given", () => {
    const csp = ws.contentSecurityPolicy({ nonce: "abc", development: false });
    expect(csp).toContain("script-src 'self' 'nonce-abc'");
    expect(csp).not.toContain("'unsafe-inline' ");
    expect(csp).not.toContain("unsafe-eval");
  });

  it("allows Next.js's inline bootstrap without a nonce, never eval in production", () => {
    const csp = ws.contentSecurityPolicy({ development: false });
    expect(csp).toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).not.toContain("upgrade-insecure-requests");
  });

  it("never lets a setting widen the policy beyond plain origins", () => {
    const csp = ws.contentSecurityPolicy({ development: false, scripts: ["https://challenges.cloudflare.com", "*", "'unsafe-eval'", "http://evil.example"] });
    expect(csp).toContain("https://challenges.cloudflare.com");
    expect(csp).not.toMatch(/script-src[^;]*\s\*(\s|;|$)/);
    expect(csp).not.toContain("http://evil.example");
    expect(csp).not.toContain("unsafe-eval");
  });

  it("lists the three image hosts in img-src when asked, and nothing else", () => {
    const csp = ws.contentSecurityPolicy({ development: false, images: [...ws.IMAGE_ORIGINS] });
    const img = csp.split("; ").find((d: string) => d.startsWith("img-src"));
    expect(img).toBe("img-src 'self' data: blob: https://files.lalibelawonderstours.com https://files-test.lalibelawonderstours.com http://localhost:7208");
  });

  it("refuses framing, plugins and foreign form targets", () => {
    const csp = ws.contentSecurityPolicy({});
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("form-action 'self'");
  });
});

describe("isCrossSiteRequest", () => {
  const post = (headers: Record<string, string>) => new Request("https://shop.example.com/api/cart", { method: "POST", headers });

  it("refuses a cross-site post and allows a same-origin one", () => {
    expect(ws.isCrossSiteRequest(post({ "sec-fetch-site": "cross-site" }))).toBe(true);
    expect(ws.isCrossSiteRequest(post({ "sec-fetch-site": "same-site" }))).toBe(true);
    expect(ws.isCrossSiteRequest(post({ "sec-fetch-site": "same-origin" }))).toBe(false);
  });

  it("falls back to Origin for older browsers", () => {
    expect(ws.isCrossSiteRequest(post({ origin: "https://evil.example", host: "shop.example.com" }))).toBe(true);
    expect(ws.isCrossSiteRequest(post({ origin: "https://shop.example.com", host: "shop.example.com" }))).toBe(false);
  });

  it("never refuses a read", () => {
    expect(ws.isCrossSiteRequest(new Request("https://shop.example.com/", { headers: { "sec-fetch-site": "cross-site" } }))).toBe(false);
  });
});

describe("deploymentBadge", () => {
  it("has no badge only in production", () => {
    process.env.LW_ENVIRONMENT = "production";
    expect(ws.deploymentBadge()).toBeNull();
    expect(ws.indexable()).toBe(true);
  });

  it("marks test, development and an unset environment", () => {
    process.env.LW_ENVIRONMENT = "test";
    expect(ws.deploymentBadge()?.label).toBe("TEST");
    process.env.LW_ENVIRONMENT = "development";
    expect(ws.deploymentBadge()?.label).toBe("DEV");
    delete process.env.LW_ENVIRONMENT;
    expect(ws.deploymentBadge()?.label).toBe("DEV");
    expect(ws.indexable()).toBe(false);
  });
});

describe("apiCallHeaders", () => {
  it("passes on the client's address and a safe correlation id only", () => {
    const incoming = new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.2", "x-correlation-id": "<script>" });
    const headers = ws.apiCallHeaders(incoming);
    expect(headers["X-Forwarded-For"]).toBe("10.0.0.2");
    expect(headers["X-Correlation-Id"]).toMatch(/^[a-f0-9]{32}$/);
  });
});
