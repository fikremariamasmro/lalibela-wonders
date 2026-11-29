import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";
import { badRequest, pick, readJson } from "@/lib/forward";
import { storeTokens, type Tokens } from "@/lib/session";

/** Step 2: the authenticator or a recovery code. Keeps the tokens in cookies; the browser gets only the outcome. */
export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest();
  const result = await apiFetch<{ tokens: Tokens; recoveryCodesRemaining: number }>("/api/v1/identity/sign-in/two-factor", {
    method: "POST",
    body: pick(body, "challenge", "code", "recoveryCode"),
  });
  if (!result.body.success || !result.body.data) return NextResponse.json(result.body, { status: result.status });
  await storeTokens(result.body.data.tokens);
  return NextResponse.json({ success: true, message: "Signed in.", data: { recoveryCodesRemaining: result.body.data.recoveryCodesRemaining } });
}
