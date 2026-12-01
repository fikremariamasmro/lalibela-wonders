import { test } from "node:test";
import assert from "node:assert/strict";
import { ALT_TEXT, bestMonths, character, complete, daysOf, placeOf, summary } from "./lib.mjs";

test("best months wrap around the new year", () => {
  assert.deepEqual(bestMonths("October to March"), [10, 11, 12, 1, 2, 3]);
  assert.deepEqual(bestMonths("June to September"), [6, 7, 8, 9]);
  assert.deepEqual(bestMonths("All year"), []);
});

test("v1 spellings of places map to the destinations", () => {
  assert.equal(placeOf("gondar"), "gonder");
  assert.equal(placeOf("danakil-depression"), "afar-region");
  assert.equal(placeOf("lalibela"), "lalibela");
  assert.equal(placeOf("arba-minch"), null);
});

test("only a fully described tour with a cover and a place is complete", () => {
  const tour = { duration: "3 Days", itinerary: [{}, {}, {}] };
  assert.equal(daysOf("14 Days"), 14);
  assert.equal(complete(tour, "c", "p"), true);
  assert.equal(complete({ ...tour, itinerary: [{}] }, "c", "p"), false);
  assert.equal(complete(tour, null, "p"), false);
});

test("treks are challenging; summaries fit", () => {
  assert.equal(character("3-day-simien-mountains-trek").difficulty, "challenging");
  assert.ok(summary("word ".repeat(100)).length <= 300);
  assert.ok(Object.values(ALT_TEXT).every((a) => a.length <= 250));
});
