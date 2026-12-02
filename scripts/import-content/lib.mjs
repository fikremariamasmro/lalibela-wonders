// What the v1 content becomes (docs/modules/content/workflows.md#seeding-from-v1). Pure functions: tested in lib.test.mjs.
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const LOCALES = ["en", "de", "fr"];

/** A slug from a title, as the API suggests them: accents folded (é→e, ä→ae, ß→ss), words joined by hyphens. */
export function slugFrom(text) {
  const folded = text.trim().toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .normalize("NFD").replace(/[̀-ͯ]/g, "");
  return folded.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 76) || "page";
}

/** v1's About page in one language as Content texts: the first sentence is the summary (shown under the title), the body
 * carries on from there with the story, the company and its services, and Dave. */
export function aboutPage(about) {
  const services = (about.company?.services ?? []).map((s) => `- **${s.title}**: ${s.description}`).join("\n");
  const body = [
    about.description2,
    about.company ? `## ${about.company.title}\n\n${about.company.description}` : null,
    services || null,
    about.me ? `## ${about.me.heading}\n\n**${about.me.name}**: ${about.me.description}` : null,
  ].filter(Boolean).join("\n\n");
  return { title: about.title, summary: about.description1, body, slug: slugFrom(about.title) };
}

/** The site settings v1 knew: the WhatsApp number (also the phone), the public email, Lalibela, and a tagline per language. */
export function settingsFrom(common, email) {
  const number = common.en.whatsapp?.phone?.replace(/\s+/g, "");
  return {
    businessName: "Lalibela Wonders Tours", phone: number, whatsApp: number, email, town: "Lalibela", region: "Amhara", country: "ET",
    taglines: Object.fromEntries(LOCALES.map((l) => [l, common[l]?.footer?.about]).filter(([, v]) => v && v.length <= 160)),
  };
}

/**
 * The v1 addresses and where they go now. v1 had no language in its paths; English is the target.
 * A tour or destination goes to the catalog record with the same English address when there is one, else to its list.
 */
export function v1Redirects({ aboutSlug, tourSlugs, destinationSlugs, catalogTours, catalogDestinations }) {
  const to = (kind, slug, live) => (live.includes(slug) ? `/en/${kind}/${slug}` : `/en/${kind}`);
  return [
    { from: "/about", to: `/en/${aboutSlug}` },
    { from: "/contact", to: "/en/contact" },
    { from: "/book", to: "/en/contact" },
    { from: "/tours", to: "/en/tours" },
    { from: "/destinations", to: "/en/destinations" },
    ...tourSlugs.map((s) => ({ from: `/tours/${s}`, to: to("tours", s, catalogTours) })),
    ...destinationSlugs.map((s) => ({ from: `/destinations/${s}`, to: to("destinations", s, catalogDestinations) })),
  ];
}

/** Reads v1's content folder (read-only). */
export function readV1(dir) {
  const read = (locale, file) => JSON.parse(readFileSync(join(dir, locale, file), "utf8"));
  return {
    about: Object.fromEntries(LOCALES.map((l) => [l, read(l, "about.json")])),
    common: Object.fromEntries(LOCALES.map((l) => [l, read(l, "common.json")])),
    tourSlugs: read("en", "tours.json").map((t) => t.slug).filter(Boolean),
    destinationSlugs: read("en", "destinations.json").map((d) => d.slug).filter(Boolean),
    testimonials: read("en", "testimonials.json").list ?? [],
  };
}

/** "Sylvio M'radamy" → "Sylvio M.": how a review shows a traveller's name. */
export function shortName(name) {
  const parts = String(name).trim().split(/\s+/);
  if (parts.length < 2 || parts[0].includes("&")) return parts.join(" ");
  return `${parts[0]} ${parts.at(-1)[0].toUpperCase()}.`;
}
