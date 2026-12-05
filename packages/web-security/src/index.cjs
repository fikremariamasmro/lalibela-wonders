// Plain CommonJS: next.config.ts loads this at config time, before anything is transpiled. The
// apps' request proxies import it too. Adapted from BranaPay's @branapay/web-security.

/** @returns {string} A fresh random nonce for one response. */
function createNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

/** An origin a policy may name: https (http only for localhost), an optional leading "*." and a port. */
const ORIGIN = /^(https:\/\/(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(:\d{1,5})?|http:\/\/localhost(:\d{1,5})?)$/;

/**
 * Where images are served from (ADR 0014): the files hosts of production and test, and the local API's files port. Fixed names, not
 * settings, so every app's static policy can list them in img-src.
 */
const IMAGE_ORIGINS = Object.freeze(["https://files.lalibelawonderstours.com", "https://files-test.lalibelawonderstours.com", "http://localhost:7208"]);

/**
 * The Content Security Policy for a page.
 *
 * With a `nonce` (the admin app, rendered per request) inline scripts run only with that
 * response's nonce. Without one (the public apps, statically generated: a nonce would force every
 * page to render per request) inline scripts are allowed, because Next.js inlines its own
 * bootstrap; those apps hold no sessions and render only server-side content.
 *
 * `connect`, `scripts`, `frames` and `images` add origins the app uses (Turnstile, analytics after
 * consent, the media host, YouTube). Anything that isn't a plain origin is dropped, so a setting
 * can never widen the policy beyond the origins it names.
 *
 * @param {{ nonce?: string, development?: boolean, connect?: string[], scripts?: string[], frames?: string[], images?: string[] }} [options]
 * @returns {string}
 */
function contentSecurityPolicy(options = {}) {
  const development = options.development ?? process.env.NODE_ENV !== "production";
  const extra = (list) => {
    const origins = (list ?? []).filter((origin) => ORIGIN.test(origin));
    return origins.length > 0 ? ` ${origins.join(" ")}` : "";
  };
  const inline = options.nonce ? `'nonce-${options.nonce}'` : "'unsafe-inline'";
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src 'self' ${inline}${extra(options.scripts)}${development ? " 'unsafe-eval'" : ""}`,
    `frame-src 'self'${extra(options.frames)}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${extra(options.images)}`,
    "font-src 'self' data:",
    `connect-src 'self'${extra(options.connect)}${development ? " ws: wss:" : ""}`,
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    // No upgrade-insecure-requests: the production images also run on plain http://localhost in the
    // local Docker stack; on the servers HSTS and Cloudflare already keep every request on HTTPS.
  ].join("; ");
}

const CORRELATION_HEADER = "x-correlation-id";

/**
 * The request's correlation ID: a well-formed one from the proxy in front, or a new one.
 * @param {{ get(name: string): string | null }} incoming
 * @returns {string}
 */
function correlationId(incoming) {
  const sent = incoming.get(CORRELATION_HEADER);
  return sent && /^[A-Za-z0-9._-]{8,64}$/.test(sent) ? sent : crypto.randomUUID().replaceAll("-", "");
}

/**
 * Request headers carrying a fresh nonce, its policy and the correlation ID, for
 * NextResponse.next({ request: { headers } }). Next.js reads the policy from the request to put
 * the nonce on the scripts it renders.
 * @param {Headers} incoming
 * @param {Parameters<typeof contentSecurityPolicy>[0]} [options]
 * @returns {{ headers: Headers, csp: string, correlationId: string }}
 */
function nonceRequestHeaders(incoming, options = {}) {
  const nonce = createNonce();
  const csp = contentSecurityPolicy({ ...options, nonce });
  const id = correlationId(incoming);
  const headers = new Headers(incoming);
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", csp);
  headers.set(CORRELATION_HEADER, id);
  return { headers, csp, correlationId: id };
}

/** Powerful browser features stay off. @returns {string} */
function permissionsPolicy() {
  return "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()";
}

/**
 * The response headers every Lalibela Wonders web app sends on every path. `csp` adds a static
 * Content Security Policy (the public apps); the admin app's proxy sets its per-request one instead.
 * @param {{ csp?: string, referrerPolicy?: string }} [options]
 * @returns {{ key: string, value: string }[]}
 */
function securityHeaders(options = {}) {
  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: options.referrerPolicy ?? "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: permissionsPolicy() },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    // Ignored by browsers over plain HTTP, so it's safe in local development too.
    { key: "Strict-Transport-Security", value: "max-age=31536000" },
    ...(options.csp ? [{ key: "Content-Security-Policy", value: options.csp }] : []),
  ];
}

/**
 * Headers for a server-side call to the API made for a browser request: the client's address (the
 * rightmost X-Forwarded-For entry, written by the proxy in front), so the API's per-address rate
 * limits count each client, and the correlation ID, so the API's logs and audit rows trace back to it.
 * @param {{ get(name: string): string | null }} incoming
 * @returns {Record<string, string>}
 */
function apiCallHeaders(incoming) {
  const headers = { "X-Correlation-Id": correlationId(incoming) };
  const address = incoming.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  if (address && /^[0-9A-Fa-f:.]{2,45}$/.test(address)) headers["X-Forwarded-For"] = address;
  const agent = incoming.get("user-agent")?.replace(/[^\x20-\x7E]/g, "").trim().slice(0, 300);
  if (agent) headers["User-Agent"] = agent;
  return headers;
}

/**
 * True for a state-changing request another site made the browser send (CSRF): judged by
 * Sec-Fetch-Site, or by Origin in older browsers.
 * @param {Request} request
 * @returns {boolean}
 */
function isCrossSiteRequest(request) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return false;
  const site = request.headers.get("sec-fetch-site");
  if (site) return site !== "same-origin" && site !== "none";
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

/**
 * Which deployment this is, from LW_ENVIRONMENT, read at run time because test and production run
 * the same images. Only an exact "production" has no badge, so a copy missing the setting never
 * passes for the real site.
 * @returns {{ key: "test" | "dev", label: string, color: string } | null}
 */
function deploymentBadge() {
  const name = (process.env.LW_ENVIRONMENT ?? "").trim().toLowerCase();
  if (name === "production") return null;
  if (name === "test") return { key: "test", label: "TEST", color: "#B45309" };
  return { key: "dev", label: "DEV", color: "#6D28D9" };
}

/** True only in production: everywhere else pages are noindex and robots.txt disallows everything. */
function indexable() {
  return deploymentBadge() === null;
}

module.exports = { IMAGE_ORIGINS, createNonce, contentSecurityPolicy, correlationId, nonceRequestHeaders, permissionsPolicy, securityHeaders, apiCallHeaders, isCrossSiteRequest, deploymentBadge, indexable };
