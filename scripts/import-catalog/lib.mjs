// What v1's tours and destinations become in the Catalog (docs/modules/catalog/workflows.md#seeding-from-v1). Pure: tested in lib.test.mjs.
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const LOCALES = ["en", "de", "fr"];

/** Facts v1 didn't hold: each place's region and a map point (its town or landmark). */
export const PLACES = {
  "lalibela": { region: "Amhara", lat: 12.0317, lng: 39.0476 },
  "gonder": { region: "Amhara", lat: 12.6075, lng: 37.4692 },
  "axum": { region: "Tigray", lat: 14.121, lng: 38.7247 },
  "simien-mountains": { region: "Amhara", lat: 13.2333, lng: 38.0667 },
  "omo-valley": { region: "South Ethiopia", lat: 5.7869, lng: 36.5649 },
  "afar-region": { region: "Afar", lat: 14.2417, lng: 40.3 },
};

/** v1 tours name their place by another spelling, or a place v1 had no page for (left without one). */
const PLACE_ALIASES = { gondar: "gonder", aksum: "axum", "danakil-depression": "afar-region" };
export const placeOf = (v1Destination) => PLACE_ALIASES[v1Destination] ?? (PLACES[v1Destination] ? v1Destination : null);

/**
 * English alt text for v1's cover photos, by v1 path, written from looking at each photo (2026-12-01, to be read
 * through by Dave). Only set where an image has no English alt text yet.
 */
export const ALT_TEXT = {
  "/resource/Tours/Lalibela.jpg": "Pilgrims with umbrellas crowd around Bete Giyorgis, the cross-shaped rock-hewn church of Lalibela, during a festival",
  "/resource/Lalibela/lalibela.webp": "Pilgrims in white gathered around a rock-hewn church in Lalibela",
  "/resource/Tours/SimienMountains.jpg": "Sunrise over the escarpments and green valleys of the Simien Mountains",
  "/resource/Tours/simienmountain.jpg": "An Ethiopian wolf standing on lichen-covered rocks in the Simien highlands",
  "/resource/SimienMountain/simienmountain.jpg": "An Ethiopian wolf standing on lichen-covered rocks in the Simien highlands",
  "/resource/Tours/Axum.jpeg": "Carved granite obelisks of the northern stelae field in Axum under a clear sky",
  "/resource/Aksum/aksum.webp": "The stelae field of Axum, with tall granite obelisks on open grassland",
  "/resource/Gonder/gonder.jpg": "A stone castle in the Fasil Ghebbi royal enclosure of Gondar",
  "/resource/Tours/ErtaAle.jpg": "Green and yellow mineral pools at Dallol in the Danakil Depression",
  "/resource/Omo/ErtaAle.jpg": "Green and yellow mineral pools at Dallol in the Danakil Depression",
  "/resource/Tours/ArbaMinch.jpeg": "A lodge veranda overlooking forested hills near Arba Minch",
  "/resource/Tours/OmoValley.jpg": "Two people with painted faces and hide wraps sitting on a fallen tree under a wide sky in the Omo Valley",
  "/resource/Tours/omo-tribes.jpg": "Women dancing at a village gathering in the Lower Omo Valley",
  "/resource/Tours/5-day-omo-valley.jpg": "Women and children in beaded collars outside a thatched hut in an Omo Valley village",
  "/resource/Omo/omotribes.jpg": "Women and children in beaded collars outside a thatched hut in an Omo Valley village",
};

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

/** "October to March" → [10, 11, 12, 1, 2, 3]; anything else → []. */
export function bestMonths(text) {
  const m = /^\s*([a-z]+)\s+to\s+([a-z]+)\s*$/i.exec(text ?? "");
  if (!m) return [];
  const from = MONTHS.indexOf(m[1].toLowerCase()) + 1;
  const to = MONTHS.indexOf(m[2].toLowerCase()) + 1;
  if (!from || !to) return [];
  const months = [];
  for (let n = from; ; n = (n % 12) + 1) { months.push(n); if (n === to) break; }
  return months;
}

/** "7 Days" → 7. */
export const daysOf = (duration) => Number(/(\d+)/.exec(duration ?? "")?.[1] ?? 0);

/** Themes and difficulty from what the tour is (v1 had neither); Dave adjusts them in the admin. */
export function character(slug) {
  if (/simien/.test(slug) && /trek/.test(slug)) return { themes: ["trekking", "nature", "wildlife"], difficulty: "challenging" };
  if (/danakil/.test(slug)) return { themes: ["adventure", "nature"], difficulty: "challenging" };
  if (/omo/.test(slug)) return { themes: ["people", "culture"], difficulty: "moderate" };
  if (/arba-minch/.test(slug)) return { themes: ["nature", "people"], difficulty: "moderate" };
  if (/addis/.test(slug)) return { themes: ["culture", "history"], difficulty: "easy" };
  if (/lalibela/.test(slug)) return { themes: ["history", "faith", "culture"], difficulty: "easy" };
  return { themes: ["history", "culture", "faith"], difficulty: "moderate" };
}

/** A tour is complete (and published) when every day of its duration is described and it has a cover and a place. */
export const complete = (tour, coverId, placeId) => tour.itinerary.length === daysOf(tour.duration) && Boolean(coverId) && Boolean(placeId);

/** Cuts a v1 description to the catalog's summary limit at a word boundary. */
export const summary = (text, max = 300) => (text.length <= max ? text : `${text.slice(0, max - 1).replace(/\s+\S*$/, "")}…`);

export function readV1(dir) {
  const read = (locale, file) => JSON.parse(readFileSync(join(dir, locale, file), "utf8"));
  return {
    tours: Object.fromEntries(LOCALES.map((l) => [l, read(l, "tours.json")])),
    destinations: Object.fromEntries(LOCALES.map((l) => [l, read(l, "destinations.json")])),
  };
}
