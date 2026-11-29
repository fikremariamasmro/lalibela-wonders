import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";
import { badRequest, pick, readJson } from "@/lib/forward";
import { storeTokens, type Tokens } from "@/lib/session";

/** Two-factor setup, confirmed with the first code: signs in and hands back the recovery codes once. */
export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest();
  const result = await apiFetch<{ tokens: Tokens; recoveryCodes: string[] }>("/api/v1/identity/two-factor/enroll/confirm", {
    method: "POST",
    body: pick(body, "enrollment", "code"),
  });
  if (!result.body.success || !result.body.data) return NextResponse.json(result.body, { status: result.status });
  await storeTokens(result.body.data.tokens);
  return NextResponse.json({ success: true, message: "Two-factor is set up.", data: { recoveryCodes: result.body.data.recoveryCodes } }, { headers: { "Cache-Control": "no-store" } });
}
