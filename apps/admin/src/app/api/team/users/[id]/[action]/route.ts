import { badRequest, forward, readJson } from "@/lib/forward";

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One action on a staff member; the API checks the permission and the self-lockout rules. */
const ACTIONS: Record<string, (id: string) => { path: string; method: string }> = {
  deactivate: (id) => ({ path: `/api/v1/identity/users/${id}/deactivate`, method: "POST" }),
  reactivate: (id) => ({ path: `/api/v1/identity/users/${id}/reactivate`, method: "POST" }),
  "reset-two-factor": (id) => ({ path: `/api/v1/identity/users/${id}/reset-two-factor`, method: "POST" }),
  "resend-invitation": (id) => ({ path: `/api/v1/identity/invitations/${id}/resend`, method: "POST" }),
  roles: (id) => ({ path: `/api/v1/identity/users/${id}/roles`, method: "PUT" }),
};

export async function POST(request: Request, { params }: { params: Promise<{ id: string; action: string }> }) {
  const { id, action } = await params;
  const target = ACTIONS[action];
  if (!GUID.test(id) || !target) return badRequest();
  const { path, method } = target(id);
  if (action !== "roles") return forward(path, method, {});
  const body = await readJson(request);
  if (!body) return badRequest();
  const roles = Array.isArray(body.roles) ? body.roles.filter((r): r is string => typeof r === "string").slice(0, 10) : [];
  return forward(path, method, { roles });
}
