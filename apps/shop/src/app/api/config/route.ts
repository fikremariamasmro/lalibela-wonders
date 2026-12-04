import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Settings the browser needs that differ per environment and aren't secret (pages are built once for all). */
export function GET() {
  return NextResponse.json({ turnstileSiteKey: process.env.TURNSTILE_SITE_KEY || null }, { headers: { "Cache-Control": "public, max-age=300" } });
}
