import { badRequest, forward, pick, readJson } from "@/lib/forward";

/** Step 1: email and password. Answers the next step and its challenge; never tokens. */
export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest();
  return forward("/api/v1/identity/sign-in", "POST", pick(body, "email", "password"), { auth: false });
}
