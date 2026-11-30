import { headers } from "next/headers";
import { apiCallHeaders } from "@lalibela/web-security";
import { apiUrl } from "@lalibela/site-config";

/** The API's response envelope (docs/api/api-standards.md). */
export interface Envelope<T = unknown> {
  success: boolean;
  message: string;
  code?: string | null;
  errors?: Record<string, string[]> | null;
  data?: T;
  correlationId?: string | null;
}

export interface ApiResult<T> {
  status: number;
  body: Envelope<T>;
}

/**
 * A call from this server to the API, for the browser request in progress: it passes the client's
 * address, user agent and correlation ID on (so rate limits, new-device alerts and logs see the real
 * client) and, with `token`, the signed-in user's access token. Server-side only.
 */
export async function apiFetch<T>(path: string, options: { method?: string; body?: unknown; token?: string | null } = {}): Promise<ApiResult<T>> {
  const incoming = await headers();
  const response = await fetch(`${apiUrl()}${path}`, {
    method: options.method ?? (options.body === undefined ? "GET" : "POST"),
    headers: {
      Accept: "application/json",
      ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
      ...apiCallHeaders(incoming),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    cache: "no-store",
  });
  const text = await response.text();
  let body: Envelope<T>;
  try {
    body = text ? (JSON.parse(text) as Envelope<T>) : { success: response.ok, message: "" };
  } catch {
    body = { success: false, message: "The service answered unexpectedly. Please try again." };
  }
  return { status: response.status, body };
}

/** A call whose answer isn't the JSON envelope (a CSV export): the raw response, for a route handler to pass on. Server-side only. */
export async function apiDownload(path: string, options: { method?: string; body?: unknown; token?: string | null } = {}): Promise<Response> {
  const incoming = await headers();
  return fetch(`${apiUrl()}${path}`, {
    method: options.method ?? "POST",
    headers: {
      ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
      ...apiCallHeaders(incoming),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    cache: "no-store",
  });
}

/**
 * Passes a browser upload's body straight on to the API as a stream (multipart, up to the API's own
 * limit), with the client's headers and the signed-in user's token, and answers with the envelope.
 */
export async function apiUpload<T>(path: string, request: Request, token: string): Promise<ApiResult<T>> {
  const incoming = await headers();
  const response = await fetch(`${apiUrl()}${path}`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": request.headers.get("content-type") ?? "application/octet-stream",
      ...(request.headers.get("content-length") ? { "Content-Length": request.headers.get("content-length")! } : {}),
      ...apiCallHeaders(incoming),
      Authorization: `Bearer ${token}`,
    },
    body: request.body,
    // @ts-expect-error -- Node's fetch needs this for a streamed request body; the DOM types don't know it.
    duplex: "half",
    cache: "no-store",
  });
  const text = await response.text();
  let body: Envelope<T>;
  try {
    body = text ? (JSON.parse(text) as Envelope<T>) : { success: response.ok, message: "" };
  } catch {
    body = { success: false, message: response.status === 413 ? "That file is too large." : "The service answered unexpectedly. Please try again." };
  }
  return { status: response.status, body };
}
