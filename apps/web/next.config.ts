import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { IMAGE_ORIGINS, contentSecurityPolicy, securityHeaders } from "@lalibela/web-security";

/** Cloudflare Turnstile on the public forms; allowed always, loaded only where a site key is set. */
const TURNSTILE = "https://challenges.cloudflare.com";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  outputFileTracingRoot: path.join(__dirname, "../.."),
  transpilePackages: ["@lalibela/ui", "@lalibela/site-config"],
  // `pnpm typecheck` is the enforced type gate, as in BranaPay.
  typescript: { ignoreBuildErrors: true },
  async headers() {
    // Pages are generated once and cached (ADR 0003), so the policy is static: see ADR 0013.
    return [
      { source: "/:path*", headers: securityHeaders({ csp: contentSecurityPolicy({ images: [...IMAGE_ORIGINS], scripts: [TURNSTILE], frames: [TURNSTILE] }) }) },
      { source: "/:dir(icons|brand)/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default withNextIntl(nextConfig);
