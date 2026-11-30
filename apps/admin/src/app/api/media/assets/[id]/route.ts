import { badRequest, forward, readJson } from "@/lib/forward";

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = (v: unknown) => (typeof v === "string" ? v : undefined);

/** Saves an image's texts, credit and tags; only those fields go to the API. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await readJson(request);
  if (!GUID.test(id) || !body) return badRequest();
  const texts = Array.isArray(body.texts)
    ? body.texts.slice(0, 10).filter((t): t is Record<string, unknown> => !!t && typeof t === "object")
        .map((t) => ({ locale: text(t.locale), alt: text(t.alt), caption: text(t.caption) }))
    : undefined;
  const tags = Array.isArray(body.tags) ? body.tags.filter((t): t is string => typeof t === "string").slice(0, 30) : undefined;
  return forward(`/api/v1/media/assets/${id}`, "PUT", { version: text(body.version), credit: text(body.credit), tags, texts });
}
