import { badRequest, forward, readJson } from "@/lib/forward";

export async function PUT(request: Request) {
  const body = await readJson(request);
  if (!body || !Array.isArray(body.changes)) return badRequest();
  const changes = body.changes.slice(0, 100).flatMap((c: unknown) => {
    if (!c || typeof c !== "object") return [];
    const { event, channel, enabled } = c as Record<string, unknown>;
    return typeof event === "string" && typeof channel === "string" && typeof enabled === "boolean" ? [{ event, channel, enabled }] : [];
  });
  return forward("/api/v1/notifications/preferences", "PUT", { changes });
}
