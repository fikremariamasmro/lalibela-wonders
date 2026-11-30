import { NextResponse } from "next/server";
import QRCode from "qrcode";
import type { ApiResult } from "./api";

export interface Setup { method: "authenticator" | "email"; secret: string | null; otpAuthUri: string | null; enrollment: string }

/** The setup answer, with the authenticator's QR code drawn here so no third party ever sees the secret. */
export async function answerSetup(result: ApiResult<Setup>) {
  const data = result.body.data;
  if (!result.body.success || !data) return NextResponse.json(result.body, { status: result.status });
  const qr = data.otpAuthUri ? await QRCode.toDataURL(data.otpAuthUri, { errorCorrectionLevel: "M", margin: 1, width: 240 }) : null;
  return NextResponse.json({ ...result.body, data: { ...data, qr } }, { headers: { "Cache-Control": "no-store" } });
}

export const METHODS = new Set(["authenticator", "email"]);
