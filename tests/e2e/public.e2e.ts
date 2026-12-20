import { test, expect } from "@playwright/test";

const pages = ["/", "/how-it-works", "/features", "/pricing", "/about", "/contact", "/privacy", "/terms", "/login", "/signup", "/forgot-password"];

for (const path of pages) {
  test("public page loads cleanly: " + path, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1:visible, h2:visible").first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path + " scrolls sideways").toBeLessThanOrEqual(1);
  });
}

test("404 page is friendly", async ({ page }) => {
  const res = await page.goto("/this-page-does-not-exist");
  expect(res?.status()).toBe(404);
  await expect(page.getByText("Page not found")).toBeVisible();
});

test("keyboard users get a skip link", async ({ page, isMobile }) => {
  test.skip(isMobile, "Keyboard test is for desktop");
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
});

test("phone menu opens and closes", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Phone-only test");
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("navigation", { name: "Mobile" }).getByRole("link", { name: "Pricing" })).toBeVisible();
  await page.getByRole("button", { name: "Close menu" }).click();
  await expect(page.getByRole("navigation", { name: "Mobile" })).toHaveCount(0);
});
