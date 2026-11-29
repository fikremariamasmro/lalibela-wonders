import { NextResponse } from "next/server";
import { apiDownload } from "@/lib/api";
import { badRequest } from "@/lib/forward";
import { auditHref, readFilters, toApi } from "@/lib/audit";
import { accessToken } from "@/lib/session";

/**
 * The audit page's "Export CSV" form (a same-site POST, so the browser saves the file). The API
 * audits the export and answers with the CSV, passed straight on; a refusal sends the user back to
 * the same search with a message.
 */
export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return badRequest();
  }
  const field = (key: string) => (typeof form.get(key) === "string" ? (form.get(key) as string) : null);
  const locale = /^[a-z]{2}$/.test(field("locale") ?? "") ? field("locale")! : "en";
  const filters = readFilters(field);
  const token = await accessToken();
  if (!token) return seeOther(`/${locale}/sign-in`);

  const response = await apiDownload("/api/v1/audit/exports", { body: toApi(filters), token });
  if (!response.ok || !response.headers.get("content-type")?.startsWith("text/csv")) {
    return seeOther(auditHref(locale, filters, { exportError: "1" }));
  }
  return new NextResponse(response.body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": response.headers.get("content-disposition") ?? 'attachment; filename="lalibela-wonders-audit.csv"',
      "Cache-Control": "no-store",
    },
  });
}

/** A relative redirect, so it stays on the admin's public host behind the reverse proxy. */
function seeOther(path: string) {
  return new NextResponse(null, { status: 303, headers: { Location: path } });
}
