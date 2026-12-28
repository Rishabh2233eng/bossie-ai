import { test, expect } from "@playwright/test";

test("web app manifest and icons are served", async ({ request }) => {
  const m = await request.get("/manifest.webmanifest");
  expect(m.status()).toBe(200);
  const j = await m.json();
  expect(j.display).toBe("standalone");
  expect(j.icons.length).toBeGreaterThanOrEqual(2);
  const icon = await request.get("/pwa-icon/192");
  expect(icon.status()).toBe(200);
  expect(icon.headers()["content-type"]).toContain("image/png");
  expect((await request.get("/pwa-icon/999")).status()).toBe(404);
});

test("the service worker never caches pages or data", async ({ request }) => {
  const r = await request.get("/sw.js");
  expect(r.status()).toBe(200);
  expect(r.headers()["content-type"]).toContain("javascript");
  expect(await r.text()).not.toContain("caches.");
});
