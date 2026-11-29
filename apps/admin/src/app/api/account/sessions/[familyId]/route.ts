import { badRequest, forward } from "@/lib/forward";

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(_: Request, { params }: { params: Promise<{ familyId: string }> }) {
  const { familyId } = await params;
  if (!GUID.test(familyId)) return badRequest();
  return forward(`/api/v1/identity/me/sessions/${familyId}`, "DELETE");
}
