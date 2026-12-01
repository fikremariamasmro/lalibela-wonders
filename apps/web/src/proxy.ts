import { LOCALES } from "@lalibela/site-config";
import { createLocaleProxy } from "@lalibela/site-config/proxy";

/** Language routing and cross-site refusal; the page policy is static (next.config.ts). */
export const proxy = createLocaleProxy({ locales: LOCALES, site: "travel" });

// Every page and route except build assets and static files. Next.js reads this statically.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|brand/|sw.js|offline.html).*)"],
};
