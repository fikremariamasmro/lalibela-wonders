import { forward } from "@/lib/forward";

/** The bell's latest notifications: the newest 12, or only the unread ones. */
export async function GET(request: Request) {
  const unread = new URL(request.url).searchParams.get("unread") === "true";
  return forward(`/api/v1/notifications/inbox?limit=12${unread ? "&unread=true" : ""}`, "GET");
}
