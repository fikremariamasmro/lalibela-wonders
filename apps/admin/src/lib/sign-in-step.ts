import { NextResponse } from "next/server";
import type { ApiResult } from "./api";
import { storeTokens, type Tokens } from "./session";

/** The API's answer after a password (or an accepted invitation). */
export interface SignInStep {
  step: "two-factor" | "enroll" | "done";
  challenge?: string | null;
  method?: "authenticator" | "email" | null;
  methods?: string[] | null;
  signedIn?: { tokens: Tokens; recoveryCodesRemaining: number } | null;
}

/**
 * Passes the next step on to the browser. When no second factor is asked for (`done`), the tokens go into
 * the httpOnly cookies here and never reach the browser.
 */
export async function answerStep(result: ApiResult<SignInStep>) {
  const data = result.body.data;
  if (!result.body.success || !data) return NextResponse.json(result.body, { status: result.status });
  if (data.step === "done" && data.signedIn) {
    await storeTokens(data.signedIn.tokens);
    return NextResponse.json({ success: true, message: "Signed in.", data: { step: "done" } });
  }
  return NextResponse.json({ success: true, message: result.body.message, data: { step: data.step, challenge: data.challenge, method: data.method, methods: data.methods } });
}
