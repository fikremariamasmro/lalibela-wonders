import { NextResponse } from "next/server";
import { apiFetch, type Envelope } from "@/lib/api";
import { badRequest, pick, readJson } from "@/lib/forward";
import { accessToken } from "@/lib/session";
import { METHODS, answerSetup, type Setup } from "@/lib/two-factor-setup";

/** Turning two-factor on from My account: starts setup with the chosen method. */
export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest();
  const token = await accessToken();
  if (!token) return NextResponse.json({ success: false, message: "Sign in to continue.", code: "unauthenticated" } satisfies Envelope, { status: 401 });
  const { method } = pick(body, "method");
  return answerSetup(await apiFetch<Setup>("/api/v1/identity/me/two-factor", { method: "POST", body: { method: method && METHODS.has(method) ? method : "authenticator" }, token }));
}
