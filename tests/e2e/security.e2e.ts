import { test, expect } from "@playwright/test";

for (const path of ["/dashboard", "/dashboard/billing", "/onboarding", "/admin", "/admin/users"]) {
  test("logged-out visitors are sent to login: " + path, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  });
}

test("security headers are present", async ({ request }) => {
  const res = await request.get("/");
  expect(res.headers()["x-content-type-options"]).toBe("nosniff");
  expect(res.headers()["x-frame-options"]).toBe("DENY");
  expect(res.headers()["referrer-policy"]).toBeTruthy();
});

test("private APIs refuse logged-out requests", async ({ request }) => {
  expect((await request.get("/api/privacy/export")).status()).toBe(401);
  expect((await request.get("/api/documents/pdf?type=plan&id=11111111-1111-4111-8111-111111111111")).status()).toBe(401);
  expect((await request.get("/api/documents/pptx?id=11111111-1111-4111-8111-111111111111")).status()).toBe(401);
});

test("payment webhook rejects a bad signature", async ({ request }) => {
  const res = await request.post("/api/razorpay/webhook", {
    data: "{}", headers: { "content-type": "application/json", "x-razorpay-signature": "bad" },
  });
  expect([400, 503]).toContain(res.status());
});

test("health endpoint answers", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  const json = await res.json();
  expect(json.ok).toBe(true);
});
