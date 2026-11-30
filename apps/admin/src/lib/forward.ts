import { NextResponse } from "next/server";
import { apiFetch, type Envelope } from "./api";
import { accessToken } from "./session";

const MAX_BODY = 16 * 1024;

/** The JSON body of a browser request to one of this app's route handlers, or null if it isn't one. */
export async function readJson(request: Request, maxBytes = MAX_BODY): Promise<Record<string, unknown> | null> {
  const text = await request.text();
  if (text.length > maxBytes) return null;
  try {
    const value = text ? JSON.parse(text) : {};
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export const badRequest = () => NextResponse.json({ success: false, message: "The request couldn't be read." } satisfies Envelope, { status: 400 });

/** Forwards a browser action to the API as the signed-in user and answers with the API's envelope. */
export async function forward(path: string, method: string, body?: unknown, options: { auth?: boolean } = { auth: true }) {
  const token = options.auth === false ? null : await accessToken();
  if (options.auth !== false && !token) return NextResponse.json({ success: false, message: "Sign in to continue.", code: "unauthenticated" } satisfies Envelope, { status: 401 });
  const result = await apiFetch(path, { method, body, token });
  return NextResponse.json(result.body, { status: result.status });
}

/** Only the fields a handler expects, as strings, so the browser can't smuggle others to the API. */
export function pick(body: Record<string, unknown>, ...keys: string[]): Record<string, string | undefined> {
  return Object.fromEntries(keys.map((k) => [k, typeof body[k] === "string" ? (body[k] as string) : undefined]));
}
