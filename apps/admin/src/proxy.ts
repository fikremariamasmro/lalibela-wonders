import type { NextRequest } from "next/server";
import { createLocaleProxy } from "@lalibela/site-config/proxy";
import { applyToRequest, applyToResponse, refreshIfDue } from "@/lib/session-refresh";

const localeProxy = createLocaleProxy({ locales: ["en"], nonce: true });

/**
 * Language routing, cross-site refusal and the per-request nonce policy, plus the session: when the
 * access token is about to expire it is refreshed here, before any page renders.
 */
export async function proxy(request: NextRequest) {
  const outcome = request.nextUrl.pathname.startsWith("/api/session/") ? null : await refreshIfDue(request);
  applyToRequest(request, outcome);
  const response = await localeProxy(request);
  applyToResponse(response, outcome);
  return response;
}

// Every page and route except build assets and static files. Next.js reads this statically.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|brand/|sw.js|offline.html).*)"],
};
