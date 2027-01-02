import { test, expect } from "@playwright/test";

test("the home page switches to Hindi with the language cookie", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "lang", value: "hi", url: baseURL ?? "http://localhost:3000" }]);
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("24 घंटों");
});

test("the default language is English", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("24 Hours");
});
