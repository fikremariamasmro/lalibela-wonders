import { describe, expect, it } from "vitest";
import vectors from "../vectors.json" with { type: "json" };
import * as cal from "./index";

describe("vectors.json (shared with the API's tests)", () => {
  it.each(vectors.dates)("$ethiopian ↔ $gregorian", ({ ethiopian, gregorian }) => {
    expect(cal.toIsoDate(cal.ethiopianToGregorian(cal.parseIsoDate(ethiopian)))).toBe(gregorian);
    expect(cal.toIsoDate(cal.gregorianToEthiopian(cal.parseIsoDate(gregorian)))).toBe(ethiopian);
  });

  it.each(Object.entries(vectors.easter))("Fasika %s is %s", (year, date) => {
    expect(cal.toIsoDate(cal.orthodoxEaster(Number(year)))).toBe(date);
  });
});

describe("calendar", () => {
  it("round-trips every day from 1900 to 2100", () => {
    for (let jdn = cal.gregorianToJdn({ year: 1900, month: 1, day: 1 }); jdn < cal.gregorianToJdn({ year: 2100, month: 1, day: 1 }); jdn++) {
      const g = cal.jdnToGregorian(jdn);
      expect(cal.ethiopianToGregorian(cal.gregorianToEthiopian(g))).toEqual(g);
    }
  });

  it("knows Pagume's length", () => {
    expect(cal.daysInEthiopianMonth(2015, 13)).toBe(6);
    expect(cal.daysInEthiopianMonth(2016, 13)).toBe(5);
    expect(cal.isValidEthiopian({ year: 2016, month: 13, day: 6 })).toBe(false);
    expect(() => cal.ethiopianToGregorian({ year: 2016, month: 14, day: 1 })).toThrow(RangeError);
  });

  it("formats in both scripts", () => {
    expect(cal.formatEthiopian({ year: 2016, month: 5, day: 11 })).toBe("Tir 11, 2016");
    expect(cal.formatEthiopian({ year: 2016, month: 1, day: 17 }, "am")).toBe("መስከረም 17 2016");
  });
});
