import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { apiCallHeaders } from "@lalibela/web-security";
import { apiUrl } from "@lalibela/site-config";

export const dynamic = "force-dynamic";

const MAX_BODY = 8 * 1024;
const TEXT = ["name", "email", "phone", "country", "locale", "tourSlug", "startDate", "message", "website", "source", "budget", "comfort", "turnstile"] as const;
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The trip enquiry form, passed to the API's public endpoint with the visitor's address (for its rate limit).
 * Only the form's own fields go through; the API validates them all (docs/modules/bookings/api-reference.md).
 */
export async function POST(request: Request) {
  // Only this site's own pages may send it: the browser's Origin must match the host it asked for.
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const from = request.headers.get("origin");
  if (from && (!host || new URL(from).host !== host)) return NextResponse.json({ success: false, message: "Not allowed." }, { status: 403 });
  const text = await request.text();
  if (text.length > MAX_BODY) return NextResponse.json({ success: false, message: "Too long." }, { status: 413 });
  let raw: Record<string, unknown>;
  try { raw = JSON.parse(text) as Record<string, unknown>; } catch { return NextResponse.json({ success: false, message: "Bad request." }, { status: 400 }); }
  const str = (k: string) => (typeof raw[k] === "string" && (raw[k] as string).trim() ? (raw[k] as string).trim() : null);
  const int = (k: string) => (typeof raw[k] === "number" && Number.isInteger(raw[k]) ? (raw[k] as number) : 0);
  const body = {
    ...Object.fromEntries(TEXT.map((k) => [k, str(k)])),
    flexibleDates: raw.flexibleDates === true, consent: raw.consent === true, adults: int("adults"), children: int("children"),
    interests: Array.isArray(raw.interests) ? raw.interests.filter((i): i is string => typeof i === "string").slice(0, 10) : [],
    destinations: Array.isArray(raw.destinations) ? raw.destinations.filter((i): i is string => typeof i === "string" && GUID.test(i)).slice(0, 12) : [],
    days: typeof raw.days === "number" && Number.isInteger(raw.days) ? raw.days : null,
  };
  try {
    const response = await fetch(`${apiUrl()}/api/v1/public/bookings/enquiries`, {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", ...apiCallHeaders(await headers()) },
      body: JSON.stringify(body), cache: "no-store",
    });
    const answer = await response.text();
    return new NextResponse(answer || "{}", { status: response.status, headers: { "Content-Type": "application/json" } });
  } catch {
    return NextResponse.json({ success: false, message: "", code: "network" }, { status: 503 });
  }
}
