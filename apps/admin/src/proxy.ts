import { createLocaleProxy } from "@lalibela/site-config/proxy";

/** Language routing, cross-site refusal and the per-request nonce policy for the admin app. */
export const proxy = createLocaleProxy({ locales: ["en"], nonce: true });

// Every page and route except build assets and static files. Next.js reads this statically.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|brand/|sw.js|offline.html).*)"],
};
