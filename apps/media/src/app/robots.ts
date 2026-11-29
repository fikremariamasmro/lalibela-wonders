import type { MetadataRoute } from "next";
import { indexable } from "@lalibela/web-security";
import { publicUrl } from "@lalibela/site-config";

// Read per request: test and production run the same image.
export const dynamic = "force-dynamic";

/** Search engines and AI assistants are welcome in production (docs/standards/seo-and-ai.md); every other deployment is closed. */
export default function robots(): MetadataRoute.Robots {
  if (!indexable()) return { rules: { userAgent: "*", disallow: "/" } };
  const origin = publicUrl("media");
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/api/"] },
      {
        userAgent: ["Googlebot", "Bingbot", "OAI-SearchBot", "ChatGPT-User", "GPTBot", "PerplexityBot", "ClaudeBot", "Claude-SearchBot", "Applebot", "Google-Extended", "CCBot"],
        allow: "/",
        disallow: ["/api/"],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
