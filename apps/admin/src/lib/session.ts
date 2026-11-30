import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { publicUrl } from "@lalibela/site-config";
import { apiFetch } from "./api";

/**
 * The admin's session lives in three httpOnly cookies on the admin host only: browsers never hold
 * the tokens in script (docs/modules/identity/api-reference.md). The expiry cookie lets the proxy
 * refresh shortly before the access token runs out.
 */
export const ACCESS_COOKIE = "lw_admin_at";
export const REFRESH_COOKIE = "lw_admin_rt";
export const EXPIRES_COOKIE = "lw_admin_exp";

export interface Tokens {
  accessToken: string;
  accessTokenExpiresAtUtc: string;
  refreshToken: string;
  refreshTokenExpiresAtUtc: string;
}

export interface Me {
  id: string;
  email: string;
  fullName: string;
  roles: string[];
  permissions: string[];
  twoFactorEnabled: boolean;
  recoveryCodesRemaining: number;
  lastSignInAtUtc: string | null;
  /** authenticator or email when two-factor is on. */
  twoFactorMethod?: "authenticator" | "email" | null;
  /** off (local), optional (test), required (production). */
  twoFactorPolicy?: "off" | "optional" | "required";
  twoFactorMethods?: string[];
}

export interface CookieSpec {
  name: string;
  value: string;
  options: { httpOnly: true; secure: boolean; sameSite: "lax"; path: "/"; expires: Date };
}

/** The cookies that carry a token pair. Secure whenever the admin is served over HTTPS. */
export function tokenCookies(tokens: Tokens): CookieSpec[] {
  const secure = publicUrl("admin").startsWith("https://");
  const base = { httpOnly: true as const, secure, sameSite: "lax" as const, path: "/" as const };
  const accessExpires = new Date(tokens.accessTokenExpiresAtUtc);
  const refreshExpires = new Date(tokens.refreshTokenExpiresAtUtc);
  return [
    { name: ACCESS_COOKIE, value: tokens.accessToken, options: { ...base, expires: accessExpires } },
    { name: EXPIRES_COOKIE, value: String(accessExpires.getTime()), options: { ...base, expires: refreshExpires } },
    { name: REFRESH_COOKIE, value: tokens.refreshToken, options: { ...base, expires: refreshExpires } },
  ];
}

export async function storeTokens(tokens: Tokens) {
  const jar = await cookies();
  for (const cookie of tokenCookies(tokens)) jar.set(cookie.name, cookie.value, cookie.options);
}

export async function clearTokens() {
  const jar = await cookies();
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, EXPIRES_COOKIE]) jar.delete(name);
}

export async function accessToken() {
  return (await cookies()).get(ACCESS_COOKIE)?.value ?? null;
}

export async function refreshToken() {
  return (await cookies()).get(REFRESH_COOKIE)?.value ?? null;
}

/** The signed-in user for this request, asked of the API once however many layouts and pages need it. */
const currentMe = cache(async (token: string) => apiFetch<Me>("/api/v1/identity/me", { token }));

/** The signed-in staff member, or a redirect to sign in. */
export async function requireMe(locale: string): Promise<Me> {
  const token = await accessToken();
  if (!token) redirect(`/${locale}/sign-in`);
  const result = await currentMe(token);
  if (result.status === 401 || !result.body.data) redirect(`/${locale}/sign-in`);
  return result.body.data;
}

export const can = (me: Me, permission: string) => me.permissions.includes(permission);
