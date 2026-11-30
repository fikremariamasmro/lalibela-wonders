import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { securityHeaders } from "@lalibela/web-security";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  output: "standalone",
  // Image uploads (up to 20 MB, docs/modules/media) pass through proxy.ts, which buffers bodies up to this size.
  experimental: { proxyClientMaxBodySize: "21mb" },
  poweredByHeader: false,
  outputFileTracingRoot: path.join(__dirname, "../.."),
  transpilePackages: ["@lalibela/ui", "@lalibela/site-config"],
  // `pnpm typecheck` is the enforced type gate, as in BranaPay.
  typescript: { ignoreBuildErrors: true },
  async headers() {
    // The admin app's Content Security Policy carries a per-request nonce, set by src/proxy.ts.
    return [
      { source: "/:path*", headers: securityHeaders() },
      { source: "/:dir(icons|brand)/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default withNextIntl(nextConfig);
