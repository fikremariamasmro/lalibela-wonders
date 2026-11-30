import { apiUrl } from "./index";

/** Every public page shows images, so every fetch carries this tag (docs/standards/revalidation.md). */
export const IMAGES_TAG = "images";

export interface PublicResult<T> {
  status: number;
  data: T | null;
  message: string;
}

/**
 * A public API read for a page, cached by Next.js until one of `tags` is revalidated. Only 200
 * answers are cached, so a 404 or an outage is asked again next time. Server-side only.
 */
export async function publicFetch<T>(path: string, tags: string[]): Promise<PublicResult<T>> {
  // Next.js reads `next.tags` (its fetch extension); declared here, as this package doesn't load Next's globals.
  const init: RequestInit & { next: { tags: string[] } } = {
    headers: { Accept: "application/json" },
    cache: "force-cache",
    next: { tags: [...new Set([...tags, IMAGES_TAG])].slice(0, 128) },
  };
  const response = await fetch(`${apiUrl()}${path}`, init);
  let body: { data?: T; message?: string } = {};
  try {
    body = (await response.json()) as typeof body;
  } catch {
    // an empty or non-JSON answer: reported below by status
  }
  return { status: response.status, data: response.ok ? (body.data ?? null) : null, message: body.message ?? "" };
}
