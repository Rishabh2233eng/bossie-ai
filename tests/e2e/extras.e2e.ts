import { test, expect } from "@playwright/test";

test("robots.txt hides private areas and the sitemap loads", async ({ request }) => {
  const r = await request.get("/robots.txt");
  expect(r.status()).toBe(200);
  expect(await r.text()).toContain("Disallow: /dashboard");
  expect((await request.get("/sitemap.xml")).status()).toBe(200);
});
test("the daily job refuses callers without the secret", async ({ request }) => {
  expect([401, 503]).toContain((await request.get("/api/cron/daily")).status());
});
