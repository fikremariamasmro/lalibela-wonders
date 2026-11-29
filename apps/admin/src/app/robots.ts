import type { MetadataRoute } from "next";

/** The admin app is never listed by search engines or AI assistants. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
