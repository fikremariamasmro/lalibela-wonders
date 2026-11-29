import { badRequest, forward, pick, readJson } from "@/lib/forward";

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest();
  return forward("/api/v1/identity/password-reset/complete", "POST", pick(body, "token", "newPassword"), { auth: false });
}
