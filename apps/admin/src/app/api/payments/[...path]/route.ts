import { NextResponse } from "next/server";
import { badRequest, forward, readJson } from "@/lib/forward";

const G = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** The Payments actions the admin's screens make, forwarded to the API as the signed-in user. */
const ROUTES: { method: string; pattern: RegExp }[] = [
  { method: "POST", pattern: /^(payments|refunds)$/ },
  { method: "POST", pattern: new RegExp(`^payments/${G}/(confirm|reject)$`) },
  { method: "PUT", pattern: /^instructions\/(travel|shop|news)$/ },
];

async function handle(request: Request, params: Promise<{ path: string[] }>) {
  const joined = (await params).path.join("/");
  if (!ROUTES.some((r) => r.method === request.method && r.pattern.test(joined))) return NextResponse.json({ success: false, message: "Not found." }, { status: 404 });
  const body = await readJson(request, 32 * 1024);
  if (!body) return badRequest();
  return forward(`/api/v1/payments/${joined}`, request.method, body);
}

type Context = { params: Promise<{ path: string[] }> };
export const POST = (request: Request, { params }: Context) => handle(request, params);
export const PUT = (request: Request, { params }: Context) => handle(request, params);
