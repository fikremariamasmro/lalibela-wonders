#!/usr/bin/env node
// Seeds Content from v1 through the API (docs/modules/content/workflows.md#seeding-from-v1): the tours site's About page,
// its settings, and v1's addresses as redirects. Reads v1's content folder and never writes into it. Re-runnable: what is
// already there is left alone, and v1 redirects are re-pointed when a tour or destination has since been added.
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { totp } from "../import-resources/lib.mjs";
import { LOCALES, aboutPage, readV1, settingsFrom, shortName, v1Redirects } from "./lib.mjs";
import { LEGAL } from "./legal.mjs";

const { values: args } = parseArgs({
  options: {
    api: { type: "string", default: "http://localhost:7202" },
    v1: { type: "string" },
    email: { type: "string", default: process.env.LW_IMPORT_EMAIL },
    "public-email": { type: "string" },
    "dry-run": { type: "boolean", default: false },
    help: { type: "boolean", default: false },
  },
});

if (args.help || !args.v1) {
  console.log(`Usage: pnpm --filter @lalibela/import-content run import --v1 <website/src/content> [--public-email <address>]
  --api <url>             the API (default http://localhost:7202)
  --email <address>       an Admin (or LW_IMPORT_EMAIL); password from LW_IMPORT_PASSWORD; two-factor code asked for,
                          or made from LW_IMPORT_TOTP_SECRET
  --public-email <addr>   the business email for the tours site's settings (left empty when not given)
  --dry-run               show what would be done, signed in to nothing`);
  process.exit(args.help ? 0 : 1);
}

const api = args.api.replace(/\/+$/, "");
const v1 = readV1(args.v1);
const about = Object.fromEntries(LOCALES.map((l) => [l, aboutPage(v1.about[l])]));
const settings = settingsFrom(v1.common, args["public-email"]);

if (args["dry-run"]) {
  console.log("About page:", Object.fromEntries(LOCALES.map((l) => [l, `/${l}/${about[l].slug}: ${about[l].title}`])));
  console.log("Settings:", settings);
  console.log("Redirects:", v1Redirects({ aboutSlug: about.en.slug, tourSlugs: v1.tourSlugs, destinationSlugs: v1.destinationSlugs, catalogTours: [], catalogDestinations: [] }));
  process.exit(0);
}

// ---- Signing in ---------------------------------------------------------------------------------------------

async function request(method, path, body, token) {
  const response = await fetch(`${api}${path}`, {
    method,
    headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await response.json().catch(() => ({}));
  return { status: response.status, ok: response.ok, json };
}

async function must(method, path, body, token) {
  const r = await request(method, path, body, token);
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${r.json.message ?? ""} ${JSON.stringify(r.json.errors ?? {})}`.trim());
  return r.json.data;
}

async function signIn() {
  const password = process.env.LW_IMPORT_PASSWORD;
  if (!args.email || !password) throw new Error("Give --email (or LW_IMPORT_EMAIL) and LW_IMPORT_PASSWORD.");
  const first = await must("POST", "/api/v1/identity/sign-in", { email: args.email, password });
  if (first.step === "done") return first.signedIn.tokens.accessToken; // two-factor off (a local copy)
  if (first.step !== "two-factor") throw new Error("This account must finish setting up two-factor in the admin first.");
  let code = process.env.LW_IMPORT_TOTP_SECRET ? await totp(process.env.LW_IMPORT_TOTP_SECRET) : null;
  if (!code) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    code = (await rl.question("Two-factor code: ")).trim();
    rl.close();
  }
  const done = await must("POST", "/api/v1/identity/sign-in/two-factor", { challenge: first.challenge, code });
  return (done.tokens ?? done).accessToken;
}

const token = await signIn();
const C = "/api/v1/content";

// ---- The About page -------------------------------------------------------------------------------------

const pages = await must("GET", `${C}/pages?site=travel&status=`, null, token);
let aboutRow = pages.find((p) => p.key === "about");
if (aboutRow) {
  console.log(`about    exists (${aboutRow.status}), left as it is`);
} else {
  let page = await must("POST", `${C}/pages`, { site: "travel", kind: "standard", title: about.en.title, key: "about" }, token);
  for (const locale of LOCALES) {
    const a = about[locale];
    page = await must("PUT", `${C}/pages/${page.id}/translations/${locale}`, {
      version: page.version, status: locale === "en" ? "reviewed" : "draft", slug: a.slug,
      texts: { title: a.title, summary: a.summary, body: a.body },
    }, token);
  }
  page = await must("POST", `${C}/pages/${page.id}/publish`, {}, token);
  aboutRow = { id: page.id, slug: page.locales.en.slug };
  console.log(`about    created and published at /en/${aboutRow.slug} (German and French are drafts to read through)`);
}

// ---- Legal and help pages (legal.mjs: written for the new site) ----------------------------------------------

for (const [i, l] of LEGAL.entries()) {
  if (pages.some((p) => p.key === l.key)) { console.log(`${l.key.padEnd(8)} exists, left as it is`); continue; }
  let page = await must("POST", `${C}/pages`, { site: "travel", kind: l.kind, title: l.title, key: l.key }, token);
  page = await must("PUT", `${C}/pages/${page.id}`, {
    version: page.version, coverImageId: null, placement: "footer", sortOrder: 50 + i, links: [], faqs: (l.faqs ?? []).map(() => ({ id: null })),
  }, token);
  page = await must("PUT", `${C}/pages/${page.id}/translations/en`, {
    version: page.version, status: "reviewed", slug: l.slug,
    texts: { title: l.title, summary: l.summary ?? null, body: l.body ?? null },
    faqs: (l.faqs ?? []).map(([question, answer], n) => ({ id: page.faqs[n].id, question, answer })),
  }, token);
  if (l.publish) page = await must("POST", `${C}/pages/${page.id}/publish`, {}, token);
  console.log(`${l.key.padEnd(8)} created${l.publish ? ` and published at /en/${l.slug}` : " as a draft (to confirm with Dave)"}`);
}

// ---- v1 testimonials: added as reviews "to read", for Dave to check before any is published -----------------------

const existingReviews = (await must("GET", "/api/v1/bookings/reviews?pageSize=100", null, token)).items;
for (const r of v1.testimonials) {
  const displayName = shortName(r.name);
  if (existingReviews.some((x) => x.sourceNote?.startsWith("v1") && x.displayName === displayName)) { console.log(`review   ${displayName}: exists, left as it is`); continue; }
  await must("POST", "/api/v1/bookings/reviews", {
    tourId: null, rating: Math.min(5, Math.max(1, Number(r.rating) || 5)), title: null, text: r.comment, displayName, country: null, locale: "en",
    sourceNote: `v1 site testimonial (${r.location}): check it's a real review`,
  }, token);
  console.log(`review   ${displayName}: added as "to read"`);
}

