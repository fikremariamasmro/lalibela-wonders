import { NextResponse } from "next/server";
import { badRequest, forward, readJson } from "@/lib/forward";

const G = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** The Shop actions the admin's screens make, forwarded to the API as the signed-in user. Only these pass; the API checks the rest. */
const ROUTES: { method: string; pattern: RegExp }[] = [
  { method: "POST", pattern: /^(categories|artisans|products)$/ },
  { method: "PUT", pattern: new RegExp(`^(categories|artisans|products)/${G}$`) },
  { method: "PUT", pattern: new RegExp(`^products/${G}/translations/(en|de|fr)$`) },
  { method: "PUT", pattern: new RegExp(`^products/${G}/variants$`) },
  { method: "POST", pattern: new RegExp(`^products/${G}/(publish|unpublish|archive)$`) },
  { method: "GET", pattern: new RegExp(`^products/${G}/stock$`) },
  { method: "POST", pattern: new RegExp(`^variants/${G}/stock$`) },
  { method: "PUT", pattern: /^shipping$/ },
  { method: "PUT", pattern: new RegExp(`^orders/${G}/checklist$`) },
  { method: "POST", pattern: new RegExp(`^orders/${G}/(shipping|pack|ship|deliver|cancel)$`) },
];

async function handle(request: Request, params: Promise<{ path: string[] }>) {
  const joined = (await params).path.join("/");
  if (!ROUTES.some((r) => r.method === request.method && r.pattern.test(joined))) return NextResponse.json({ success: false, message: "Not found." }, { status: 404 });
  if (request.method === "GET") return forward(`/api/v1/shop/${joined}`, "GET");
  const body = await readJson(request, 128 * 1024);
  if (!body) return badRequest();
  return forward(`/api/v1/shop/${joined}`, request.method, body);
}

type Context = { params: Promise<{ path: string[] }> };
export const GET = (request: Request, { params }: Context) => handle(request, params);
export const POST = (request: Request, { params }: Context) => handle(request, params);
export const PUT = (request: Request, { params }: Context) => handle(request, params);
