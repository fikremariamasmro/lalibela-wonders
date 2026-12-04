import { NextResponse } from "next/server";
import { lines, readBody, text, toApi } from "@/lib/forward";

export const dynamic = "force-dynamic";

const FIELDS = ["locale", "name", "email", "phone", "method", "giftMessage", "note", "website", "turnstile"] as const;
const ADDRESS = ["name", "line1", "line2", "city", "region", "postalCode", "country"] as const;

/**
 * Places the order: only the checkout's own fields go through, and the API prices everything again from the catalogue
 * and validates it all (docs/modules/shop/workflows.md#checkout).
 */
export async function POST(request: Request) {
  const raw = await readBody(request, 16 * 1024);
  if (raw instanceof NextResponse) return raw;
  const address = (raw.address && typeof raw.address === "object" ? raw.address : {}) as Record<string, unknown>;
  return toApi("/api/v1/public/shop/orders", {
    ...Object.fromEntries(FIELDS.map((k) => [k, text(raw, k)])),
    address: Object.fromEntries(ADDRESS.map((k) => [k, text(address, k, 200)])),
    lines: lines(raw.lines),
    consent: raw.consent === true,
  });
}
