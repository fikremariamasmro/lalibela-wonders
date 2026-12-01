#!/usr/bin/env node
// Imports the resource library and v1's images into Media through the API (docs/standards/media-pipeline.md).
// Reads the source folders and never writes into them. Usage: see README.md.
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { MAX_UPLOAD_BYTES, isDone, loadManifest, plan, saveManifest, scopeFor, sha256, totp } from "./lib.mjs";

const { values: args } = parseArgs({
  options: {
    api: { type: "string", default: "http://localhost:7202" },
    resource: { type: "string" },
    v1: { type: "string" },
    email: { type: "string", default: process.env.LW_IMPORT_EMAIL },
    manifest: { type: "string" },
    only: { type: "string" },
    "dry-run": { type: "boolean", default: false },
    "retry-refused": { type: "boolean", default: false },
    help: { type: "boolean", default: false },
  },
});

if (args.help || (!args.resource && !args.v1)) {
  console.log(`Usage: pnpm --filter @lalibela/import-resources import -- --resource <resource dir> [--v1 <v1 public dir>]
  --api <url>          the API (default http://localhost:7202)
  --email <address>    staff with media.asset.manage (or LW_IMPORT_EMAIL); password from LW_IMPORT_PASSWORD
                       two-factor code asked for, or made from LW_IMPORT_TOTP_SECRET
  --manifest <file>    default: manifests/<api host>.json
  --only <prefix>      only keys starting with this, e.g. library:images/axum
  --dry-run            list what would be imported, and sign in to nothing
  --retry-refused      try files the API refused before`);
  process.exit(args.help ? 0 : 1);
}

const api = args.api.replace(/\/+$/, "");
const here = dirname(new URL(import.meta.url).pathname);
const manifestPath = resolve(args.manifest ?? `${here}/manifests/${new URL(api).host.replace(/[^a-z0-9.-]/gi, "_")}.json`);
const { items: all, unknown } = plan({ resource: args.resource && resolve(args.resource), v1Public: args.v1 && resolve(args.v1) });
const items = args.only ? all.filter((i) => i.key.startsWith(args.only)) : all;
for (const key of unknown) console.warn(`skipped, folder not mapped in lib.mjs: ${key}`);

mkdirSync(dirname(manifestPath), { recursive: true });
const manifest = loadManifest(manifestPath, api);

if (args["dry-run"]) {
  let pending = 0;
  for (const item of items) {
    const done = isDone(manifest.entries[item.key], sha256(readFileSync(item.file)), { retryRefused: args["retry-refused"] });
    if (!done) pending++;
    console.log(`${done ? "done   " : "import "} ${item.key}  [${item.tags.join(", ")}]${item.heic ? "  (HEIC → JPEG)" : ""}`);
  }
  console.log(`\n${items.length} images, ${pending} to import. Manifest: ${manifestPath}`);
  process.exit(0);
}

// ---- Signing in, and staying signed in for a long run -----------------------------------------------

async function call(path, body, token) {
  const response = await fetch(`${api}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${path}: ${response.status} ${json.message ?? ""}`.trim());
  return json.data;
}

async function signIn() {
  const email = args.email;
  const password = process.env.LW_IMPORT_PASSWORD;
  if (!email || !password) throw new Error("Give --email (or LW_IMPORT_EMAIL) and LW_IMPORT_PASSWORD.");
  const first = await call("/api/v1/identity/sign-in", { email, password });
  if (first.step !== "two-factor") throw new Error("This account must finish setting up two-factor in the admin first.");
  let code = process.env.LW_IMPORT_TOTP_SECRET ? await totp(process.env.LW_IMPORT_TOTP_SECRET) : null;
  if (!code) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    code = (await rl.question("Two-factor code: ")).trim();
    rl.close();
  }
  return tokensOf(await call("/api/v1/identity/sign-in/two-factor", { challenge: first.challenge, code }));
}

/** Sign-in answers `{ tokens, … }`; refresh answers the tokens themselves. */
function tokensOf(data) {
  const t = data?.tokens ?? data;
  if (!t?.accessToken || !t?.refreshToken) throw new Error("The API's answer had no tokens.");
  return t;
}

let tokens = await signIn();
async function accessToken() {
  if (Date.parse(tokens.accessTokenExpiresAtUtc) - Date.now() < 2 * 60_000) tokens = tokensOf(await call("/api/v1/identity/refresh", { refreshToken: tokens.refreshToken }));
  return tokens.accessToken;
}

// ---- Converting and uploading -----------------------------------------------------------------------

const sharp = (await import("sharp")).default;
const decodeHeic = (await import("heic-decode")).default;

