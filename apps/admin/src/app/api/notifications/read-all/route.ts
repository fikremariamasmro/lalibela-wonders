import { forward } from "@/lib/forward";

export async function POST() {
  return forward("/api/v1/notifications/inbox/read-all", "POST", {});
}
