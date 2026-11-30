import { badRequest, forward, pick, readJson } from "@/lib/forward";

/** Turns two-factor off with the password, where the environment allows it. */
export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest();
  return forward("/api/v1/identity/me/two-factor/disable", "POST", pick(body, "password"));
}
