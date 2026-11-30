import { badRequest, forward } from "@/lib/forward";

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTIONS = new Set(["archive", "restore", "reprocess"]);

export async function POST(_request: Request, { params }: { params: Promise<{ id: string; action: string }> }) {
  const { id, action } = await params;
  if (!GUID.test(id) || !ACTIONS.has(action)) return badRequest();
  return forward(`/api/v1/media/assets/${id}/${action}`, "POST", {});
}
