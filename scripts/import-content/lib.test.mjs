import { test } from "node:test";
import assert from "node:assert/strict";
import { aboutPage, settingsFrom, slugFrom, v1Redirects } from "./lib.mjs";

test("slugs fold accents the way the API does", () => {
  assert.equal(slugFrom("About Us"), "about-us");
  assert.equal(slugFrom("Über Uns"), "ueber-uns");
  assert.equal(slugFrom("À Propos"), "a-propos");
});

test("v1's About page becomes one Markdown page", () => {
  const page = aboutPage({
    title: "About Us", description1: "Founded to share.", description2: "Based in Lalibela.",
    company: { title: "Our Company", description: "We arrange everything.", services: [{ title: "Cultural Tours", description: "Deep dives." }] },
    me: { heading: "Meet Your Lead Guide", name: "Dawit (Dave) Asmro", description: "Hello! I am Dave." },
  });
  assert.equal(page.slug, "about-us");
  assert.equal(page.summary, "Founded to share.");
  assert.ok(!page.body.includes("Founded to share."), "the summary isn't repeated in the body");
  assert.match(page.body, /## Our Company\n\nWe arrange everything\./);
  assert.match(page.body, /- \*\*Cultural Tours\*\*: Deep dives\./);
  assert.match(page.body, /\*\*Dawit \(Dave\) Asmro\*\*: Hello! I am Dave\./);
});

test("settings take the WhatsApp number without spaces, and taglines that fit", () => {
  const s = settingsFrom({ en: { whatsapp: { phone: "+251 92 196 3678" }, footer: { about: "Local guides." } }, de: { footer: { about: "x".repeat(200) } } }, "info@example.com");
  assert.equal(s.whatsApp, "+251921963678");
  assert.deepEqual(s.taglines, { en: "Local guides." });
});

test("v1 addresses go to the same catalog address when it exists, else to the list", () => {
  const plan = v1Redirects({ aboutSlug: "about-us", tourSlugs: ["simien-trek", "omo"], destinationSlugs: ["lalibela"], catalogTours: ["simien-trek"], catalogDestinations: [] });
  assert.deepEqual(plan.find((r) => r.from === "/tours/simien-trek"), { from: "/tours/simien-trek", to: "/en/tours/simien-trek" });
  assert.deepEqual(plan.find((r) => r.from === "/tours/omo"), { from: "/tours/omo", to: "/en/tours" });
  assert.deepEqual(plan.find((r) => r.from === "/destinations/lalibela"), { from: "/destinations/lalibela", to: "/en/destinations" });
  assert.deepEqual(plan.find((r) => r.from === "/about"), { from: "/about", to: "/en/about-us" });
});
