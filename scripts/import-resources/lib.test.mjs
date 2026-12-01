import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDone, loadManifest, plan, saveManifest, scopeFor, totp, v1Tags } from "./lib.mjs";

test("v1 file names name the place better than their folder", () => {
  assert.deepEqual(v1Tags("Omo", "ErtaAle.jpg"), ["destination", "afar-region", "v1", "import"]);
  assert.deepEqual(v1Tags("Tours", "ArbaMinch.jpeg"), ["tour", "arba-minch", "v1", "import"]);
  assert.deepEqual(v1Tags("Aksum", "aksum.webp"), ["destination", "axum", "v1", "import"]);
  assert.deepEqual(v1Tags("WhyTravelWith", "image2.jpg"), ["site", "v1", "import"]);
  assert.equal(v1Tags("Elsewhere", "x.jpg"), null);
});

test("the plan tags by folder, marks HEIC, skips other files and reports unknown folders", () => {
  const root = mkdtempSync(join(tmpdir(), "lw-import-"));
  const resource = join(root, "resource");
  for (const dir of ["images/Epiphany", "images/Mystery", "products"]) mkdirSync(join(resource, dir), { recursive: true });
  writeFileSync(join(resource, "images/Epiphany/IMG_1.HEIC"), "x");
  writeFileSync(join(resource, "images/Mystery/a.jpg"), "x");
  writeFileSync(join(resource, "products/p.jpg"), "x");
  writeFileSync(join(resource, "products/notes.md"), "x");
  mkdirSync(join(root, "public/resource/Tours"), { recursive: true });
  writeFileSync(join(root, "public/resource/Tours/Lalibela.jpg"), "x");

  const { items, unknown } = plan({ resource, v1Public: join(root, "public") });
  assert.deepEqual(items.map((i) => [i.key, i.tags, i.heic]), [
    ["library:images/Epiphany/IMG_1.HEIC", ["timket", "festival", "import"], true],
    ["library:products/p.jpg", ["product", "import"], false],
    ["v1:/resource/Tours/Lalibela.jpg", ["tour", "lalibela", "v1", "import"], false],
  ]);
  assert.deepEqual(unknown, ["library:images/Mystery/a.jpg"]);
});

test("the manifest belongs to one API and says what is done", () => {
  const path = join(mkdtempSync(join(tmpdir(), "lw-manifest-")), "m.json");
  const m = loadManifest(path, "http://localhost:7202");
  m.entries["library:a.jpg"] = { sha256: "abc", status: "created", assetId: "1" };
  saveManifest(path, m);
  assert.equal(loadManifest(path, "http://localhost:7202").entries["library:a.jpg"].assetId, "1");
  assert.throws(() => loadManifest(path, "https://api.lalibelawonderstours.com"), /Asset ids differ/);
  assert.equal(isDone({ sha256: "abc", status: "created" }, "abc"), true);
  assert.equal(isDone({ sha256: "abc", status: "created" }, "changed"), false);
  assert.equal(isDone({ sha256: "abc", status: "refused" }, "abc"), true);
  assert.equal(isDone({ sha256: "abc", status: "refused" }, "abc", { retryRefused: true }), false);
});

test("one-time codes match RFC 6238", async () => {
  // RFC 6238 appendix B, SHA-1 seed "12345678901234567890" (base32 below), 59 s → 94287082 (last 6 digits).
  assert.equal(await totp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 59_000), "287082");
});

test("product photos go to the Shop, the rest to Tours & Travel", () => {
  assert.equal(scopeFor(["product", "v1", "import"]), "shop");
  assert.equal(scopeFor(["destination", "lalibela", "import"]), "travel");
  assert.equal(scopeFor(["festival", "timket", "import"]), "travel");
});
