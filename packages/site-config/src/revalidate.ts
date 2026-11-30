import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";

/** Tags the API sends (docs/standards/revalidation.md#tags): `tours`, `tour:<uuid>`, `images`… */
const TAG = /^[a-z][a-z0-9_-]{0,40}(:[a-z0-9-]{1,64})?$/;
const MAX_TAGS = 100;
const MAX_BODY = 16 * 1024;

const answer = (status: number, message: string, data?: unknown) => Response.json({ success: status < 300, message, data }, { status });

function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Every public app's `POST /api/revalidate`: the worker names the cache tags whose data changed, and
 * pages using them are made again on their next visit. `{ expire: 0 }`, so a changed price or a page
 * taken off the site is never served stale.
 */
export async function handleRevalidate(request: Request, revalidate: (tag: string) => void = (tag) => revalidateTag(tag, { expire: 0 })): Promise<Response> {
  const secret = process.env.REVALIDATE_SECRET?.trim() ?? "";
  if (secret.length < 32) return answer(503, "Revalidation isn't configured.");
  const auth = request.headers.get("authorization") ?? "";
  if (!auth.startsWith("Bearer ") || !sameSecret(auth.slice(7), secret)) return answer(401, "Not permitted.");
  const text = await request.text();
  if (text.length > MAX_BODY) return answer(400, "Too many tags.");
  let tags: unknown;
  try {
    tags = (JSON.parse(text) as { tags?: unknown }).tags;
  } catch {
    return answer(400, "The request couldn't be read.");
  }
  if (!Array.isArray(tags) || tags.length === 0 || tags.length > MAX_TAGS || !tags.every((t) => typeof t === "string" && TAG.test(t)))
    return answer(400, "Send 1 to 100 tags.");
  for (const tag of new Set(tags as string[])) revalidate(tag);
  return answer(200, "Revalidated.", { revalidated: new Set(tags).size });
}
