import type { NextRequest, NextResponse } from "next/server";
import { apiCallHeaders } from "@lalibela/web-security";
import { apiUrl } from "@lalibela/site-config";
import { ACCESS_COOKIE, EXPIRES_COOKIE, REFRESH_COOKIE, tokenCookies, type Tokens } from "./session";

/** Refresh this long before the access token expires, so a parallel request still holds a valid one. */
const REFRESH_AHEAD_MS = 2 * 60 * 1000;

export type RefreshOutcome = { kind: "refreshed"; tokens: Tokens } | { kind: "signed-out" } | null;

/**
 * Called by the proxy on every admin request: when the access token is missing or about to expire
 * and a refresh token is there, rotate it with the API. A 409 means another request from this
 * browser just did, and its cookies stand.
 */
export async function refreshIfDue(request: NextRequest): Promise<RefreshOutcome> {
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refresh) return null;
  const expires = Number(request.cookies.get(EXPIRES_COOKIE)?.value ?? 0);
  if (request.cookies.get(ACCESS_COOKIE) && expires - Date.now() > REFRESH_AHEAD_MS) return null;

  try {
    const response = await fetch(`${apiUrl()}/api/v1/identity/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...apiCallHeaders(request.headers) },
      body: JSON.stringify({ refreshToken: refresh }),
      cache: "no-store",
    });
    if (response.status === 409) return null;
    if (!response.ok) return response.status === 401 ? { kind: "signed-out" } : null;
    const body = (await response.json()) as { data?: Tokens };
    return body.data ? { kind: "refreshed", tokens: body.data } : null;
  } catch {
    return null; // the API is unreachable: leave the session as it is
  }
}

/** Makes the outcome visible to this request's server rendering (request cookies) and to the browser (response cookies). */
export function applyToRequest(request: NextRequest, outcome: RefreshOutcome) {
  if (outcome?.kind === "refreshed") for (const c of tokenCookies(outcome.tokens)) request.cookies.set(c.name, c.value);
  if (outcome?.kind === "signed-out") for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, EXPIRES_COOKIE]) request.cookies.delete(name);
}

export function applyToResponse(response: NextResponse, outcome: RefreshOutcome) {
  if (outcome?.kind === "refreshed") for (const c of tokenCookies(outcome.tokens)) response.cookies.set(c.name, c.value, c.options);
  if (outcome?.kind === "signed-out") for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, EXPIRES_COOKIE]) response.cookies.delete(name);
}
