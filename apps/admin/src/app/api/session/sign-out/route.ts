import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";
import { clearTokens, refreshToken } from "@/lib/session";

/** Ends this device's session at the API and clears the cookies, whatever the API answers. */
export async function POST() {
  const token = await refreshToken();
  if (token) await apiFetch("/api/v1/identity/sign-out", { method: "POST", body: { refreshToken: token } }).catch(() => undefined);
  await clearTokens();
  return NextResponse.json({ success: true, message: "Signed out." });
}
