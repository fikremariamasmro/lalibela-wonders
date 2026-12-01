// What to import and how to tag it, and the manifest of what was done (docs/standards/media-pipeline.md).
// No network or image work here, so it can be tested on its own.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, renameSync, statSync, writeFileSync, existsSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";

export const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".heic", ".heif"]);
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

/** The resource library's folders, by path under it. A folder not listed here is reported, not guessed. */
export const LIBRARY_FOLDERS = {
  "images/Christmas-Celebration": ["genna", "festival"],
  "images/Epiphany": ["timket", "festival"],
  "images/axum": ["axum", "destination"],
  "images/Gonder": ["gonder", "destination"],
  "images/Lake-Tana": ["lake-tana", "destination"],
  "images/Omo-Tribes": ["omo-valley", "destination"],
  "images/Simien-Mountain": ["simien-mountains", "destination"],
  products: ["product"],
};

/** v1's public/resource folders. */
export const V1_FOLDERS = {
  Aksum: ["axum", "destination"],
  Gonder: ["gonder", "destination"],
  LakeTana: ["lake-tana", "destination"],
  Lalibela: ["lalibela", "destination"],
  Omo: ["omo-valley", "destination"],
  SimienMountain: ["simien-mountains", "destination"],
  Tours: ["tour"],
  StartYourEthiopianAdventure: ["site"],
  WhyTravelWith: ["site"],
  about: ["site"],
};

/** v1 file names say which place they show better than their folder does (Omo/ErtaAle.jpg is in Afar). */
const PLACE_IN_NAME = [
  [/lalibela/i, "lalibela"], [/a[xk]s?um/i, "axum"], [/gond[ae]r/i, "gonder"], [/simien/i, "simien-mountains"],
  [/erta|afar|danakil/i, "afar-region"], [/omo/i, "omo-valley"], [/arba/i, "arba-minch"], [/addis/i, "addis-ababa"], [/tana/i, "lake-tana"],
];

const PLACES = new Set(PLACE_IN_NAME.map(([, p]) => p));

export function v1Tags(folder, fileName) {
  const base = V1_FOLDERS[folder];
  if (!base) return null;
  const named = PLACE_IN_NAME.filter(([pattern]) => pattern.test(fileName)).map(([, place]) => place).slice(0, 1);
  // A place in the file name replaces the folder's place; the kind (destination, tour, site) stays.
  const tags = named.length > 0 ? [...base.filter((t) => !PLACES.has(t)), ...named] : base;
  return [...new Set([...tags, "v1", "import"])];
}

const posix = (path) => path.split(sep).join("/");

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])).sort();
}

/**
 * Every image to import: its manifest key, file, tags and whether it is HEIC. Keys are
 * `library:<path under resource/>` and `v1:<public URL path>`, which is how v1's JSON names its images.
 */
export function plan({ resource, v1Public }) {
  const items = [];
  const unknown = [];
  if (resource) {
    for (const file of walk(resource)) {
      const ext = extname(file).toLowerCase();
      if (!IMAGE_EXTENSIONS.has(ext)) continue;
      const path = posix(relative(resource, file));
      const folder = Object.keys(LIBRARY_FOLDERS).find((f) => path.startsWith(`${f}/`));
      if (!folder) { unknown.push(`library:${path}`); continue; }
      items.push({ key: `library:${path}`, file, tags: [...LIBRARY_FOLDERS[folder], "import"], heic: ext === ".heic" || ext === ".heif" });
    }
  }
  if (v1Public) {
    const root = join(v1Public, "resource");
    for (const file of existsSync(root) ? walk(root) : []) {
      const ext = extname(file).toLowerCase();
      if (!IMAGE_EXTENSIONS.has(ext)) continue;
      const path = posix(relative(root, file));
      const [folder, ...rest] = path.split("/");
      const tags = v1Tags(folder, rest.join("/"));
      if (!tags) { unknown.push(`v1:/resource/${path}`); continue; }
      items.push({ key: `v1:/resource/${path}`, file, tags, heic: ext === ".heic" || ext === ".heif" });
    }
  }
  return { items, unknown };
}

export const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

export function loadManifest(path, api) {
  if (!existsSync(path)) return { version: 1, api, entries: {} };
  const manifest = JSON.parse(readFileSync(path, "utf8"));
  if (manifest.api !== api) throw new Error(`${path} is for ${manifest.api}, not ${api}. Asset ids differ per environment: use --manifest for another file.`);
  return manifest;
}

/** Written after every file (through a temporary file), so an interrupted run keeps what it did. */
export function saveManifest(path, manifest) {
  manifest.updatedAt = new Date().toISOString();
  const sorted = { ...manifest, entries: Object.fromEntries(Object.entries(manifest.entries).sort(([a], [b]) => a.localeCompare(b))) };
  writeFileSync(`${path}.tmp`, `${JSON.stringify(sorted, null, 2)}\n`);
  renameSync(`${path}.tmp`, path);
}

/** Done already: imported (or found as a duplicate) from these same bytes. A refused file is tried again only with `retryRefused`. */
export function isDone(entry, hash, { retryRefused = false } = {}) {
  if (!entry || entry.sha256 !== hash) return false;
  if (entry.status === "refused") return !retryRefused;
  return entry.status === "created" || entry.status === "duplicate";
}

export const fileSize = (file) => statSync(file).size;

/** RFC 6238 one-time code (30 s, 6 digits, SHA-1) from a base32 secret, for unattended runs. */
export async function totp(secret, now = Date.now()) {
  const { createHmac } = await import("node:crypto");
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of secret.replace(/[\s=]/g, "").toUpperCase()) {
    const v = alphabet.indexOf(c);
    if (v < 0) throw new Error("The two-factor secret isn't base32.");
    bits += v.toString(2).padStart(5, "0");
  }
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30000)));
  const mac = createHmac("sha1", key).update(counter).digest();
  const offset = mac[mac.length - 1] & 0xf;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/** Which business an image belongs to: product photos are the Shop's, everything else Tours & Travel's. */
export const scopeFor = (tags) => (tags.includes("product") || tags.includes("products") ? "shop" : "travel");
