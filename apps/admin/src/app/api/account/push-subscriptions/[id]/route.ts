import { badRequest, forward } from "@/lib/forward";

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!GUID.test(id)) return badRequest();
  return forward(`/api/v1/identity/me/push-subscriptions/${id}`, "DELETE");
}
