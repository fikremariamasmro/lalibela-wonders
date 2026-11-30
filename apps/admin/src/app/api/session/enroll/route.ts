import { apiFetch } from "@/lib/api";
import { badRequest, pick, readJson } from "@/lib/forward";
import { METHODS, answerSetup, type Setup } from "@/lib/two-factor-setup";

/** Two-factor setup at sign-in, with the chosen method: a QR code for the authenticator, or a code by email. */
export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest();
  const { challenge, method } = pick(body, "challenge", "method");
  return answerSetup(await apiFetch<Setup>("/api/v1/identity/two-factor/enroll", {
    method: "POST",
    body: { challenge, method: method && METHODS.has(method) ? method : "authenticator" },
  }));
}
