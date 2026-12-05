export const dynamic = "force-dynamic";

/** The IndexNow key file (docs/standards/seo-and-ai.md#index-control): proves to the search engines that the worker's
 * pings for this host are ours. Not found when INDEXNOW_KEY is empty, as on dev and test. */
export function GET() {
  const key = process.env.INDEXNOW_KEY?.trim();
  if (!key) return new Response("Not found", { status: 404 });
  return new Response(key, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
}
