/** The envelope this app's route handlers answer with. */
export interface Envelope<T = unknown> {
  success: boolean;
  message: string;
  code?: string | null;
  errors?: Record<string, string[]> | null;
  data?: T;
}

/** A same-origin JSON call from a client component to one of this app's route handlers. */
export async function sendJson<T>(url: string, body: unknown = {}, method = "POST"): Promise<Envelope<T>> {
  try {
    const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: ["GET", "HEAD", "DELETE"].includes(method) ? undefined : JSON.stringify(body) });
    const text = await response.text();
    return text ? (JSON.parse(text) as Envelope<T>) : { success: response.ok, message: "" };
  } catch {
    return { success: false, message: "", code: "network" };
  }
}
