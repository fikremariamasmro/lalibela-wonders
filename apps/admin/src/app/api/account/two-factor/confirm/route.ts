import { badRequest, forward, pick, readJson } from "@/lib/forward";

/** The first code, which turns two-factor on; answers the recovery codes once. */
export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest();
  const response = await forward("/api/v1/identity/me/two-factor/confirm", "POST", pick(body, "enrollment", "code"));
  response.headers.set("Cache-Control", "no-store");
  return response;
}
