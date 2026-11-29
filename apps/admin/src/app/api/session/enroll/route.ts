import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { apiFetch } from "@/lib/api";
import { badRequest, pick, readJson } from "@/lib/forward";

/** Two-factor setup: a new secret, and its QR code drawn here so no third party ever sees the secret. */
export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest();
  const result = await apiFetch<{ secret: string; otpAuthUri: string; enrollment: string }>("/api/v1/identity/two-factor/enroll", {
    method: "POST",
    body: pick(body, "challenge"),
  });
  if (!result.body.success || !result.body.data) return NextResponse.json(result.body, { status: result.status });
  const qr = await QRCode.toDataURL(result.body.data.otpAuthUri, { errorCorrectionLevel: "M", margin: 1, width: 240 });
  return NextResponse.json({ ...result.body, data: { ...result.body.data, qr } }, { headers: { "Cache-Control": "no-store" } });
}
