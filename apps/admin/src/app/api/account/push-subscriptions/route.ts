import { badRequest, forward, readJson } from "@/lib/forward";

/** This device's push subscription, as the browser's PushSubscription.toJSON() gives it. */
export async function POST(request: Request) {
  const body = await readJson(request);
  const keys = body?.keys as Record<string, unknown> | undefined;
  if (!body || typeof body.endpoint !== "string" || typeof keys?.p256dh !== "string" || typeof keys?.auth !== "string") return badRequest();
  return forward("/api/v1/identity/me/push-subscriptions", "POST", { endpoint: body.endpoint, p256dh: keys.p256dh, auth: keys.auth });
}
