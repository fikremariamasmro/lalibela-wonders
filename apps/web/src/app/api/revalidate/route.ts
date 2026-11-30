import { handleRevalidate } from "@lalibela/site-config/revalidate";

export const dynamic = "force-dynamic";

/** The worker says which cache tags changed (docs/standards/revalidation.md). */
export function POST(request: Request) {
  return handleRevalidate(request);
}
