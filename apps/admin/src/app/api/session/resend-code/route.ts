import { badRequest, forward, pick, readJson } from "@/lib/forward";

/** Another emailed code for the sign-in in progress (at most one a minute). */
export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest();
  return forward("/api/v1/identity/sign-in/two-factor/resend", "POST", pick(body, "challenge"), { auth: false });
}
