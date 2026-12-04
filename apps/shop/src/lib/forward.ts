import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { apiCallHeaders } from "@lalibela/web-security";
import { apiUrl } from "@lalibela/site-config";

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The browser's JSON body, if this site's own page sent it and it is small; else the answer to give instead. */
export async function readBody(request: Request, maxBytes: number): Promise<Record<string, unknown> | NextResponse> {
  // Only this site's own pages may send it: the browser's Origin must match the host it asked for.
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const from = request.headers.get("origin");
  if (from && (!host || new URL(from).host !== host)) return NextResponse.json({ success: false, message: "Not allowed." }, { status: 403 });
  const text = await request.text();
  if (text.length > maxBytes) return NextResponse.json({ success: false, message: "Too long." }, { status: 413 });
  try {
    const value = JSON.parse(text) as unknown;
    if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  } catch {
    // answered below
  }
  return NextResponse.json({ success: false, message: "Bad request." }, { status: 400 });
}

/** Cart lines as the API takes them: variant ids and whole quantities, nothing else. */
export function lines(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 20).flatMap((l) => {
    const x = l as Record<string, unknown>;
    return typeof x?.variantId === "string" && GUID.test(x.variantId) && typeof x.quantity === "number" && Number.isInteger(x.quantity)
      ? [{ variantId: x.variantId, quantity: x.quantity }] : [];
  });
}

export const text = (raw: Record<string, unknown>, key: string, max = 2000) =>
  typeof raw[key] === "string" && (raw[key] as string).trim() ? (raw[key] as string).trim().slice(0, max) : null;

/** Passes a public call to the API with the visitor's address (for its rate limits) and answers with the API's envelope. */
export async function toApi(path: string, body: unknown) {
  try {
    const response = await fetch(`${apiUrl()}${path}`, {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", ...apiCallHeaders(await headers()) },
      body: JSON.stringify(body), cache: "no-store",
    });
    const answer = await response.text();
    return new NextResponse(answer || "{}", { status: response.status, headers: { "Content-Type": "application/json" } });
  } catch {
    return NextResponse.json({ success: false, message: "", code: "network" }, { status: 503 });
  }
}
