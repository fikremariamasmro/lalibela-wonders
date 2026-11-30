import { apiFetch } from "@/lib/api";
import { badRequest, pick, readJson } from "@/lib/forward";
import { answerStep, type SignInStep } from "@/lib/sign-in-step";

/** A new password from an invitation: then two-factor setup, or signed in where it isn't required. */
export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest();
  return answerStep(await apiFetch<SignInStep>("/api/v1/identity/invitations/accept", { method: "POST", body: pick(body, "token", "password") }));
}
