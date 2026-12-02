import { expect, test, type Page } from "@playwright/test";

const WEB = process.env.E2E_WEB_URL ?? "http://localhost:7203";
const ADMIN = process.env.E2E_ADMIN_URL ?? "http://localhost:7206";
const EMAIL = process.env.E2E_ADMIN_EMAIL;
const PASSWORD = process.env.E2E_ADMIN_PASSWORD;

async function signIn(page: Page) {
  await page.goto(`${ADMIN}/en/sign-in`);
  await page.fill('input[name="email"]', EMAIL!);
  await page.fill('input[name="password"]', PASSWORD!);
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.endsWith("/sign-in"));
}

/** docs/modules/bookings/workflows.md: a German traveller enquires; staff quote, record the deposit and confirm. */
test("enquiry → quote → deposit → confirmed", async ({ browser }) => {
  test.skip(!EMAIL || !PASSWORD, "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD (an Admin of the stack under test).");

  // 1. The traveller, on a German tour page.
  const web = await browser.newPage();
  await web.goto(`${WEB}/de/tours`);
  const tourHref = await web.locator('main a[href*="/de/tours/"]').first().getAttribute("href");
  await web.goto(`${WEB}${tourHref}`);
  await web.locator("#enquire").scrollIntoViewIfNeeded();
  await web.getByRole("button", { name: "Anfrage senden" }).last().click();
  await expect(web.locator(".lw-field-error, small[id^='enq-']").first()).toBeVisible();
  await web.fill('input[name="name"]', "Anna Schmidt");
  const email = `e2e.${Date.now()}@example.com`;
  await web.fill('input[name="email"]', email);
  await web.locator("#enq-country").click();
  await web.keyboard.type("Deutschland");
  await web.keyboard.press("Enter");
  await web.fill('input[name="startDate"]', new Date(Date.now() + 120 * 864e5).toISOString().slice(0, 10));
  await web.locator(".lw-enquiry .lw-check:not(.lw-check-inline) input").check();
  await web.getByRole("button", { name: "Anfrage senden" }).last().click();
  await expect(web.locator(".lw-enquiry-done")).toBeVisible();
  const reference = (await web.locator(".lw-enquiry-ref strong").textContent())!.trim();
  expect(reference).toMatch(/^LW-\d{4}-\d{4}$/);

  // 2. Staff: the payment instructions exist, then the enquiry.
  const page = await browser.newPage();
  await signIn(page);
  await page.goto(`${ADMIN}/en/travel/settings?tab=payments`);
  if (!(await page.locator('input[name="accountNumber"]').inputValue())) {
    await page.fill('input[name="bankName"]', "Commercial Bank of Ethiopia");
    await page.fill('input[name="accountNumber"]', "1000123456789");
    await page.getByRole("button", { name: "Save instructions" }).click();
    await expect(page.getByText(/saved|Saved/).first()).toBeVisible();
  }
  await page.goto(`${ADMIN}/en/travel/enquiries?search=${reference}`);
  await page.getByText(reference).first().click();
  await expect(page.getByRole("heading", { name: "Anna Schmidt", exact: true })).toBeVisible();

  // 3. The quote: two travellers at US$ 1,450.
  await page.getByRole("tab", { name: /^Quote/ }).click();
  await page.getByRole("button", { name: /Send a quote/ }).click();
  const unit = page.locator('input[aria-label="Unit (US$)"]').first();
  await expect(unit).toBeVisible();
  if ((await page.locator('input[aria-label="Description"]').count()) === 0) await page.getByRole("button", { name: "Add line" }).click();
  await page.locator('input[aria-label="Description"]').first().fill("Private tour, per person");
  await page.locator('input[aria-label="Qty"]').first().fill("2");
  await unit.fill("1450");
  if (!(await page.locator("#quote-end").inputValue())) await page.locator("#quote-end").fill(new Date(Date.now() + 123 * 864e5).toISOString().slice(0, 10));
  await page.getByRole("button", { name: /Send quote/ }).click();
  await expect(page.getByText("Quoted").first()).toBeVisible();

  // 4. The deposit (US$ 870): counted at once, the worker moves the booking on.
  await page.getByRole("tab", { name: "Payments" }).click();
  await page.getByRole("button", { name: "Record payment" }).click();
  await page.fill('input[name="reference"]', `E2E${Date.now()}`);
  await page.getByRole("button", { name: /^Record US\$/ }).click();
  await expect(async () => {
    await page.reload();
    await expect(page.getByText("Deposit paid").first()).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });

  // 5. Confirm.
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByText("Confirmed").first()).toBeVisible();
});
