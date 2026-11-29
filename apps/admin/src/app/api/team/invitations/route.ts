import { badRequest, forward, readJson } from "@/lib/forward";

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest();
  const roles = Array.isArray(body.roles) ? body.roles.filter((r): r is string => typeof r === "string").slice(0, 10) : [];
  return forward("/api/v1/identity/invitations", "POST", {
    email: typeof body.email === "string" ? body.email : "",
    fullName: typeof body.fullName === "string" ? body.fullName : "",
    roles,
  });
}
