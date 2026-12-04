import { NextResponse } from "next/server";
import { lines, readBody, text, toApi } from "@/lib/forward";

export const dynamic = "force-dynamic";

/** Shipping options and the server's prices for the cart, to a country (docs/modules/shop/api-reference.md). */
export async function POST(request: Request) {
  const raw = await readBody(request, 4 * 1024);
  if (raw instanceof NextResponse) return raw;
  return toApi("/api/v1/public/shop/shipping/quote", { country: text(raw, "country", 2), lines: lines(raw.lines) });
}
