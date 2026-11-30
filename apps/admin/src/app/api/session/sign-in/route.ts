import { apiFetch } from "@/lib/api";
import { badRequest, pick, readJson } from "@/lib/forward";
import { answerStep, type SignInStep } from "@/lib/sign-in-step";

/** Step 1: email and password. Answers the next step and its challenge, or signs in when no second factor is asked for. */
export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest();
  return answerStep(await apiFetch<SignInStep>("/api/v1/identity/sign-in", { method: "POST", body: pick(body, "email", "password") }));
}
