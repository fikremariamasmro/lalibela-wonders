import { appUrl, publicUrl } from "@lalibela/site-config";
import { destinations, pages, settings, tours } from "@/lib/data";

export const dynamic = "force-dynamic";

/** What the business is, its tours, places, guides and how to reach it, for AI assistants (docs/standards/seo-and-ai.md#ai-assistants). */
export async function GET() {
  const [s, t, d, p] = await Promise.all([settings("en"), tours("en"), destinations("en"), pages("en")]);
  const x = s.data;
  const lines = [
    `# ${x?.businessName ?? "Lalibela Wonders Tours"}`,
    "",
    `> ${x?.tagline ?? "Private tours of Lalibela's rock-hewn churches and northern Ethiopia with a licensed local guide."}`,
    "",
    "Private and small-group tours in Ethiopia, run from Lalibela by local guides, in English, German and French.",
    ...(x?.whatsApp || x?.email ? ["", `Contact: ${[x?.whatsApp ? `WhatsApp ${x.whatsApp}` : null, x?.email].filter(Boolean).join(", ")}`] : []),
    "",
    "## Tours",
    ...(t.data?.items ?? []).map((tour) => `- [${tour.title}](${appUrl("web", "en", `/tours/${tour.slug}`)}): ${tour.days} days. ${tour.summary ?? ""}`.trim()),
    "",
    "## Destinations",
    ...(d.data ?? []).map((place) => `- [${place.name}](${appUrl("web", "en", `/destinations/${place.slug}`)}): ${place.summary ?? ""}`.trim()),
    "",
    "## Guides and pages",
    ...(p.data?.items ?? []).map((page) => `- [${page.title}](${appUrl("web", "en", `/${page.slug}`)})${page.summary ? `: ${page.summary}` : ""}`),
    "",
    "## Shop",
    `- [Handmade crafts from Lalibela](${appUrl("shop", "en", "/products")}): crosses, icons and textiles from named makers, sent worldwide. Details for assistants: ${publicUrl("shop")}/llms.txt`,
  ];
  return new Response(lines.join("\n") + "\n", { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
