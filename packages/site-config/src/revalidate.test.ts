import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
const { handleRevalidate } = await import("./revalidate");

const SECRET = "Rv-7kQ2mX9pL4tW8zN1cB6hJ3sD5fG0aE";
const post = (body: unknown, auth = `Bearer ${SECRET}`) =>
  new Request("http://web/api/revalidate", { method: "POST", headers: { authorization: auth, "content-type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) });

describe("POST /api/revalidate", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("revalidates each named tag once", async () => {
    vi.stubEnv("REVALIDATE_SECRET", SECRET);
    const seen: string[] = [];
    const response = await handleRevalidate(post({ tags: ["tours", "tour:01a22ace-a61b-7591-9fd9-1c85fe05698f", "tours"] }), (t) => seen.push(t));
    expect(response.status).toBe(200);
    expect(seen).toEqual(["tours", "tour:01a22ace-a61b-7591-9fd9-1c85fe05698f"]);
  });

  it("refuses a wrong or missing secret", async () => {
    vi.stubEnv("REVALIDATE_SECRET", SECRET);
    const seen: string[] = [];
    expect((await handleRevalidate(post({ tags: ["tours"] }, "Bearer nope"), (t) => seen.push(t))).status).toBe(401);
    expect((await handleRevalidate(post({ tags: ["tours"] }, ""), (t) => seen.push(t))).status).toBe(401);
    expect(seen).toEqual([]);
  });

  it("answers 503 until a secret is set", async () => {
    vi.stubEnv("REVALIDATE_SECRET", "");
    expect((await handleRevalidate(post({ tags: ["tours"] }), () => {})).status).toBe(503);
  });

  it("refuses odd tags and bodies", async () => {
    vi.stubEnv("REVALIDATE_SECRET", SECRET);
    for (const body of [{ tags: [] }, { tags: ["Tours"] }, { tags: ["../x"] }, { tags: [1] }, { tags: Array(101).fill("tours") }, "not json"])
      expect((await handleRevalidate(post(body), () => {})).status).toBe(400);
  });
});
