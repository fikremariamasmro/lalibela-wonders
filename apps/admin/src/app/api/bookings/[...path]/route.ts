import { NextResponse } from "next/server";
import { badRequest, forward, readJson } from "@/lib/forward";

const G = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** The Bookings actions the admin's screens make, forwarded to the API as the signed-in user. Only these pass; the API checks the rest. */
const ROUTES: { method: string; pattern: RegExp }[] = [
  { method: "POST", pattern: /^bookings$/ },
  { method: "PUT", pattern: new RegExp(`^bookings/${G}$`) },
  { method: "GET", pattern: new RegExp(`^bookings/${G}/quote-draft$`) },
  { method: "POST", pattern: new RegExp(`^bookings/${G}/(quotes|confirm|cancel|decline|complete)$`) },
  { method: "PUT", pattern: new RegExp(`^bookings/${G}/travellers$`) },
  { method: "POST", pattern: /^reviews$/ },
  { method: "PUT", pattern: new RegExp(`^reviews/${G}$`) },
];
const QUERY = ["tourId", "adults", "children"];

async function handle(request: Request, params: Promise<{ path: string[] }>) {
  const joined = (await params).path.join("/");
  if (!ROUTES.some((r) => r.method === request.method && r.pattern.test(joined))) return NextResponse.json({ success: false, message: "Not found." }, { status: 404 });
  if (request.method === "GET") {
    const url = new URL(request.url);
    const query = new URLSearchParams(QUERY.flatMap((k) => (url.searchParams.get(k) ? [[k, url.searchParams.get(k)!.slice(0, 40)]] : [])));
    return forward(`/api/v1/bookings/${joined}?${query}`, "GET");
  }
  const body = await readJson(request, 64 * 1024);
  if (!body) return badRequest();
  return forward(`/api/v1/bookings/${joined}`, request.method, body);
}

type Context = { params: Promise<{ path: string[] }> };
export const GET = (request: Request, { params }: Context) => handle(request, params);
export const POST = (request: Request, { params }: Context) => handle(request, params);
export const PUT = (request: Request, { params }: Context) => handle(request, params);
