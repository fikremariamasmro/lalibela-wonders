export const dynamic = "force-dynamic";

/** For the container's health check and uptime monitoring: the app is up when it answers. */
export function GET() {
  return Response.json({ status: "Healthy" }, { headers: { "Cache-Control": "no-store" } });
}
