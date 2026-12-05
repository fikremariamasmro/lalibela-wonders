import { NextResponse, type NextRequest } from "next/server";
import { correlationId, indexable, isCrossSiteRequest, nonceRequestHeaders } from "@lalibela/web-security";
import { apiUrl, DEFAULT_LOCALE, IMAGE_ORIGINS, LANG_COOKIE, sharedCookieDomain, type Locale } from "./index";

export interface LocaleProxyOptions {
  locales: readonly Locale[];
  /** Admin: a per-request nonce policy set here. Public apps: their static policy comes from next.config. */
  nonce?: boolean;
  /** A public site (travel, shop, news): an address without a language is first looked up among its redirects (v1's). */
  site?: "travel" | "shop" | "news";
}

/** The site's redirect for a path, or null; never slower than 1.5 seconds (the locale redirect follows). */
async function redirectFor(site: string, pathname: string): Promise<{ to: string; statusCode: number } | null> {
  try {
    const response = await fetch(`${apiUrl()}/api/v1/public/content/redirects/resolve?site=${site}&path=${encodeURIComponent(pathname)}`,
      { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(1500) });
    if (!response.ok) return null;
    const body = (await response.json()) as { data?: { to: string; statusCode: number } };
    return body.data ?? null;
  } catch {
    return null;
  }
}

/** The language a visitor arrives in: the one they chose before, else their browser's, else English. */
function preferredLocale(request: NextRequest, locales: readonly Locale[]): Locale {
  const chosen = request.cookies.get(LANG_COOKIE)?.value;
  if (chosen && (locales as readonly string[]).includes(chosen)) return chosen as Locale;
  for (const part of (request.headers.get("accept-language") ?? "").split(",")) {
    const tag = part.split(";")[0].trim().slice(0, 2).toLowerCase();
    if ((locales as readonly string[]).includes(tag)) return tag as Locale;
  }
  return locales.includes(DEFAULT_LOCALE) ? DEFAULT_LOCALE : locales[0];
}

/**
 * Every app's request proxy: refuses cross-site form posts, sends a visitor without a language in
 * the address to their language's page, remembers the language on the shared cookie, and passes a
 * correlation ID on. With `nonce`, it also sets the per-request Content Security Policy.
 */
export function createLocaleProxy(options: LocaleProxyOptions) {
  return async function proxy(request: NextRequest) {
    if (isCrossSiteRequest(request)) return NextResponse.json({ success: false, message: "Cross-site request refused." }, { status: 403 });

    const { pathname } = request.nextUrl;
    const first = pathname.split("/")[1];
    const isRoute = pathname.startsWith("/api/") || pathname === "/health" || pathname.includes(".");
    const hasLocale = (options.locales as readonly string[]).includes(first);
    if (!isRoute && !hasLocale) {
      if (options.site && pathname !== "/") {
        const moved = await redirectFor(options.site, pathname);
        if (moved) return NextResponse.redirect(new URL(moved.to, request.nextUrl.origin), moved.statusCode === 302 ? 302 : 301);
      }
      const url = request.nextUrl.clone();
      url.pathname = `/${preferredLocale(request, options.locales)}${pathname === "/" ? "" : pathname}`;
      return NextResponse.redirect(url, 307);
    }

    let response: NextResponse;
    if (options.nonce) {
      const { headers, csp, correlationId: id } = nonceRequestHeaders(request.headers, { images: [...IMAGE_ORIGINS] });
      response = NextResponse.next({ request: { headers } });
      response.headers.set("Content-Security-Policy", csp);
      response.headers.set("X-Correlation-Id", id);
    } else {
      const headers = new Headers(request.headers);
      const id = correlationId(request.headers);
      headers.set("x-correlation-id", id);
      response = NextResponse.next({ request: { headers } });
      response.headers.set("X-Correlation-Id", id);
    }
    // Only production's public sites are for search engines and AI assistants: test deployments and the admin say so
    // in every response, not only in the page's meta tag and robots.txt (docs/standards/seo-and-ai.md#index-control).
    if (!indexable() || !options.site) response.headers.set("X-Robots-Tag", "noindex, nofollow");
    if (hasLocale && request.cookies.get(LANG_COOKIE)?.value !== first)
      // HttpOnly: only the server reads it; Secure on HTTPS.
      response.cookies.set(LANG_COOKIE, first, { path: "/", sameSite: "lax", httpOnly: true, secure: request.nextUrl.protocol === "https:", maxAge: 60 * 60 * 24 * 365, domain: sharedCookieDomain() });
    return response;
  };
}
