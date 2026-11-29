import { badRequest, forward, pick, readJson } from "@/lib/forward";

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest();
  return forward("/api/v1/identity/me/password", "POST", pick(body, "currentPassword", "newPassword"));
}
