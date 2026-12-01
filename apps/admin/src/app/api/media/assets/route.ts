import { NextResponse } from "next/server";
import { apiUpload, type Envelope } from "@/lib/api";
import { forward } from "@/lib/forward";
import { accessToken } from "@/lib/session";

/** One image from the library's uploader, streamed to the API, which checks the type, size and permission. */
export async function POST(request: Request) {
  const token = await accessToken();
  if (!token) return NextResponse.json({ success: false, message: "Sign in to continue.", code: "unauthenticated" } satisfies Envelope, { status: 401 });
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) {
    return NextResponse.json({ success: false, message: "The request couldn't be read." } satisfies Envelope, { status: 400 });
  }
  const result = await apiUpload("/api/v1/media/assets", request, token);
  return NextResponse.json(result.body, { status: result.status });
}

/** The image picker in a module's editors: that business's ready images, newest first (the catalog's are travel). */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const search = params.get("search")?.trim().slice(0, 100) ?? "";
  const scope = ["travel", "shop", "news"].includes(params.get("scope") ?? "") ? params.get("scope")! : "travel";
  return forward(`/api/v1/media/assets?${new URLSearchParams({ limit: "48", status: "ready", scope, ...(search ? { search } : {}) })}`, "GET");
}
