import { expect, test, type Page } from "@playwright/test";

const SHOP = process.env.E2E_SHOP_URL ?? "http://localhost:7204";
const ADMIN = process.env.E2E_ADMIN_URL ?? "http://localhost:7206";
const API = process.env.E2E_API_URL ?? "http://localhost:7202";
const EMAIL = process.env.E2E_ADMIN_EMAIL;
const PASSWORD = process.env.E2E_ADMIN_PASSWORD;

type Json = Record<string, unknown> & { data?: any };
async function api(method: string, path: string, token: string | null, body?: unknown): Promise<any> {
  const response = await fetch(`${API}${path}`, {
    method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined,
  });
  const json = (await response.json().catch(() => ({}))) as Json;
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${JSON.stringify(json).slice(0, 300)}`);
  return json.data;
}

async function signIn(page: Page) {
  await page.goto(`${ADMIN}/en/sign-in`);
  await page.fill('input[name="email"]', EMAIL!);
  await page.fill('input[name="password"]', PASSWORD!);
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.endsWith("/sign-in"));
}

/**
 * Staff's setup through the API: a new published piece with 3 in stock, and a zone that ships to Germany.
 * The admin screens for this are covered by hand (docs/modules/shop/changelog.md); this test is about the sale.
 */
async function setUp(token: string) {
  const assets = await api("GET", "/api/v1/media/assets?scope=shop&status=ready&limit=48", token);
  const cover = (assets.items as { id: string; needsAlt: boolean }[]).find((a) => !a.needsAlt);
  if (!cover) return null;
  const categories = (await api("GET", "/api/v1/shop/categories", token)) as { id: string; active: boolean }[];
  const category = categories.find((c) => c.active) ?? await api("POST", "/api/v1/shop/categories", token, {
    code: `E2E${Date.now() % 100000}`, sortOrder: 0, active: true,
    texts: { en: { name: "Crosses", status: "reviewed" }, de: { name: "Kreuze", status: "reviewed" }, fr: { name: "Croix", status: "reviewed" } },
  });
  const title = `E2E brass hand cross ${Date.now() % 100000}`;
  const created = await api("POST", "/api/v1/shop/products", token, { title, categoryId: category.id });
  let p = await api("GET", `/api/v1/shop/products/${created.id}`, token);
  await api("PUT", `/api/v1/shop/products/${p.id}`, token, {
    version: p.version, code: p.code, categoryId: category.id, materials: ["brass"], coverImageId: cover.id, galleryImageIds: [], featured: false, sortOrder: 0,
  });
  for (const [locale, t] of [["en", title], ["de", `${title} (Messing)`]] as const) {
    p = await api("GET", `/api/v1/shop/products/${p.id}`, token);
    await api("PUT", `/api/v1/shop/products/${p.id}/translations/${locale}`, token, {
      version: p.version, status: "reviewed", texts: { title: t, summary: "Cast in brass by a smith in Lalibela." }, options: {},
    });
  }
  p = await api("GET", `/api/v1/shop/products/${p.id}`, token);
  await api("PUT", `/api/v1/shop/products/${p.id}/variants`, token, {
    version: p.version, variants: [{ sku: `${p.code}-1`, option: "20 cm", priceCents: 12000, weightGrams: 400, active: true }],
  });
  p = await api("GET", `/api/v1/shop/products/${p.id}`, token);
  await api("POST", `/api/v1/shop/variants/${p.variants[0].id}/stock`, token, { change: 3, reason: "received", note: "E2E" });
  await api("POST", `/api/v1/shop/products/${p.id}/publish`, token);

  const shipping = await api("GET", "/api/v1/shop/shipping", token);
  const zones = (shipping.zones ?? shipping) as { id: string; name: string; countries: string[]; active: boolean; rates: unknown[] }[];
  if (!zones.some((z) => z.active && (z.countries.includes("DE") || z.countries.includes("*")))) {
    await api("PUT", "/api/v1/shop/shipping", token, { zones: [...zones, {
      name: "Germany (E2E)", countries: ["DE"], active: true, rates: [{ method: "standard", maxWeightGrams: 5000, priceCents: 4000, daysMin: 10, daysMax: 20 }],
    }] });
  }
  return { id: p.id as string, title: `${title} (Messing)` };
}

/** docs/modules/shop/workflows.md: a German customer buys a piece; staff confirm the shipping cost, record the payment, clear, pack, ship and deliver it. */
test("checkout → shipping confirmed → paid → cleared → packed → shipped → delivered", async ({ browser }) => {
  test.skip(!EMAIL || !PASSWORD, "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD (an Admin of the stack under test).");
  const token = (await api("POST", "/api/v1/identity/sign-in", null, { email: EMAIL, password: PASSWORD })).signedIn.tokens.accessToken as string;
  const product = await setUp(token);
  test.skip(!product, "Needs a ready shop photo with a description in the media library.");

  // 1. The customer, in German: find the piece, put two in the cart.
  const shop = await browser.newPage();
  await expect.poll(async () => {
    await shop.goto(`${SHOP}/de/products`);
    return shop.getByRole("link", { name: new RegExp(product!.title.replace(/[()]/g, "\\$&")) }).count();
  }, { timeout: 30_000 }).toBeGreaterThan(0); // the list refreshes when the worker passes on the change
  await shop.getByRole("link", { name: new RegExp(product!.title.replace(/[()]/g, "\\$&")) }).first().click();
  await expect(shop.getByRole("heading", { level: 1 })).toHaveText(product!.title);
  await shop.getByRole("button", { name: "Eins mehr" }).click();
  await shop.getByRole("button", { name: "In den Warenkorb" }).click();
  await expect(shop.locator(".lw-added")).toContainText("2 im Warenkorb");
  await shop.getByRole("link", { name: "Zum Warenkorb" }).click();
  await shop.getByRole("link", { name: "Zur Kasse" }).click();

  // 2. Checkout: empty first (the fields complain), then filled in.
  await shop.getByRole("button", { name: "Bestellung aufgeben" }).click();
  await expect(shop.locator(".lw-field-error").first()).toBeVisible();
  await shop.getByLabel("Ihr Name").fill("Anna Schmidt");
  await shop.getByLabel("E-Mail").fill(`e2e.shop.${Date.now()}@example.com`);
  await shop.getByRole("combobox", { name: "Land" }).click();
  await shop.keyboard.type("Deutsch");
  await shop.getByRole("option", { name: /Deutschland/ }).click();
  await shop.getByLabel("Straße und Hausnummer").fill("Hauptstraße 12");
  await shop.getByLabel("Postleitzahl").fill("10115");
  await shop.getByLabel("Ort", { exact: true }).fill("Berlin");
  await expect(shop.locator(".lw-co-method.is-on")).toBeVisible();
  await shop.getByRole("checkbox", { name: /Verkaufsbedingungen/ }).check();
  await shop.getByRole("button", { name: "Bestellung aufgeben" }).click();
  await shop.waitForURL(/\/de\/order\/[A-Za-z0-9_-]+\?placed=1/);
  await expect(shop.getByRole("heading", { level: 1 })).toHaveText("Danke, Ihre Bestellung ist aufgegeben!");
  const reference = (await shop.locator(".lw-page-head .lw-eyebrow-dark").textContent())!.replace("Bestellung", "").trim();
  expect(reference).toMatch(/^LWS-\d{4}-\d{4}$/);
  await expect(shop.locator(".lw-cart-button").first()).toHaveAttribute("aria-label", /leer/);
  const orderUrl = shop.url().split("?")[0]!;

  // 3. Staff: record the full payment, tick the export checklist, pack, ship, deliver.
  const page = await browser.newPage();
  await signIn(page);
  await page.goto(`${ADMIN}/en/shop/orders`);
  await page.getByText(reference).first().click();
  await expect(page.getByRole("heading", { name: "Anna Schmidt", exact: true })).toBeVisible();
  // The checkout price is an estimate: staff weigh the parcel and confirm today's postal rate before asking for payment.
  await page.getByRole("button", { name: "Confirm shipping cost" }).first().click();
  await page.getByLabel("Shipping cost (US$)").fill("42.00");
  await page.getByRole("button", { name: /^Confirm and email/ }).click();
  await expect(page.getByText(/Shipping cost confirmed by/)).toBeVisible();
  await page.getByRole("tab", { name: "Payments" }).click();
  await page.getByRole("button", { name: "Record payment" }).click();
  await page.fill('input[name="reference"]', "E2E-TRANSFER");
  await page.getByRole("button", { name: /^Record US\$/ }).click();
  // The order turns paid when the worker passes on the payment (outbox), so wait for it, then reload.
  const orderId = (await api("GET", `/api/v1/shop/orders?search=${reference}`, token)).items[0].id as string;
  await expect.poll(async () => (await api("GET", `/api/v1/shop/orders/${orderId}`, token)).status, { timeout: 30_000 }).toBe("paid");
  await page.reload();
  await page.getByRole("tab", { name: "Export and shipping" }).click();
  const boxes = page.getByRole("tabpanel").getByRole("checkbox");
  await expect(boxes).toHaveCount(4);
  for (const box of await boxes.all()) await box.check();
  await page.getByRole("button", { name: "Save checklist" }).click();
  await expect(page.getByText(/Cleared by/)).toBeVisible();
  await page.getByRole("button", { name: "Mark packed" }).click();
  await page.getByRole("button", { name: "Ship", exact: true }).click();
  await page.fill('input[name="carrier"]', "DHL Express");
  await page.fill('input[name="tracking"]', "1234567890");
  await page.getByRole("button", { name: "Ship", exact: true }).last().click();
  await expect(page.getByText(/Sent with DHL Express/)).toBeVisible();
  await page.getByRole("button", { name: "Mark delivered" }).click();
  await expect(page.getByText("Delivered.", { exact: true }).first()).toBeVisible();

  // 4. The customer's order page follows.
  await shop.goto(orderUrl);
  await expect(shop.locator(".lw-order-card h2").first()).toHaveText("Zugestellt");
  await expect(shop.getByText("DHL Express-Sendungsnummer: 1234567890")).toBeVisible();
});