// ---- Settings: only what is still empty -------------------------------------------------------------------

const current = await must("GET", `${C}/settings/travel`, null, token);
const fill = (key, value) => current[key] ?? value ?? null;
const texts = Object.fromEntries(LOCALES.map((l) => [l, {
  tagline: current.translations?.[l]?.tagline ?? settings.taglines[l] ?? null,
  hoursNote: current.translations?.[l]?.hoursNote ?? null,
}]));
const next = {
  businessName: fill("businessName", settings.businessName), phone: fill("phone", settings.phone), whatsApp: fill("whatsApp", settings.whatsApp),
  email: fill("email", settings.email), town: fill("town", settings.town), region: fill("region", settings.region), country: fill("country", settings.country),
};
const unchanged = Object.entries(next).every(([k, v]) => v === (current[k] ?? null))
  && LOCALES.every((l) => texts[l].tagline === (current.translations?.[l]?.tagline ?? null));
if (unchanged) {
  console.log("settings already filled in, left as they are");
} else {
  await must("PUT", `${C}/settings/travel`, {
    version: current.version, ...next, legalName: current.legalName, street: current.street, postalCode: current.postalCode,
    latitude: current.latitude, longitude: current.longitude, openingHours: current.openingHours, social: current.social, texts,
  }, token);
  console.log("settings filled in where empty");
}

// ---- Redirects ------------------------------------------------------------------------------------------

/** English addresses of the published records: a draft's address isn't on the site yet, so its v1 redirect leads to the list. */
async function englishSlugs(type) {
  const rows = (await must("GET", `/api/v1/catalog/${type}`, null, token)).filter((r) => r.status === "published");
  const details = await Promise.all(rows.map((r) => must("GET", `/api/v1/catalog/${type}/${r.id}`, null, token)));
  return details.map((d) => d.locales?.en?.slug).filter(Boolean);
}
const [catalogTours, catalogDestinations] = await Promise.all([englishSlugs("tours"), englishSlugs("destinations")]);
const plan = v1Redirects({ aboutSlug: aboutRow.slug, tourSlugs: v1.tourSlugs, destinationSlugs: v1.destinationSlugs, catalogTours, catalogDestinations });
const existing = (await must("GET", `${C}/redirects?site=travel&pageSize=100`, null, token)).items;
const counts = { created: 0, repointed: 0, kept: 0 };
for (const r of plan) {
  const found = existing.find((e) => e.from === r.from);
  if (!found) {
    await must("POST", `${C}/redirects`, { site: "travel", from: r.from, to: r.to, statusCode: 301, note: "v1 address", source: "v1" }, token);
    counts.created++;
  } else if (found.to !== r.to && found.source === "v1") {
    await must("PUT", `${C}/redirects/${found.id}`, { to: r.to, statusCode: found.statusCode, note: found.note, version: found.version }, token);
    counts.repointed++;
  } else counts.kept++;
}
console.log(`redirects ${counts.created} created, ${counts.repointed} re-pointed, ${counts.kept} kept`);
