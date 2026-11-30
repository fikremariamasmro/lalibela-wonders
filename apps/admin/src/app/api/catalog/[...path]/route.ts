import { NextResponse } from "next/server";
import { badRequest, forward, readJson } from "@/lib/forward";

const G = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const TYPE = "(tours|destinations|festivals)";

/**
 * The Catalog actions the admin's screens make, forwarded to the API as the signed-in user. Only these
 * paths and methods pass; the API checks permissions and validates every field (unknown fields are ignored).
 */
const ROUTES: { method: string; pattern: RegExp }[] = [
  { method: "POST", pattern: new RegExp(`^${TYPE}$`) },
  { method: "PUT", pattern: new RegExp(`^${TYPE}/${G}$`) },
  { method: "PUT", pattern: new RegExp(`^${TYPE}/${G}/translations/(en|de|fr)$`) },
  { method: "POST", pattern: new RegExp(`^${TYPE}/${G}/(publish|unpublish|archive|restore)$`) },
  { method: "PUT", pattern: new RegExp(`^tours/${G}/prices$`) },
  { method: "POST", pattern: new RegExp(`^tours/${G}/departures$`) },
  { method: "PUT", pattern: new RegExp(`^departures/${G}$`) },
  { method: "PUT", pattern: new RegExp(`^festivals/${G}/dates/\\d{4}$`) },
  { method: "DELETE", pattern: new RegExp(`^festivals/${G}/dates/\\d{4}$`) },
  { method: "GET", pattern: new RegExp(`^${TYPE}/${G}$`) },
  { method: "GET", pattern: new RegExp(`^${TYPE}/${G}/preview/(en|de|fr)$`) },
  { method: "GET", pattern: /^slugs\/suggest$/ },
];

/** Tour texts can be long (a 20,000-character body in each language), so this allows more than the default. */
const MAX_BODY = 200 * 1024;

async function handle(request: Request, params: Promise<{ path: string[] }>) {
  const { path } = await params;
  const joined = path.join("/");
  if (!ROUTES.some((r) => r.method === request.method && r.pattern.test(joined))) return NextResponse.json({ success: false, message: "Not found." }, { status: 404 });
  if (request.method === "GET") {
    const url = new URL(request.url);
    const query = joined === "slugs/suggest"
      ? `?${new URLSearchParams(["type", "locale", "text", "id"].flatMap((k) => (url.searchParams.get(k) ? [[k, url.searchParams.get(k)!.slice(0, 200)]] : [])))}`
      : "";
    return forward(`/api/v1/catalog/${joined}${query}`, "GET");
  }
  if (request.method === "DELETE") return forward(`/api/v1/catalog/${joined}`, "DELETE");
  const body = await readJson(request, MAX_BODY);
  if (!body) return badRequest();
  return forward(`/api/v1/catalog/${joined}`, request.method, body);
}

type Context = { params: Promise<{ path: string[] }> };
export const GET = (request: Request, { params }: Context) => handle(request, params);
export const POST = (request: Request, { params }: Context) => handle(request, params);
export const PUT = (request: Request, { params }: Context) => handle(request, params);
export const DELETE = (request: Request, { params }: Context) => handle(request, params);
