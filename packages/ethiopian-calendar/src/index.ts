/**
 * Ethiopian (Amete Mihret) dates for display, and Orthodox Easter (ADR 0015).
 * The same arithmetic as the API's LalibelaWonders.Shared.Calendar; both are tested against vectors.json.
 * Dates are plain { year, month, day } values: no time zones are involved.
 */

export type CalendarDate = { year: number; month: number; day: number };

/** Julian Day Number of Meskerem 1, year 1. */
const EPOCH = 1724221;

const div = (a: number, b: number) => Math.floor(a / b);

export function isEthiopianLeapYear(year: number): boolean {
  return year % 4 === 3;
}

export function daysInEthiopianMonth(year: number, month: number): number {
  if (month >= 1 && month <= 12) return 30;
  if (month === 13) return isEthiopianLeapYear(year) ? 6 : 5;
  throw new RangeError("Ethiopian months are 1 to 13.");
}

export function isValidEthiopian({ year, month, day }: CalendarDate): boolean {
  return (
    Number.isInteger(year) && Number.isInteger(month) && Number.isInteger(day) &&
    year >= 1 && year <= 9999 && month >= 1 && month <= 13 && day >= 1 && day <= daysInEthiopianMonth(year, month)
  );
}

/** Gregorian date → Julian Day Number (Fliegel–Van Flandern). */
export function gregorianToJdn({ year, month, day }: CalendarDate): number {
  const a = div(14 - month, 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return day + div(153 * m + 2, 5) + 365 * y + div(y, 4) - div(y, 100) + div(y, 400) - 32045;
}

export function jdnToGregorian(jdn: number): CalendarDate {
  const a = jdn + 32044;
  const b = div(4 * a + 3, 146097);
  const c = a - div(146097 * b, 4);
  const d = div(4 * c + 3, 1461);
  const e = c - div(1461 * d, 4);
  const m = div(5 * e + 2, 153);
  return { year: 100 * b + d - 4800 + div(m, 10), month: m + 3 - 12 * div(m, 10), day: e - div(153 * m + 2, 5) + 1 };
}

export function ethiopianToGregorian(date: CalendarDate): CalendarDate {
  if (!isValidEthiopian(date)) throw new RangeError("That isn't a date in the Ethiopian calendar.");
  const { year, month, day } = date;
  return jdnToGregorian(EPOCH + 365 * (year - 1) + div(year, 4) + 30 * (month - 1) + day - 1);
}

export function gregorianToEthiopian(date: CalendarDate): CalendarDate {
  // Four-year cycles counted from year 0, so each ends on its leap year.
  const days = gregorianToJdn(date) - (EPOCH - 365);
  if (days < 365) throw new RangeError("Dates before the Amete Mihret epoch aren't supported.");
  const r = days % 1461;
  const n = (r % 365) + 365 * div(r, 1460);
  return { year: 4 * div(days, 1461) + div(r, 365) - div(r, 1460), month: div(n, 30) + 1, day: (n % 30) + 1 };
}

/** Orthodox Easter (Fasika) as a Gregorian date: the Julian computus. */
export function orthodoxEaster(year: number): CalendarDate {
  if (!Number.isInteger(year) || year < 1583 || year > 9999) throw new RangeError("Years from 1583 onwards.");
  const a = year % 4;
  const b = year % 7;
  const c = year % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const month = div(d + e + 114, 31);
  const day = ((d + e + 114) % 31) + 1;
  // Julian calendar date → JDN → Gregorian.
  const a2 = div(14 - month, 12);
  const y = year + 4800 - a2;
  const m = month + 12 * a2 - 3;
  return jdnToGregorian(day + div(153 * m + 2, 5) + 365 * y + div(y, 4) - 32083);
}

/** Month names: Amharic (Ge'ez script) and the usual English transliteration. */
export const ETHIOPIAN_MONTHS: ReadonlyArray<{ am: string; latin: string }> = [
  { am: "መስከረም", latin: "Meskerem" },
  { am: "ጥቅምት", latin: "Tikimt" },
  { am: "ኅዳር", latin: "Hidar" },
  { am: "ታኅሣሥ", latin: "Tahsas" },
  { am: "ጥር", latin: "Tir" },
  { am: "የካቲት", latin: "Yekatit" },
  { am: "መጋቢት", latin: "Megabit" },
  { am: "ሚያዝያ", latin: "Miyazya" },
  { am: "ግንቦት", latin: "Ginbot" },
  { am: "ሰኔ", latin: "Sene" },
  { am: "ሐምሌ", latin: "Hamle" },
  { am: "ነሐሴ", latin: "Nehase" },
  { am: "ጳጉሜ", latin: "Pagume" },
];

/** "Tir 11, 2016" or "ጥር 11 2016". Amharic pages use `am`; others show the transliteration. */
export function formatEthiopian(date: CalendarDate, script: "am" | "latin" = "latin"): string {
  const month = ETHIOPIAN_MONTHS[date.month - 1];
  if (!month) throw new RangeError("Ethiopian months are 1 to 13.");
  return script === "am" ? `${month.am} ${date.day} ${date.year}` : `${month.latin} ${date.day}, ${date.year}`;
}

/** ISO "YYYY-MM-DD" ↔ CalendarDate, for API dates. */
export function parseIsoDate(value: string): CalendarDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new RangeError(`"${value}" isn't a YYYY-MM-DD date.`);
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

export function toIsoDate({ year, month, day }: CalendarDate): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
