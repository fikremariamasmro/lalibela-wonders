#!/usr/bin/env node
// Seeds the Catalog from v1's tours and destinations through the API (docs/modules/catalog/workflows.md#seeding-from-v1).
// Images come from the import-resources manifest of the same API. Reads v1 and never writes into it. Re-runnable: a
// destination or tour whose English address already exists is left alone.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { totp } from "../import-resources/lib.mjs";
import { ALT_TEXT, LOCALES, PLACES, bestMonths, character, complete, daysOf, placeOf, readV1, summary } from "./lib.mjs";
import { FESTIVALS } from "./festivals.mjs";

const { values: args } = parseArgs({
  options: {
    api: { type: "string", default: "http://localhost:7202" },
    v1: { type: "string" },
    manifest: { type: "string" },
    email: { type: "string", default: process.env.LW_IMPORT_EMAIL },
    help: { type: "boolean", default: false },
  },
});
if (args.help || !args.v1) {
  console.log(`Usage: pnpm --filter @lalibela/import-catalog run import --v1 <website/src/content>
  --api <url>          the API (default http://localhost:7202)
  --manifest <file>    the import-resources manifest of that API (default: ../import-resources/manifests/<api host>.json)
  --email <address>    an Admin (or LW_IMPORT_EMAIL); password from LW_IMPORT_PASSWORD; two-factor code asked for,
                       or made from LW_IMPORT_TOTP_SECRET`);
  process.exit(args.help ? 0 : 1);
}

const api = args.api.replace(/\/+$/, "");
const here = dirname(new URL(import.meta.url).pathname);
const manifestPath = resolve(args.manifest ?? `${here}/../import-resources/manifests/${new URL(api).host.replace(/[^a-z0-9.-]/gi, "_")}.json`);
const manifest = JSON.parse(readFileSync(manifestPath, "utf8")).entries;
const assetOf = (path) => manifest[`v1:${path}`]?.assetId ?? null;
const v1 = readV1(args.v1);

