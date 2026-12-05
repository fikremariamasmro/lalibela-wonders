import { appUrl, publicUrl } from "@lalibela/site-config";
import { artisans, categories, products, settings } from "@/lib/data";

export const dynamic = "force-dynamic";

const usd = (cents: number) => `US$ ${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;

/**
 * The shop for AI assistants (docs/standards/seo-and-ai.md#ai-assistants): what it sells, how buying and shipping work,
 * each kind of craft and each piece for sale with its price, and how to reach it. Built from the published catalogue.
 */
export async function GET() {
  const [s, c, p, a] = await Promise.all([settings("en"), categories("en"), products("en"), artisans("en")]);
  const x = s.data;
  const items = p.data?.items ?? [];
  const price = (from: number | null, to: number | null) => (from == null ? "" : to != null && to > from ? `from ${usd(from)}` : usd(from));
  const lines = [
    `# ${x?.businessName ?? "Lalibela Wonders Shop"}`,
    "",
    `> ${x?.tagline ?? "Handmade crosses, icons and textiles from named makers in Lalibela, Ethiopia, sent worldwide."}`,
    "",
    "New handmade work from artisans in and around Lalibela, Ethiopia: never antiques or church property, and every parcel carries an itemised receipt for customs.",
    "Prices are in US dollars. Guest checkout in English, German or French; the site shows prices in the visitor's currency as a guide.",
    "Shipping goes to every country with tracking. The price at checkout is an estimate: staff weigh the parcel, check that day's postal rate and email the final total, usually within one working day. The customer then pays by bank transfer; the pieces are held for 72 hours.",
    `The shop belongs to the tour operator ${publicUrl("web")}, which runs tours of Lalibela, including visits to the workshops.`,
    ...(x?.whatsApp || x?.email ? ["", `Contact: ${[x?.whatsApp ? `WhatsApp ${x.whatsApp}` : null, x?.email].filter(Boolean).join(", ")}`] : []),
    "",
    "## Kinds of craft",
    ...(c.data ?? []).filter((k) => k.count > 0).map((k) => `- [${k.name}](${appUrl("shop", "en", `/category/${k.slug}`)}): ${k.count} pieces.${k.summary ? ` ${k.summary}` : ""}`),
    "",
    "## Pieces for sale",
    ...items.filter((i) => i.inStock).map((i) =>
      `- [${i.title}](${appUrl("shop", "en", `/products/${i.slug}`)}): ${[price(i.priceFromCents, i.priceToCents), i.category?.name, i.artisan ? `by ${i.artisan}` : null].filter(Boolean).join(", ")}.${i.summary ? ` ${i.summary}` : ""}`),
    ...((a.data ?? []).length > 0 ? ["", "## The makers", ...(a.data ?? []).map((m) => `- ${m.name}${m.place ? `, ${m.place}` : ""}${m.story ? `: ${m.story.split("\n")[0]}` : ""}`), `- All makers: ${appUrl("shop", "en", "/artisans")}`] : []),
    "",
    "## Pages",
    `- [All pieces](${appUrl("shop", "en", "/products")})`,
    `- [All pieces in German](${appUrl("shop", "de", "/products")}), [in French](${appUrl("shop", "fr", "/products")})`,
  ];
  return new Response(lines.join("\n") + "\n", { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
