import { test, expect } from "@playwright/test";

const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;
const pages = [
  "/dashboard", "/dashboard/ideas", "/dashboard/interview", "/dashboard/business-analysis", "/dashboard/business-plan",
  "/dashboard/branding", "/dashboard/marketing", "/dashboard/pitch-deck", "/dashboard/financial-planning", "/dashboard/action-plan",
  "/dashboard/funding", "/dashboard/documents", "/dashboard/privacy", "/dashboard/settings", "/dashboard/billing",
];

test.describe("logged-in app", () => {
  test.skip(!email || !password, "Set E2E_EMAIL and E2E_PASSWORD to run this (use a normal, non-admin test account).");

  test("every dashboard page loads without errors or sideways scrolling", async ({ page }) => {
    test.setTimeout(300000);
    await page.goto("/login");
    await page.getByLabel("Email").fill(email!);
    await page.getByLabel("Password").fill(password!);
    await page.getByRole("button", { name: "Log in" }).click();
    await page.waitForURL(/\/(dashboard|onboarding)/);
    for (const p of pages) {
      const res = await page.goto(p);
      expect(res?.status(), p).toBeLessThan(400);
      await expect(page.getByRole("heading", { level: 1 }).first(), p).toBeVisible();
      await expect(page.getByText("Something went wrong"), p).toHaveCount(0);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, p + " scrolls sideways").toBeLessThanOrEqual(1);
    }
  });
});
