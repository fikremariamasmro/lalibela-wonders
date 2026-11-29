import { afterEach, describe, expect, it } from "vitest";
import { appUrl, isLocale, publicUrl, sharedCookieDomain } from "./index";

const saved = { ...process.env };
afterEach(() => { process.env = { ...saved }; });

describe("publicUrl", () => {
  it("uses the deployment's setting without a trailing slash", () => {
    process.env.SHOP_PUBLIC_URL = "https://shop.lalibelawonderstours.com/";
    expect(publicUrl("shop")).toBe("https://shop.lalibelawonderstours.com");
  });

  it("falls back to the local development address", () => {
    delete process.env.MEDIA_PUBLIC_URL;
    expect(publicUrl("media")).toBe("http://localhost:7205");
  });

  it("ignores a value that isn't an http(s) URL", () => {
    process.env.WEB_PUBLIC_URL = "javascript:alert(1)";
    expect(publicUrl("web")).toBe("http://localhost:7203");
  });
});

describe("appUrl", () => {
  it("builds absolute, localized cross-app links", () => {
    process.env.WEB_PUBLIC_URL = "https://lalibelawonderstours.com";
    expect(appUrl("web", "de", "/tours/lalibela")).toBe("https://lalibelawonderstours.com/de/tours/lalibela");
    expect(appUrl("web", "fr")).toBe("https://lalibelawonderstours.com/fr");
    expect(appUrl("web", "en", "about")).toBe("https://lalibelawonderstours.com/en/about");
  });
});

describe("locales and cookies", () => {
  it("knows only the launch locales", () => {
    expect(isLocale("en")).toBe(true);
    expect(isLocale("am")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });

  it("shares cookies only on a well-formed parent domain", () => {
    process.env.COOKIE_DOMAIN = ".lalibelawonderstours.com";
    expect(sharedCookieDomain()).toBe(".lalibelawonderstours.com");
    process.env.COOKIE_DOMAIN = "bad domain;";
    expect(sharedCookieDomain()).toBeUndefined();
  });
});
