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

/** The library for the image picker in other screens: search only, ready images, newest first. */
export async function GET(request: Request) {
  const search = new URL(request.url).searchParams.get("search")?.trim().slice(0, 100) ?? "";
  return forward(`/api/v1/media/assets?${new URLSearchParams({ limit: "48", status: "ready", ...(search ? { search } : {}) })}`, "GET");
}
