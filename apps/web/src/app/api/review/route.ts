import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { apiCallHeaders } from "@lalibela/web-security";
import { apiUrl } from "@lalibela/site-config";

export const dynamic = "force-dynamic";

/** The review form, passed to the API with the visitor's address (for its rate limit). Only the form's fields go through. */
export async function POST(request: Request) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const from = request.headers.get("origin");
  if (from && (!host || new URL(from).host !== host)) return NextResponse.json({ success: false, message: "Not allowed." }, { status: 403 });
  const text = await request.text();
  if (text.length > 8 * 1024) return NextResponse.json({ success: false, message: "Too long." }, { status: 413 });
  let raw: Record<string, unknown>;
  try { raw = JSON.parse(text) as Record<string, unknown>; } catch { return NextResponse.json({ success: false, message: "Bad request." }, { status: 400 }); }
  const str = (k: string) => (typeof raw[k] === "string" && (raw[k] as string).trim() ? (raw[k] as string).trim() : null);
  const body = {
    token: str("token"), rating: typeof raw.rating === "number" && Number.isInteger(raw.rating) ? raw.rating : 0, title: str("title"), text: str("text"),
    displayName: str("displayName"), country: str("country"), consent: raw.consent === true, website: str("website"), turnstile: str("turnstile"),
  };
  try {
    const response = await fetch(`${apiUrl()}/api/v1/public/bookings/reviews`, {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", ...apiCallHeaders(await headers()) }, body: JSON.stringify(body), cache: "no-store",
    });
    return new NextResponse((await response.text()) || "{}", { status: response.status, headers: { "Content-Type": "application/json" } });
  } catch {
    return NextResponse.json({ success: false, message: "", code: "network" }, { status: 503 });
  }
}