/** HEIC (which the server can't decode) to a high-quality JPEG without metadata, kept under the upload limit. */
async function toJpeg(bytes) {
  const { width, height, data } = await decodeHeic({ buffer: bytes });
  for (const quality of [92, 86, 80, 72]) {
    const jpeg = await sharp(Buffer.from(data), { raw: { width, height, channels: 4 } }).removeAlpha().jpeg({ quality, mozjpeg: true }).toBuffer();
    if (jpeg.length <= MAX_UPLOAD_BYTES - 64 * 1024) return jpeg;
  }
  throw new Error("Still over 20 MB as a JPEG.");
}

/** The API's limit is 60 megapixels and 20 MB; a larger photo (a phone panorama) is scaled to 50 MP here, upright, as a JPEG. */
const MAX_PIXELS = 60_000_000;
const TARGET_PIXELS = 50_000_000;
async function fitLimits(bytes) {
  const { width = 0, height = 0, orientation } = await sharp(bytes).metadata();
  if (width * height <= MAX_PIXELS && bytes.length <= MAX_UPLOAD_BYTES) return null;
  const scale = Math.min(1, Math.sqrt(TARGET_PIXELS / (width * height)));
  const [w, h] = orientation >= 5 ? [height, width] : [width, height];
  for (const quality of [92, 86, 80]) {
    const jpeg = await sharp(bytes, { limitInputPixels: false }).rotate().resize(Math.floor(w * scale), Math.floor(h * scale)).jpeg({ quality, mozjpeg: true }).toBuffer();
    if (jpeg.length <= MAX_UPLOAD_BYTES - 64 * 1024) return jpeg;
  }
  throw new Error("Still over 20 MB after scaling.");
}

async function upload(bytes, name, type, tags) {
  const form = new FormData();
  form.append("file", new Blob([bytes], { type }), name);
  form.append("tags", tags.join(","));
  form.append("scope", scopeFor(tags));
  const response = await fetch(`${api}/api/v1/media/assets`, { method: "POST", headers: { Authorization: `Bearer ${await accessToken()}` }, body: form });
  const json = await response.json().catch(() => ({}));
  return { status: response.status, json };
}

const TYPES = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".avif": "image/avif" };
const counts = { created: 0, duplicate: 0, refused: 0, skipped: 0, failed: 0 };
const started = Date.now();

for (const [n, item] of items.entries()) {
  const original = readFileSync(item.file);
  const hash = sha256(original);
  if (isDone(manifest.entries[item.key], hash, { retryRefused: args["retry-refused"] })) { counts.skipped++; continue; }
  const label = `[${n + 1}/${items.length}] ${item.key}`;
  try {
    let bytes = original;
    let name = basename(item.file);
    let type = TYPES[name.slice(name.lastIndexOf(".")).toLowerCase()] ?? "application/octet-stream";
    if (item.heic) {
      bytes = await toJpeg(original);
      name = name.replace(/\.hei[cf]$/i, ".jpg");
      type = "image/jpeg";
    } else if (item.fitted = await fitLimits(original)) {
      bytes = item.fitted;
      name = name.replace(/\.[a-z0-9]+$/i, ".jpg");
      type = "image/jpeg";
      console.log(`${label}: scaled down to fit the upload limits`);
    }
    const { status, json } = await upload(bytes, name, type, item.tags);
    const at = new Date().toISOString();
    if (status === 201 || status === 200) {
      const state = json.data?.duplicate ? "duplicate" : "created";
      counts[state]++;
      manifest.entries[item.key] = { sha256: hash, status: state, assetId: json.data.id, tags: item.tags, converted: item.heic, at };
      console.log(`${label} → ${state} ${json.data.id}`);
    } else if (status === 400 || status === 413 || status === 415) {
      counts.refused++;
      manifest.entries[item.key] = { sha256: hash, status: "refused", assetId: null, message: json.message ?? `HTTP ${status}`, tags: item.tags, converted: item.heic, at };
      console.warn(`${label} → refused: ${json.message ?? status}`);
    } else {
      throw new Error(`HTTP ${status} ${json.message ?? ""}`.trim());
    }
    saveManifest(manifestPath, manifest);
  } catch (error) {
    // Not recorded: a re-run tries it again.
    counts.failed++;
    console.error(`${label} → failed: ${error.message}${error.cause ? ` (${error.cause.code ?? error.cause.message})` : ""}`);
  }
}

const minutes = ((Date.now() - started) / 60_000).toFixed(1);
console.log(`\nDone in ${minutes} min: ${counts.created} new, ${counts.duplicate} already in the library, ${counts.refused} refused, ${counts.skipped} skipped (done before), ${counts.failed} failed.`);
console.log(`Manifest: ${manifestPath}`);
if (counts.created > 0) console.log("The worker is making each new image's sizes; the Media library shows their progress.");
if (existsSync(manifestPath) && counts.failed > 0) process.exitCode = 1;
