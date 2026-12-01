import { NextResponse } from "next/server";
import { badRequest, forward, readJson } from "@/lib/forward";

const G = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const SITE = "(travel|shop|news)";

/**
 * The Content actions the admin's screens make, forwarded to the API as the signed-in user. Only these paths and
 * methods pass; the API checks permissions and validates every field.
 */
const ROUTES: { method: string; pattern: RegExp }[] = [
  { method: "POST", pattern: /^pages$/ },
  { method: "PUT", pattern: new RegExp(`^pages/${G}$`) },
  { method: "PUT", pattern: new RegExp(`^pages/${G}/translations/(en|de|fr)$`) },
  { method: "POST", pattern: new RegExp(`^pages/${G}/(publish|unpublish|archive|restore)$`) },
  { method: "PUT", pattern: new RegExp(`^settings/${SITE}$`) },
  { method: "GET", pattern: /^redirects$/ },
  { method: "POST", pattern: /^redirects$/ },
  { method: "PUT", pattern: new RegExp(`^redirects/${G}$`) },
  { method: "DELETE", pattern: new RegExp(`^redirects/${G}$`) },
];

/** Page bodies can be long (30,000 characters in each language). */
const MAX_BODY = 200 * 1024;

async function handle(request: Request, params: Promise<{ path: string[] }>) {
  const { path } = await params;
  const joined = path.join("/");
  if (!ROUTES.some((r) => r.method === request.method && r.pattern.test(joined))) return NextResponse.json({ success: false, message: "Not found." }, { status: 404 });
  if (request.method === "GET") {
    const url = new URL(request.url);
    const query = new URLSearchParams(["site", "search", "page", "pageSize"].flatMap((k) => (url.searchParams.get(k) ? [[k, url.searchParams.get(k)!.slice(0, 100)]] : [])));
    return forward(`/api/v1/content/${joined}?${query}`, "GET");
  }
  if (request.method === "DELETE") return forward(`/api/v1/content/${joined}`, "DELETE");
  const body = await readJson(request, MAX_BODY);
  if (!body) return badRequest();
  return forward(`/api/v1/content/${joined}`, request.method, body);
}

type Context = { params: Promise<{ path: string[] }> };
export const GET = (request: Request, { params }: Context) => handle(request, params);
export const POST = (request: Request, { params }: Context) => handle(request, params);
export const PUT = (request: Request, { params }: Context) => handle(request, params);
export const DELETE = (request: Request, { params }: Context) => handle(request, params);