async function request(method, path, body, token) {
  const response = await fetch(`${api}${path}`, {
    method,
    headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { ok: response.ok, status: response.status, json: await response.json().catch(() => ({})) };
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
  if (first.step === "done") return first.signedIn.tokens.accessToken;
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
const C = "/api/v1/catalog";

// ---- Alt text on the covers ----------------------------------------------------------------------------------

let altSet = 0;
for (const [path, alt] of Object.entries(ALT_TEXT)) {
  const id = assetOf(path);
  if (!id) continue;
  const asset = await must("GET", `/api/v1/media/assets/${id}`, null, token);
  if (asset.texts.some((t) => t.locale === "en" && t.alt)) continue;
  await must("PUT", `/api/v1/media/assets/${id}`, { version: asset.version, credit: asset.credit, tags: asset.tags,
    texts: [{ locale: "en", alt, caption: asset.texts.find((t) => t.locale === "en")?.caption ?? null }] }, token);
  altSet++;
}
console.log(`alt text written on ${altSet} cover(s)`);

// ---- What is already there, by English address -------------------------------------------------------------

async function existing(type) {
  const rows = await must("GET", `${C}/${type}`, null, token);
  const details = await Promise.all(rows.map((r) => must("GET", `${C}/${type}/${r.id}`, null, token)));
  return Object.fromEntries(details.filter((d) => d.locales?.en?.slug).map((d) => [d.locales.en.slug, d]));
}
const gallery = (images) => [...new Set(images.slice(1).map(assetOf).filter(Boolean))];

async function translate(type, id, version, locale, status, slug, texts, days = []) {
  return must("PUT", `${C}/${type}/${id}/translations/${locale}`, { version, status, slug, texts, days }, token);
}

// ---- Destinations ----------------------------------------------------------------------------------------------

const places = await existing("destinations");
for (const [i, d] of v1.destinations.en.entries()) {
  if (places[d.slug]) { console.log(`destination ${d.slug}: exists, left as it is`); continue; }
  const fact = PLACES[d.slug];
  let rec = await must("POST", `${C}/destinations`, { heading: d.name }, token);
  rec = await must("PUT", `${C}/destinations/${rec.id}`, {
    version: rec.version, region: fact.region, latitude: fact.lat, longitude: fact.lng, bestMonths: bestMonths(d.bestTime),
    coverImageId: assetOf(d.images[0]), galleryImageIds: gallery(d.images), featured: i < 3, sortOrder: i + 1, attractions: [],
  }, token);
  for (const locale of LOCALES) {
    const x = v1.destinations[locale].find((y) => y.slug === d.slug) ?? d;
    rec = await translate("destinations", rec.id, rec.version, locale, locale === "en" ? "reviewed" : "draft", d.slug,
      { name: x.name, summary: summary(x.description), highlights: x.highlights });
  }
  const published = rec.publish?.ready ? await must("POST", `${C}/destinations/${rec.id}/publish`, {}, token) : null;
  places[d.slug] = published ?? rec;
  console.log(`destination ${d.slug}: created${published ? " and published" : ` as a draft (${rec.publish?.problems?.map((p) => p.message).join("; ")})`}`);
}

// ---- Tours -------------------------------------------------------------------------------------------------------

const tours = await existing("tours");
const counts = { published: 0, drafts: [] };
for (const [i, t] of v1.tours.en.entries()) {
  if (tours[t.slug]) { console.log(`tour ${t.slug}: exists, left as it is`); continue; }
  const days = daysOf(t.duration);
  const place = placeOf(t.destination);
  const placeId = place ? places[place]?.id : null;
  const cover = assetOf(t.images[0]);
  const { themes, difficulty } = character(t.slug);
  let rec = await must("POST", `${C}/tours`, { heading: t.title }, token);
  rec = await must("PUT", `${C}/tours/${rec.id}`, {
    version: rec.version, mode: "private", days, nights: Math.max(0, days - 1), themes, difficulty, minTravellers: 1, maxTravellers: 12,
    startDestinationId: placeId, endDestinationId: placeId, destinationIds: placeId ? [placeId] : [], festivalIds: [],
    coverImageId: cover, galleryImageIds: gallery(t.images), featured: i < 3, sortOrder: i + 1,
    itinerary: t.itinerary.map((d) => ({ id: null, dayNumber: d.day, overnightDestinationId: d.day < days ? placeId : null, meals: [], attractionIds: [], imageId: null })),
    faqs: [],
  }, token);
  const dayIds = Object.fromEntries(rec.structure.itinerary.map((d) => [d.dayNumber, d.id]));
  for (const locale of LOCALES) {
    const x = v1.tours[locale].find((y) => y.slug === t.slug) ?? t;
    rec = await translate("tours", rec.id, rec.version, locale, locale === "en" ? "reviewed" : "draft", t.slug,
      { title: x.title, summary: summary(x.description), highlights: x.highlights },
      x.itinerary.filter((d) => dayIds[d.day]).map((d) => ({ id: dayIds[d.day], texts: { title: d.title, description: d.description } })));
  }
  rec = await must("PUT", `${C}/tours/${rec.id}/prices`, { version: rec.version, priceOnRequest: true, tiers: [], singleSupplementCents: null, depositPercent: null }, token);
  if (complete(t, cover, placeId) && rec.publish?.ready) {
    await must("POST", `${C}/tours/${rec.id}/publish`, {}, token);
    counts.published++;
    console.log(`tour ${t.slug}: created and published`);
  } else {
    const why = [
      t.itinerary.length < days ? `${days - t.itinerary.length} of ${days} days to describe` : null,
      cover ? null : "a cover photo to choose",
      placeId ? null : "a destination to choose",
      ...(rec.publish?.problems ?? []).map((p) => p.message),
    ].filter(Boolean);
    counts.drafts.push(t.slug);
    console.log(`tour ${t.slug}: created as a draft (${[...new Set(why)].join("; ")})`);
  }
}
console.log(`\n${counts.published} tour(s) published; ${counts.drafts.length} draft(s) for Dave to finish.`);

// ---- Festivals (festivals.mjs: written for the new site, not from v1) -------------------------------------------

const folderPhotos = (folder) => Object.entries(manifest)
  .filter(([key, e]) => key.startsWith(`library:images/${folder}/`) && e.assetId).sort(([a], [b]) => a.localeCompare(b)).map(([, e]) => e.assetId);

async function setAlt(id, alt) {
  const asset = await must("GET", `/api/v1/media/assets/${id}`, null, token);
  if (asset.texts.some((t) => t.locale === "en" && t.alt)) return;
  await must("PUT", `/api/v1/media/assets/${id}`, { version: asset.version, credit: asset.credit, tags: asset.tags,
    texts: [{ locale: "en", alt, caption: asset.texts.find((t) => t.locale === "en")?.caption ?? null }] }, token);
}

const feasts = await existing("festivals");
for (const f of FESTIVALS) {
  if (feasts[f.code]) { console.log(`festival ${f.code}: exists, left as it is`); continue; }
  const photos = f.photos ? folderPhotos(f.photos) : [];
  if (photos[0] && f.alt) await setAlt(photos[0], f.alt);
  let rec = await must("POST", `${C}/festivals`, { heading: f.texts.en.name }, token);
  rec = await must("PUT", `${C}/festivals/${rec.id}`, {
    version: rec.version, code: f.code, rule: f.rule, ethiopianMonth: f.ethiopianMonth ?? null, ethiopianDay: f.ethiopianDay ?? null,
    easterOffsetDays: f.easterOffsetDays ?? null, startOffsetDays: f.startOffsetDays, lengthDays: f.lengthDays,
    destinationIds: f.places.map((p) => places[p]?.id).filter(Boolean), coverImageId: photos[0] ?? null, galleryImageIds: photos.slice(1, 13), sortOrder: f.sortOrder,
  }, token);
  for (const locale of LOCALES) {
    rec = await translate("festivals", rec.id, rec.version, locale, locale === "en" ? "reviewed" : "draft", f.code, f.texts[locale]);
  }
  const published = rec.publish?.ready ? await must("POST", `${C}/festivals/${rec.id}/publish`, {}, token) : null;
  console.log(`festival ${f.code}: created${published ? " and published" : ` as a draft (${rec.publish?.problems?.map((p) => p.message).join("; ")})`}`);
}
